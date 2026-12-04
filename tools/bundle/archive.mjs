import { zipSync } from 'fflate'
import { crc32 as calculateCrc32 } from 'node:zlib'
import yauzl from 'yauzl'

export const MMOOMM_ARCHIVE_LIMITS = Object.freeze({
  maxArchiveBytes: 32 * 1024 * 1024,
  maxEntries: 16,
  maxEntryBytes: 32 * 1024 * 1024,
  maxTotalUncompressedBytes: 64 * 1024 * 1024,
  maxNameBytes: 512,
  maxExtraBytes: 4096,
  maxCommentBytes: 4096
})

export const MMOOMM_BUNDLE_ARCHIVE_ENTRY = 'bundle.json'
export const MMOOMM_BUNDLE_ARCHIVE_OVERHEAD_BYTES =
  30 + Buffer.byteLength(MMOOMM_BUNDLE_ARCHIVE_ENTRY, 'utf8') + 46 + Buffer.byteLength(MMOOMM_BUNDLE_ARCHIVE_ENTRY, 'utf8') + 22

const ZIP_LOCAL_HEADER = 0x04034b50
const ZIP_CENTRAL_HEADER = 0x02014b50
const ZIP_END_OF_CENTRAL_DIRECTORY = 0x06054b50
const ZIP64_END_OF_CENTRAL_DIRECTORY = 0x06064b50
const ZIP64_END_OF_CENTRAL_DIRECTORY_LOCATOR = 0x07064b50
const ZIP64_SENTINEL = 0xffffffff
const UTF8_NAME_FLAG = 0x0800
const ENCRYPTED_FLAG = 0x0001
const DATA_DESCRIPTOR_FLAG = 0x0008
const ZIP64_EXTRA_FIELD_ID = 0x0001
const UNIX_FILE_TYPE_MASK = 0o170000
const UNIX_REGULAR_FILE = 0o100000
const UNIX_SYMBOLIC_LINK = 0o120000
const WINDOWS_REPARSE_POINT = 0x0400

const fail = (code, message) => {
  const error = new Error(message)
  error.code = code
  throw error
}

const requireRange = (buffer, offset, length, label) => {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset + length > buffer.length) {
    fail('ARCHIVE_TRUNCATED', `${label} extends beyond the archive`)
  }
}

const boundedInputBuffer = (input, limit, label) => {
  if (Buffer.isBuffer(input)) {
    if (input.length > limit) fail('ARCHIVE_LIMIT', `${label} exceeds the bounded transport limit`)
    return input
  }
  if (input instanceof Uint8Array) {
    if (input.byteLength > limit) fail('ARCHIVE_LIMIT', `${label} exceeds the bounded transport limit`)
    return Buffer.from(input.buffer, input.byteOffset, input.byteLength)
  }
  if (input instanceof ArrayBuffer) {
    if (input.byteLength > limit) fail('ARCHIVE_LIMIT', `${label} exceeds the bounded transport limit`)
    return Buffer.from(input)
  }
  if (typeof input === 'string') {
    if (Buffer.byteLength(input, 'utf8') > limit) fail('ARCHIVE_LIMIT', `${label} exceeds the bounded transport limit`)
    return Buffer.from(input, 'utf8')
  }
  fail('ARCHIVE_INPUT', `${label} must be a Buffer, Uint8Array, ArrayBuffer or string`)
}

const decodeName = (buffer, flags) => {
  if (flags !== 0 && flags !== UTF8_NAME_FLAG) {
    if ((flags & (ENCRYPTED_FLAG | DATA_DESCRIPTOR_FLAG)) !== 0) {
      fail('ARCHIVE_ENCRYPTED_OR_STREAMED', 'Encrypted and data-descriptor ZIP entries are not allowed')
    }
    fail('ARCHIVE_FLAGS', 'ZIP entry uses unsupported general-purpose flags')
  }
  if (flags === 0 && buffer.some((byte) => byte > 0x7f)) {
    fail('ARCHIVE_NAME_ENCODING', 'ZIP entry names without the UTF-8 flag must use ASCII')
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    fail('ARCHIVE_NAME_ENCODING', 'ZIP entry name is not valid UTF-8')
  }
}

const assertPortableEntryName = (name) => {
  if (!name || name.includes('\0') || name.includes('\\') || name.startsWith('/') || /^[A-Za-z]:/u.test(name)) {
    fail('ARCHIVE_UNSAFE_PATH', 'ZIP entry name must be a portable relative file path')
  }
  const segments = name.split('/')
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    fail('ARCHIVE_UNSAFE_PATH', 'ZIP entry name contains an empty, dot or parent segment')
  }
  if (Buffer.byteLength(name, 'utf8') > MMOOMM_ARCHIVE_LIMITS.maxNameBytes) {
    fail('ARCHIVE_LIMIT', 'ZIP entry name exceeds the bounded transport limit')
  }
}

const assertRegularEntry = (versionMadeBy, externalAttributes) => {
  const hostSystem = versionMadeBy >>> 8
  const unixMode = externalAttributes >>> 16
  if (hostSystem === 3 || hostSystem === 19) {
    const fileType = unixMode & UNIX_FILE_TYPE_MASK
    if (fileType === UNIX_SYMBOLIC_LINK) fail('ARCHIVE_SYMLINK', 'ZIP symlink entries are not allowed')
    if (fileType !== 0 && fileType !== UNIX_REGULAR_FILE) fail('ARCHIVE_SPECIAL_FILE', 'ZIP special-file entries are not allowed')
  }
  if ((externalAttributes & WINDOWS_REPARSE_POINT) !== 0) {
    fail('ARCHIVE_REPARSE_POINT', 'ZIP reparse-point entries are not allowed')
  }
  if ((externalAttributes & 0x10) !== 0) fail('ARCHIVE_SPECIAL_FILE', 'ZIP directory entries are not allowed')
}

const updateCrc32 = (crc, buffer) => calculateCrc32(buffer, crc)

export const crc32 = (buffer) => calculateCrc32(buffer)

const findEndOfCentralDirectory = (buffer) => {
  const minimum = Math.max(0, buffer.length - 22 - MMOOMM_ARCHIVE_LIMITS.maxCommentBytes)
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (buffer.readUInt32LE(offset) !== ZIP_END_OF_CENTRAL_DIRECTORY) continue
    const commentLength = buffer.readUInt16LE(offset + 20)
    if (offset + 22 + commentLength === buffer.length) return offset
  }
  fail('ARCHIVE_EOCD', 'ZIP end-of-central-directory record is missing or trailing data is present')
}

const inspectEndOfCentralDirectory = (buffer) => {
  if (buffer.length < 22) fail('ARCHIVE_TRUNCATED', 'ZIP archive is too small')
  const eocdOffset = findEndOfCentralDirectory(buffer)
  const diskNumber = buffer.readUInt16LE(eocdOffset + 4)
  const centralDirectoryDisk = buffer.readUInt16LE(eocdOffset + 6)
  const entriesOnDisk = buffer.readUInt16LE(eocdOffset + 8)
  const entryCount = buffer.readUInt16LE(eocdOffset + 10)
  const centralDirectorySize = buffer.readUInt32LE(eocdOffset + 12)
  const centralDirectoryOffset = buffer.readUInt32LE(eocdOffset + 16)

  if (diskNumber !== 0 || centralDirectoryDisk !== 0 || entriesOnDisk !== entryCount) {
    fail('ARCHIVE_MULTI_DISK', 'Multi-disk ZIP archives are not allowed')
  }
  if (centralDirectorySize === ZIP64_SENTINEL || centralDirectoryOffset === ZIP64_SENTINEL || entryCount === 0xffff) {
    fail('ARCHIVE_ZIP64', 'ZIP64 archives are not supported by the bounded transport')
  }
  if (entryCount === 0) fail('ARCHIVE_ENTRY', `ZIP transport must contain exactly one ${MMOOMM_BUNDLE_ARCHIVE_ENTRY} entry`)
  if (entryCount > MMOOMM_ARCHIVE_LIMITS.maxEntries) fail('ARCHIVE_LIMIT', 'ZIP entry count exceeds the bounded transport limit')
  requireRange(buffer, centralDirectoryOffset, centralDirectorySize, 'ZIP central directory')

  const centralDirectoryEnd = centralDirectoryOffset + centralDirectorySize
  if (centralDirectoryEnd > eocdOffset) fail('ARCHIVE_OVERLAP', 'ZIP central directory overlaps the end record')
  if (centralDirectoryEnd < eocdOffset) {
    if (
      (centralDirectoryEnd + 4 <= buffer.length && buffer.readUInt32LE(centralDirectoryEnd) === ZIP64_END_OF_CENTRAL_DIRECTORY) ||
      (eocdOffset >= 20 && buffer.readUInt32LE(eocdOffset - 20) === ZIP64_END_OF_CENTRAL_DIRECTORY_LOCATOR)
    ) {
      fail('ARCHIVE_ZIP64', 'ZIP64 archives are not supported by the bounded transport')
    }
    fail('ARCHIVE_OVERLAP', 'ZIP central directory must end immediately before the end record')
  }
  return { eocdOffset, entryCount, centralDirectoryOffset, centralDirectorySize }
}

// yauzl intentionally does not expose the per-entry disk number, so verify this one
// fixed-width field while it parses the central-directory records itself.
const assertCentralDirectoryUsesSingleDisk = (buffer, directory) => {
  let cursor = directory.centralDirectoryOffset
  const end = cursor + directory.centralDirectorySize
  for (let index = 0; index < directory.entryCount; index += 1) {
    requireRange(buffer, cursor, 46, 'ZIP central header')
    if (buffer.readUInt32LE(cursor) !== ZIP_CENTRAL_HEADER) {
      fail('ARCHIVE_CENTRAL_DIRECTORY', 'ZIP central header signature is invalid')
    }
    if (buffer.readUInt16LE(cursor + 34) !== 0) fail('ARCHIVE_MULTI_DISK', 'Multi-disk ZIP entries are not allowed')
    const flags = buffer.readUInt16LE(cursor + 8)
    if ((flags & (ENCRYPTED_FLAG | DATA_DESCRIPTOR_FLAG)) !== 0) {
      fail('ARCHIVE_ENCRYPTED_OR_STREAMED', 'Encrypted and data-descriptor ZIP entries are not allowed')
    }
    if (flags !== 0 && flags !== UTF8_NAME_FLAG) fail('ARCHIVE_FLAGS', 'ZIP entry uses unsupported general-purpose flags')
    const compressionMethod = buffer.readUInt16LE(cursor + 10)
    if (compressionMethod !== 0 && compressionMethod !== 8) {
      fail('ARCHIVE_COMPRESSION', 'Only stored and raw-deflate ZIP entries are supported')
    }
    const nameLength = buffer.readUInt16LE(cursor + 28)
    const extraLength = buffer.readUInt16LE(cursor + 30)
    const commentLength = buffer.readUInt16LE(cursor + 32)
    if (
      buffer.readUInt32LE(cursor + 20) === ZIP64_SENTINEL ||
      buffer.readUInt32LE(cursor + 24) === ZIP64_SENTINEL ||
      buffer.readUInt32LE(cursor + 42) === ZIP64_SENTINEL
    ) {
      fail('ARCHIVE_ZIP64', 'ZIP64 entries are not supported by the bounded transport')
    }
    if (
      nameLength > MMOOMM_ARCHIVE_LIMITS.maxNameBytes ||
      extraLength > MMOOMM_ARCHIVE_LIMITS.maxExtraBytes ||
      commentLength > MMOOMM_ARCHIVE_LIMITS.maxCommentBytes
    ) {
      fail('ARCHIVE_LIMIT', 'ZIP entry metadata exceeds the bounded transport limit')
    }
    cursor += 46 + nameLength + extraLength + commentLength
    if (cursor > end) fail('ARCHIVE_CENTRAL_DIRECTORY', 'ZIP central entry exceeds the declared central directory')
  }
  if (cursor !== end) fail('ARCHIVE_CENTRAL_DIRECTORY', 'ZIP central directory size does not match its entries')
}

const assertNoZip64ExtraFields = (fields, raw, label) => {
  if (raw.length > MMOOMM_ARCHIVE_LIMITS.maxExtraBytes) fail('ARCHIVE_LIMIT', `${label} exceeds the bounded metadata limit`)
  let parsedLength = 0
  for (const field of fields) {
    if (field.id === ZIP64_EXTRA_FIELD_ID) fail('ARCHIVE_ZIP64', 'ZIP64 entry metadata is not supported by the bounded transport')
    parsedLength += 4 + field.data.length
  }
  if (parsedLength !== raw.length) fail('ARCHIVE_EXTRA_FIELD', `${label} contains malformed trailing metadata`)
}

const readBoundedEntry = async (zipfile, entry, expectedCrc) => {
  let stream
  try {
    stream = await zipfile.openReadStreamPromise(entry)
    const chunks = []
    let size = 0
    let checksum = 0
    for await (const chunk of stream) {
      size += chunk.length
      if (size > MMOOMM_ARCHIVE_LIMITS.maxEntryBytes) {
        stream.destroy()
        fail('ARCHIVE_LIMIT', 'ZIP entry exceeds the bounded uncompressed size')
      }
      if (size > entry.uncompressedSize) {
        stream.destroy()
        fail('ARCHIVE_SIZE_MISMATCH', 'ZIP entry expands beyond its declared uncompressed size')
      }
      checksum = updateCrc32(checksum, chunk)
      chunks.push(chunk)
    }
    if (size !== entry.uncompressedSize) fail('ARCHIVE_SIZE_MISMATCH', 'ZIP entry uncompressed size does not match its content')
    if (checksum !== expectedCrc) fail('ARCHIVE_CRC', 'ZIP entry CRC-32 checksum does not match')
    return Buffer.concat(chunks, size)
  } catch (error) {
    if (error?.code) throw error
    if (error?.message?.includes('bytes in the stream')) {
      fail('ARCHIVE_SIZE_MISMATCH', 'ZIP entry uncompressed size does not match its content')
    }
    fail('ARCHIVE_DEFLATE', `ZIP entry cannot be read: ${error instanceof Error ? error.message : String(error)}`)
  }
}

const assertLocalHeaderMatches = async (zipfile, entry, name, flags, method, centralOffset) => {
  let local
  try {
    local = await zipfile.readLocalFileHeaderPromise(entry)
  } catch (error) {
    fail('ARCHIVE_LOCAL_HEADER', `ZIP local header is invalid: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (local.fileNameLength > MMOOMM_ARCHIVE_LIMITS.maxNameBytes)
    fail('ARCHIVE_LIMIT', 'ZIP local entry name exceeds the bounded metadata limit')
  const localFlags = local.generalPurposeBitFlag
  if (
    localFlags !== flags ||
    local.compressionMethod !== method ||
    local.crc32 !== entry.crc32 ||
    local.compressedSize !== entry.compressedSize ||
    local.uncompressedSize !== entry.uncompressedSize
  ) {
    fail('ARCHIVE_LOCAL_HEADER', 'ZIP local and central headers disagree')
  }
  const localName = decodeName(local.fileName, localFlags)
  if (localName !== name) fail('ARCHIVE_LOCAL_HEADER', 'ZIP local and central entry names disagree')
  let localFields
  try {
    localFields = yauzl.parseExtraFields(local.extraField)
  } catch {
    fail('ARCHIVE_EXTRA_FIELD', 'ZIP local extra fields are malformed')
  }
  assertNoZip64ExtraFields(localFields, local.extraField, 'ZIP local entry metadata')
  if (local.fileDataStart + entry.compressedSize > centralOffset) {
    fail('ARCHIVE_OVERLAP', 'ZIP entry payload overlaps the central directory')
  }
  return { start: entry.relativeOffsetOfLocalHeader, end: local.fileDataStart + entry.compressedSize }
}

/** Parse a bounded ZIP in memory without extracting paths to disk. */
export const readMmoommBundleArchive = async (input) => {
  const buffer = Buffer.from(boundedInputBuffer(input, MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes, 'ZIP archive'))
  const directory = inspectEndOfCentralDirectory(buffer)
  assertCentralDirectoryUsesSingleDisk(buffer, directory)

  let zipfile
  try {
    zipfile = await yauzl.fromBufferPromise(buffer, {
      decodeStrings: false,
      lazyEntries: true,
      validateEntrySizes: true,
      strictFileNames: true
    })
  } catch (error) {
    if (error?.code) throw error
    fail('ARCHIVE_FORMAT', `ZIP central directory is invalid: ${error instanceof Error ? error.message : String(error)}`)
  }

  const files = []
  const names = new Set()
  const localRanges = []
  let totalUncompressedBytes = 0
  try {
    if (zipfile.entryCount !== directory.entryCount) {
      fail('ARCHIVE_CENTRAL_DIRECTORY', 'ZIP end record and central directory entry counts disagree')
    }
    for await (const entry of zipfile.eachEntry()) {
      if (files.length >= MMOOMM_ARCHIVE_LIMITS.maxEntries) fail('ARCHIVE_LIMIT', 'ZIP entry count exceeds the bounded transport limit')
      if (entry.fileNameLength > MMOOMM_ARCHIVE_LIMITS.maxNameBytes)
        fail('ARCHIVE_LIMIT', 'ZIP entry name exceeds the bounded metadata limit')
      if (entry.fileCommentLength > MMOOMM_ARCHIVE_LIMITS.maxCommentBytes) {
        fail('ARCHIVE_LIMIT', 'ZIP entry comment exceeds the bounded metadata limit')
      }
      assertNoZip64ExtraFields(entry.extraFields, entry.extraFieldRaw, 'ZIP central entry metadata')
      const flags = entry.generalPurposeBitFlag
      if ((flags & (ENCRYPTED_FLAG | DATA_DESCRIPTOR_FLAG)) !== 0) {
        fail('ARCHIVE_ENCRYPTED_OR_STREAMED', 'Encrypted and data-descriptor ZIP entries are not allowed')
      }
      if (flags !== 0 && flags !== UTF8_NAME_FLAG) fail('ARCHIVE_FLAGS', 'ZIP entry uses unsupported general-purpose flags')
      if (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) {
        fail('ARCHIVE_COMPRESSION', 'Only stored and raw-deflate ZIP entries are supported')
      }
      if (
        !Number.isSafeInteger(entry.compressedSize) ||
        !Number.isSafeInteger(entry.uncompressedSize) ||
        !Number.isSafeInteger(entry.relativeOffsetOfLocalHeader) ||
        entry.compressedSize < 0 ||
        entry.uncompressedSize < 0 ||
        entry.relativeOffsetOfLocalHeader < 0 ||
        entry.compressedSize === ZIP64_SENTINEL ||
        entry.uncompressedSize === ZIP64_SENTINEL ||
        entry.relativeOffsetOfLocalHeader === ZIP64_SENTINEL
      ) {
        fail('ARCHIVE_ZIP64', 'ZIP64 entries are not supported by the bounded transport')
      }
      if (entry.compressedSize > MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes) {
        fail('ARCHIVE_LIMIT', 'ZIP compressed entry exceeds the bounded transport limit')
      }
      if (entry.uncompressedSize > MMOOMM_ARCHIVE_LIMITS.maxEntryBytes) {
        fail('ARCHIVE_LIMIT', 'ZIP entry exceeds the bounded transport limit')
      }
      totalUncompressedBytes += entry.uncompressedSize
      if (totalUncompressedBytes > MMOOMM_ARCHIVE_LIMITS.maxTotalUncompressedBytes) {
        fail('ARCHIVE_LIMIT', 'ZIP uncompressed payload exceeds the bounded transport limit')
      }

      const name = decodeName(entry.fileName, flags)
      assertPortableEntryName(name)
      const normalizedName = name.normalize('NFC').toLowerCase()
      if (names.has(normalizedName)) fail('ARCHIVE_DUPLICATE', 'ZIP entry names must be unique case-insensitively')
      names.add(normalizedName)
      assertRegularEntry(entry.versionMadeBy, entry.externalFileAttributes)
      if (files.length === 0 && entry.relativeOffsetOfLocalHeader !== 0) {
        fail('ARCHIVE_LOCAL_HEADER', 'ZIP transport does not allow prefixed or self-extracting archives')
      }

      const localRange = await assertLocalHeaderMatches(
        zipfile,
        entry,
        name,
        flags,
        entry.compressionMethod,
        directory.centralDirectoryOffset
      )
      if (localRanges.some((range) => localRange.start < range.end && localRange.end > range.start)) {
        fail('ARCHIVE_OVERLAP', 'ZIP local entry headers or payloads overlap')
      }
      localRanges.push(localRange)

      const content = await readBoundedEntry(zipfile, entry, entry.crc32)
      files.push({ name, content })
    }
  } catch (error) {
    if (error?.code) throw error
    if (error?.message?.includes('strong encryption')) fail('ARCHIVE_FLAGS', 'ZIP entry uses unsupported general-purpose flags')
    fail('ARCHIVE_FORMAT', `ZIP archive is invalid: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    zipfile.close()
  }

  if (files.length !== directory.entryCount) fail('ARCHIVE_CENTRAL_DIRECTORY', 'ZIP central directory entry count is inconsistent')
  if (localRanges.length > 0 && Math.min(...localRanges.map(({ start }) => start)) !== 0) {
    fail('ARCHIVE_LOCAL_HEADER', 'ZIP transport does not allow prefixed or self-extracting archives')
  }
  return { files, entryCount: files.length }
}

/** Create a deterministic single-entry ZIP using stored bytes. */
export const createMmoommBundleArchive = (input) => {
  const maxContentBytes = Math.min(
    MMOOMM_ARCHIVE_LIMITS.maxEntryBytes,
    MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes - MMOOMM_BUNDLE_ARCHIVE_OVERHEAD_BYTES
  )
  const content = boundedInputBuffer(input, maxContentBytes, 'Bundle')
  const archive = zipSync(
    {
      [MMOOMM_BUNDLE_ARCHIVE_ENTRY]: [
        content,
        {
          level: 0,
          mtime: new Date(1980, 0, 1, 0, 0, 0),
          os: 3,
          attrs: (UNIX_REGULAR_FILE | 0o644) << 16,
          flag: 0
        }
      ]
    },
    { level: 0, mtime: new Date(1980, 0, 1, 0, 0, 0), os: 3, attrs: (UNIX_REGULAR_FILE | 0o644) << 16, flag: 0 }
  )
  if (archive.byteLength !== content.byteLength + MMOOMM_BUNDLE_ARCHIVE_OVERHEAD_BYTES) {
    fail('ARCHIVE_WRITE', 'ZIP writer produced an unexpected archive size')
  }
  return Buffer.from(archive)
}

export const readMmoommBundleJsonArchive = async (input) => {
  const archive = await readMmoommBundleArchive(input)
  if (archive.entryCount !== 1 || archive.files[0]?.name !== MMOOMM_BUNDLE_ARCHIVE_ENTRY) {
    fail('ARCHIVE_ENTRY', `ZIP transport must contain exactly one ${MMOOMM_BUNDLE_ARCHIVE_ENTRY} entry`)
  }
  return archive.files[0].content
}
