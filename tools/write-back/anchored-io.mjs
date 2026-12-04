import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { invalidInput } from './errors.mjs'

export const MAX_JSON_BYTES = 64 * 1024 * 1024
export const MAX_TARGET_BYTES = 64 * 1024 * 1024
export const MAX_MANIFEST_BYTES = 1024 * 1024
export const IO_CHUNK_BYTES = 64 * 1024

const directoryFlags = fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW | fs.constants.O_CLOEXEC
const readFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_CLOEXEC
export const writeFlags =
  fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW | fs.constants.O_CLOEXEC
const procSuperMagic = 0x9fa0
let anchoredSupport

/** Verify the Linux procfs primitive required for handle-relative, no-symlink repository I/O. */
export const ensureAnchoredIo = async () => {
  if (!anchoredSupport) {
    anchoredSupport = (async () => {
      if (process.platform !== 'linux') {
        throw invalidInput('Anchored repository I/O requires Linux with procfs mounted at /proc/self/fd')
      }
      let stats
      try {
        stats = await fs.statfs('/proc/self/fd')
      } catch (error) {
        throw invalidInput(`Cannot verify anchored repository I/O support: ${error instanceof Error ? error.message : String(error)}`)
      }
      if (stats.type !== procSuperMagic) {
        throw invalidInput('Anchored repository I/O requires procfs mounted at /proc/self/fd')
      }
      const probe = await fs.open('/proc/self/fd', directoryFlags)
      await probe.close()
    })()
  }
  return anchoredSupport
}

export const fdPath = (directory, name = '') =>
  name ? path.join('/proc', 'self', 'fd', String(directory.fd), name) : path.join('/proc', 'self', 'fd', String(directory.fd))

export const openAt = (directory, name, flags, mode = 0o600) => fs.open(fdPath(directory, name), flags, mode)

export const openDirectory = async (root, segments) => {
  if (segments.length === 0) return { handle: root, close: async () => undefined }
  let current
  try {
    current = await openAt(root, segments[0], directoryFlags)
    for (const segment of segments.slice(1)) {
      const next = await openAt(current, segment, directoryFlags)
      await current.close()
      current = next
    }
    const handle = current
    return { handle, close: () => handle.close() }
  } catch (error) {
    if (current) await current.close().catch(() => undefined)
    throw error
  }
}

/** Open an absolute directory from / without following any symlink component. */
export const openAbsoluteDirectory = async (absolute) => {
  const filesystemRoot = path.parse(absolute).root
  const base = await fs.open(filesystemRoot, directoryFlags)
  try {
    const relative = absolute.slice(filesystemRoot.length)
    const segments = relative ? relative.split('/').filter(Boolean) : []
    if (segments.length === 0) return base
    const opened = await openDirectory(base, segments)
    await base.close()
    return opened.handle
  } catch (error) {
    await base.close().catch(() => undefined)
    throw error
  }
}

export const mkdirAt = (directory, name, mode = 0o700) => fs.mkdir(fdPath(directory, name), { mode })

export const renameBetween = (sourceDirectory, sourceName, destinationDirectory, destinationName) =>
  fs.rename(fdPath(sourceDirectory, sourceName), fdPath(destinationDirectory, destinationName))

export const linkBetween = (sourceDirectory, sourceName, destinationDirectory, destinationName) =>
  fs.link(fdPath(sourceDirectory, sourceName), fdPath(destinationDirectory, destinationName))

export const unlinkAt = (directory, name) => fs.unlink(fdPath(directory, name))

export const identityOf = (stats) => ({ dev: String(stats.dev), ino: String(stats.ino) })

export const sameIdentity = (left, right) => Boolean(left && right && left.dev === right.dev && left.ino === right.ino)

export const syncDirectory = async (directory) => {
  await directory.sync()
}

export const writeAll = async (handle, bytes) => {
  let offset = 0
  while (offset < bytes.length) {
    const { bytesWritten } = await handle.write(bytes, offset, bytes.length - offset, null)
    if (bytesWritten === 0) throw new Error('Filesystem write made no progress')
    offset += bytesWritten
  }
}

export const readBoundedHandle = async (handle, maximum, label, makeError = invalidInput) => {
  const chunks = []
  let total = 0
  while (total <= maximum) {
    const buffer = Buffer.allocUnsafe(Math.min(IO_CHUNK_BYTES, maximum + 1 - total))
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, null)
    if (bytesRead === 0) break
    total += bytesRead
    if (total > maximum) throw makeError(`${label} exceeds the ${maximum}-byte limit`)
    chunks.push(buffer.subarray(0, bytesRead))
  }
  return Buffer.concat(chunks, total)
}

export const hashHandle = async (handle, maximum, label, makeError = invalidInput) => {
  const hash = createHash('sha256')
  let total = 0
  while (total <= maximum) {
    const buffer = Buffer.allocUnsafe(Math.min(IO_CHUNK_BYTES, maximum + 1 - total))
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, null)
    if (bytesRead === 0) break
    total += bytesRead
    if (total > maximum) throw makeError(`${label} exceeds the ${maximum}-byte limit`)
    hash.update(buffer.subarray(0, bytesRead))
  }
  return { sha256: hash.digest('hex'), bytes: total }
}

export const copyHandle = async (source, destination, maximum, label, makeError = invalidInput) => {
  const hash = createHash('sha256')
  let total = 0
  while (total <= maximum) {
    const buffer = Buffer.allocUnsafe(Math.min(IO_CHUNK_BYTES, maximum + 1 - total))
    const { bytesRead } = await source.read(buffer, 0, buffer.length, null)
    if (bytesRead === 0) break
    total += bytesRead
    if (total > maximum) throw makeError(`${label} exceeds the ${maximum}-byte limit`)
    const bytes = buffer.subarray(0, bytesRead)
    hash.update(bytes)
    await writeAll(destination, bytes)
  }
  await destination.sync()
  return { sha256: hash.digest('hex'), bytes: total }
}

export const openRegularAt = async (directory, name, maximum, label, makeError = invalidInput) => {
  const handle = await openAt(directory, name, readFlags)
  try {
    const stats = await handle.stat({ bigint: true })
    if (!stats.isFile()) throw makeError(`${label} must be a regular file`)
    if (stats.size > BigInt(maximum)) throw makeError(`${label} exceeds the ${maximum}-byte limit`)
    return { handle, stats }
  } catch (error) {
    await handle.close().catch(() => undefined)
    throw error
  }
}
