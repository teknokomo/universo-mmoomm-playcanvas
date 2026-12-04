import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import test from 'node:test'
import {
  MMOOMM_ARCHIVE_LIMITS,
  MMOOMM_BUNDLE_ARCHIVE_ENTRY,
  MMOOMM_BUNDLE_ARCHIVE_OVERHEAD_BYTES,
  crc32,
  createMmoommBundleArchive,
  readMmoommBundleArchive,
  readMmoommBundleJsonArchive
} from './archive.mjs'

const entry = ({
  name = MMOOMM_BUNDLE_ARCHIVE_ENTRY,
  content = Buffer.from('{}'),
  method = 0,
  compressed = content,
  flags = 0x0800,
  versionMadeBy = (3 << 8) | 20,
  externalAttributes = 0,
  crc = crc32(content),
  compressedSize = compressed.length,
  uncompressedSize = content.length,
  centralExtra = Buffer.alloc(0),
  localExtra = Buffer.alloc(0),
  diskStart = 0
} = {}) => ({
  name,
  content,
  method,
  compressed,
  flags,
  versionMadeBy,
  externalAttributes,
  crc,
  compressedSize,
  uncompressedSize,
  centralExtra,
  localExtra,
  diskStart
})

const zip = (entries, { disk = 0, centralDisk = 0, trailing = Buffer.alloc(0), declaredCount = entries.length } = {}) => {
  const localParts = []
  const centralParts = []
  let offset = 0
  for (const item of entries) {
    const name = Buffer.from(item.name, 'utf8')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(item.flags, 6)
    local.writeUInt16LE(item.method, 8)
    local.writeUInt16LE(0x21, 12)
    local.writeUInt32LE(item.crc, 14)
    local.writeUInt32LE(item.compressedSize, 18)
    local.writeUInt32LE(item.uncompressedSize, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(item.localExtra.length, 28)
    localParts.push(local, name, item.localExtra, item.compressed)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(item.versionMadeBy, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(item.flags, 8)
    central.writeUInt16LE(item.method, 10)
    central.writeUInt16LE(0x21, 14)
    central.writeUInt32LE(item.crc, 16)
    central.writeUInt32LE(item.compressedSize, 20)
    central.writeUInt32LE(item.uncompressedSize, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(item.centralExtra.length, 30)
    central.writeUInt16LE(item.diskStart, 34)
    central.writeUInt32LE(item.externalAttributes >>> 0, 38)
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, name, item.centralExtra)
    offset += local.length + name.length + item.localExtra.length + item.compressed.length
  }

  const centralDirectory = Buffer.concat(centralParts)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(disk, 4)
  end.writeUInt16LE(centralDisk, 6)
  end.writeUInt16LE(declaredCount, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralDirectory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...localParts, centralDirectory, end, trailing])
}

const expectCode = async (actionOrPromise, code) => {
  let result
  try {
    result = typeof actionOrPromise === 'function' ? actionOrPromise() : actionOrPromise
  } catch (error) {
    assert.equal(error.code, code)
    return
  }
  await assert.rejects(Promise.resolve(result), (error) => error.code === code)
}

test('bundle archive round-trip is deterministic and preserves exact JSON bytes', async () => {
  const json = Buffer.from('{\n  "schemaVersion": 1,\n  "kind": "mmoomm_authoring_bundle"\n}\n')
  const first = createMmoommBundleArchive(json)
  const second = createMmoommBundleArchive(json)
  assert.deepEqual(first, second)
  assert.deepEqual(await readMmoommBundleJsonArchive(first), json)
  assert.deepEqual((await readMmoommBundleArchive(first)).files, [{ name: MMOOMM_BUNDLE_ARCHIVE_ENTRY, content: json }])
})

test('bundle archive writer respects the full-archive boundary including ZIP headers', async () => {
  const maxContentBytes = MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes - MMOOMM_BUNDLE_ARCHIVE_OVERHEAD_BYTES
  const content = Buffer.alloc(maxContentBytes)
  const archive = createMmoommBundleArchive(content)
  assert.equal(archive.length, MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes)
  assert.deepEqual(await readMmoommBundleJsonArchive(archive), content)
  await expectCode(() => createMmoommBundleArchive(Buffer.alloc(maxContentBytes + 1)), 'ARCHIVE_LIMIT')
})

test('bundle archive accepts bounded raw-deflate entries and verifies CRC', async () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926)
  const content = Buffer.from('compressed bundle payload')
  const compressed = deflateRawSync(content)
  const archive = zip([entry({ content, compressed, method: 8 })])
  assert.deepEqual(await readMmoommBundleJsonArchive(archive), content)
  await expectCode(
    readMmoommBundleArchive(zip([entry({ content, compressed, method: 8, uncompressedSize: content.length - 1 })])),
    'ARCHIVE_SIZE_MISMATCH'
  )
  await expectCode(
    readMmoommBundleArchive(zip([entry({ content, compressed, method: 8, uncompressedSize: content.length + 1 })])),
    'ARCHIVE_SIZE_MISMATCH'
  )
  const corrupted = createMmoommBundleArchive(content)
  corrupted[30 + MMOOMM_BUNDLE_ARCHIVE_ENTRY.length] ^= 0xff
  await expectCode(readMmoommBundleJsonArchive(corrupted), 'ARCHIVE_CRC')
})

for (const [label, name, code] of [
  ['parent traversal', '../bundle.json', 'ARCHIVE_UNSAFE_PATH'],
  ['absolute path', '/bundle.json', 'ARCHIVE_UNSAFE_PATH'],
  ['windows path', 'C:/bundle.json', 'ARCHIVE_UNSAFE_PATH'],
  ['backslash path', 'folder\\bundle.json', 'ARCHIVE_UNSAFE_PATH'],
  ['dot segment', './bundle.json', 'ARCHIVE_UNSAFE_PATH'],
  ['empty segment', 'folder//bundle.json', 'ARCHIVE_UNSAFE_PATH']
]) {
  test(`bundle archive rejects ${label}`, async () => {
    await expectCode(readMmoommBundleArchive(zip([entry({ name })])), code)
  })
}

test('bundle archive rejects duplicate case-insensitive names, offsets and overlapping local ranges', async () => {
  await expectCode(readMmoommBundleArchive(zip([entry(), entry({ name: 'BUNDLE.JSON' })])), 'ARCHIVE_DUPLICATE')
  const duplicateOffset = zip([entry(), entry()])
  const secondCentral = duplicateOffset.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), 47)
  assert.notEqual(secondCentral, -1)
  duplicateOffset.writeUInt32LE(0, secondCentral + 42)
  await expectCode(readMmoommBundleArchive(duplicateOffset), 'ARCHIVE_DUPLICATE')

  const overlapContent = Buffer.from('overlapping payload')
  const overlapCompressed = deflateRawSync(overlapContent)
  const overlapping = zip([
    entry({ content: overlapContent, compressed: overlapCompressed, method: 8, compressedSize: overlapCompressed.length + 5 }),
    entry({ name: 'second.json' })
  ])
  await expectCode(readMmoommBundleArchive(overlapping), 'ARCHIVE_OVERLAP')
})

test('bundle archive rejects symlinks, special files and Windows reparse points', async () => {
  await expectCode(readMmoommBundleArchive(zip([entry({ externalAttributes: 0o120777 << 16 })])), 'ARCHIVE_SYMLINK')
  await expectCode(readMmoommBundleArchive(zip([entry({ externalAttributes: 0o020644 << 16 })])), 'ARCHIVE_SPECIAL_FILE')
  await expectCode(readMmoommBundleArchive(zip([entry({ externalAttributes: 0x0400 })])), 'ARCHIVE_REPARSE_POINT')
  await expectCode(readMmoommBundleArchive(zip([entry({ externalAttributes: 0x10 })])), 'ARCHIVE_SPECIAL_FILE')
})

test('bundle archive rejects oversized declared payloads before inflation', async () => {
  const content = Buffer.from('small')
  const compressed = deflateRawSync(content)
  await expectCode(
    readMmoommBundleArchive(zip([entry({ content, compressed, method: 8, uncompressedSize: MMOOMM_ARCHIVE_LIMITS.maxEntryBytes + 1 })])),
    'ARCHIVE_LIMIT'
  )
  await expectCode(
    readMmoommBundleArchive(
      zip([entry({ content, compressed, method: 8, uncompressedSize: MMOOMM_ARCHIVE_LIMITS.maxTotalUncompressedBytes + 1 })])
    ),
    'ARCHIVE_LIMIT'
  )
})

test('bundle archive rejects multi-disk, ZIP64, encryption, streamed entries and unsupported compression', async () => {
  await expectCode(readMmoommBundleArchive(zip([entry()], { disk: 1 })), 'ARCHIVE_MULTI_DISK')
  await expectCode(readMmoommBundleArchive(zip([entry()], { centralDisk: 1 })), 'ARCHIVE_MULTI_DISK')
  await expectCode(readMmoommBundleArchive(zip([entry({ diskStart: 1 })])), 'ARCHIVE_MULTI_DISK')
  await expectCode(readMmoommBundleArchive(zip([entry({ compressedSize: 0xffffffff })])), 'ARCHIVE_ZIP64')
  await expectCode(readMmoommBundleArchive(zip([entry({ centralExtra: Buffer.from([0x01, 0x00, 0x00, 0x00]) })])), 'ARCHIVE_ZIP64')
  await expectCode(readMmoommBundleArchive(zip([entry({ localExtra: Buffer.from([0x01, 0x00, 0x00, 0x00]) })])), 'ARCHIVE_ZIP64')
  await expectCode(readMmoommBundleArchive(zip([entry({ flags: 0x0801 })])), 'ARCHIVE_ENCRYPTED_OR_STREAMED')
  await expectCode(readMmoommBundleArchive(zip([entry({ flags: 0x0808 })])), 'ARCHIVE_ENCRYPTED_OR_STREAMED')
  await expectCode(readMmoommBundleArchive(zip([entry({ flags: 0x0802 })])), 'ARCHIVE_FLAGS')
  await expectCode(readMmoommBundleArchive(zip([entry({ method: 99 })])), 'ARCHIVE_COMPRESSION')
})

test('bundle archive rejects ZIP64 end records, truncation, trailing data and inconsistent structures', async () => {
  const valid = createMmoommBundleArchive(Buffer.from('{}'))
  await expectCode(readMmoommBundleArchive(valid.subarray(0, valid.length - 1)), 'ARCHIVE_EOCD')
  await expectCode(readMmoommBundleArchive(Buffer.concat([valid, Buffer.from('x')])), 'ARCHIVE_EOCD')
  await expectCode(readMmoommBundleArchive(zip([entry()], { trailing: Buffer.from('x') })), 'ARCHIVE_EOCD')

  const eocdOffset = valid.length - 22
  const zip64Records = Buffer.alloc(76)
  zip64Records.writeUInt32LE(0x06064b50, 0)
  zip64Records.writeBigUInt64LE(44n, 4)
  zip64Records.writeUInt16LE(45, 12)
  zip64Records.writeUInt16LE(45, 14)
  zip64Records.writeBigUInt64LE(1n, 24)
  zip64Records.writeBigUInt64LE(1n, 32)
  zip64Records.writeBigUInt64LE(BigInt(valid.readUInt32LE(eocdOffset + 12)), 40)
  zip64Records.writeBigUInt64LE(BigInt(valid.readUInt32LE(eocdOffset + 16)), 48)
  zip64Records.writeUInt32LE(0x07064b50, 56)
  zip64Records.writeBigUInt64LE(BigInt(eocdOffset), 64)
  zip64Records.writeUInt32LE(1, 72)
  const zip64 = Buffer.concat([valid.subarray(0, eocdOffset), zip64Records, valid.subarray(eocdOffset)])
  await expectCode(readMmoommBundleArchive(zip64), 'ARCHIVE_ZIP64')

  const prefix = Buffer.from('MZ')
  const prefixed = Buffer.concat([prefix, valid])
  const prefixedCentral = prefixed.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]))
  const prefixedEnd = prefixed.length - 22
  prefixed.writeUInt32LE(prefixed.readUInt32LE(prefixedCentral + 42) + prefix.length, prefixedCentral + 42)
  prefixed.writeUInt32LE(prefixed.readUInt32LE(prefixedEnd + 16) + prefix.length, prefixedEnd + 16)
  await expectCode(readMmoommBundleArchive(prefixed), 'ARCHIVE_LOCAL_HEADER')

  const wrongName = zip([entry()])
  const localName = Buffer.from('other.json')
  wrongName.writeUInt16LE(localName.length, 26)
  wrongName.fill(0, 30, 30 + MMOOMM_BUNDLE_ARCHIVE_ENTRY.length)
  localName.copy(wrongName, 30)
  await expectCode(readMmoommBundleArchive(wrongName), 'ARCHIVE_LOCAL_HEADER')
})

test('bundle archive rejects malformed extra fields, comments, and invalid name encodings', async () => {
  await expectCode(readMmoommBundleArchive(zip([entry({ centralExtra: Buffer.from([1, 2, 3]) })])), 'ARCHIVE_EXTRA_FIELD')
  await expectCode(readMmoommBundleArchive(zip([entry({ flags: 0, name: 'café.json' })])), 'ARCHIVE_NAME_ENCODING')
})

test('bundle JSON archive requires exactly the canonical bundle.json entry', async () => {
  await expectCode(readMmoommBundleJsonArchive(zip([entry({ name: 'other.json' })])), 'ARCHIVE_ENTRY')
  await expectCode(readMmoommBundleJsonArchive(zip([entry(), entry({ name: 'extra.txt' })])), 'ARCHIVE_ENTRY')
})

test('archive reader snapshots bounded caller input before asynchronous parsing', async () => {
  const source = createMmoommBundleArchive(Buffer.from('{"stable":true}'))
  const callerBuffer = Buffer.from(source)
  const read = readMmoommBundleJsonArchive(callerBuffer)
  callerBuffer.fill(0)
  assert.deepEqual(await read, Buffer.from('{"stable":true}'))
})

test('archive input limits are checked before copying or allocating', async () => {
  const oversized = Buffer.alloc(MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes + 1)
  await expectCode(readMmoommBundleArchive(oversized), 'ARCHIVE_LIMIT')
  await expectCode(() => createMmoommBundleArchive(oversized), 'ARCHIVE_LIMIT')
})
