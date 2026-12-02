import fs from 'node:fs/promises'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import { MMOOMM_EMPTY_SHA256 } from '@teknokomo/mmoomm-playcanvas/authoring/write-back'
import { WriteBackError, baseConflict } from './errors.mjs'
import {
  MAX_TARGET_BYTES,
  copyHandle,
  hashHandle,
  identityOf,
  linkBetween,
  openAt,
  openDirectory,
  openRegularAt,
  renameBetween,
  sameIdentity,
  syncDirectory,
  unlinkAt,
  writeAll,
  writeFlags
} from './anchored-io.mjs'

const missing = (error) => error && typeof error === 'object' && error.code === 'ENOENT'
const readFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_CLOEXEC
const invalidTarget = (message) => new WriteBackError('INVALID_TARGET', message)
const rollbackFailed = (message, failures = []) => new WriteBackError('ROLLBACK_FAILED', message, failures)

export const openTargetParent = async (root, file) => {
  const segments = file.split('/').slice(0, -1)
  try {
    return await openDirectory(root.handle, segments)
  } catch (error) {
    throw invalidTarget(`Cannot inspect repository target: ${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const inspectTargetAt = async (directory, name, file) => {
  let handle
  try {
    const directoryStats = await directory.stat({ bigint: true })
    try {
      handle = await openAt(directory, name, readFlags)
    } catch (error) {
      if (missing(error)) {
        return {
          exists: false,
          beforeSha256: MMOOMM_EMPTY_SHA256,
          mode: null,
          identity: null,
          device: String(directoryStats.dev)
        }
      }
      throw error
    }
    const stats = await handle.stat({ bigint: true })
    if (!stats.isFile()) throw invalidTarget(`Target is not a regular file: ${file}`)
    const result = await hashHandle(handle, MAX_TARGET_BYTES, `Repository target ${file}`, invalidTarget)
    return {
      exists: true,
      beforeSha256: result.sha256,
      bytes: result.bytes,
      mode: Number(stats.mode & 0o777n),
      identity: identityOf(stats),
      device: String(stats.dev)
    }
  } catch (error) {
    if (error instanceof WriteBackError) throw error
    throw invalidTarget(`Cannot inspect repository target: ${file}: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    if (handle) await handle.close().catch(() => undefined)
  }
}

export const inspectTarget = async (root, file) => {
  const parent = await openTargetParent(root, file)
  try {
    return await inspectTargetAt(parent.handle, path.basename(file), file)
  } finally {
    await parent.close()
  }
}

export const newFileName = (entry) => `${entry.index}.new`
export const backupFileName = (entry) => `${entry.index}.bak`
export const quarantineFileName = (entry) => `${entry.index}.rollback`

export const inspectIdentityAt = async (directory, name) => {
  let handle
  try {
    handle = await openAt(directory, name, readFlags)
    const stats = await handle.stat({ bigint: true })
    if (!stats.isFile()) throw new Error('Expected a regular file')
    return { identity: identityOf(stats), stats }
  } catch (error) {
    if (missing(error)) return null
    throw error
  } finally {
    if (handle) await handle.close().catch(() => undefined)
  }
}

export const hashFileAt = async (directory, name, maximum, label) => {
  const opened = await openRegularAt(directory, name, maximum, label, invalidTarget)
  try {
    return await hashHandle(opened.handle, maximum, label, invalidTarget)
  } finally {
    await opened.handle.close()
  }
}

export const conflictFor = (entry, current, reason) =>
  baseConflict([
    {
      file: entry.file,
      expectedBaseSha256: entry.beforeSha256,
      actualBaseSha256: current?.beforeSha256 ?? MMOOMM_EMPTY_SHA256,
      reason
    }
  ])

export const baseIdentityMatches = (current, entry) =>
  current.exists === entry.beforeExists &&
  (entry.beforeExists ? sameIdentity(current.identity, entry.beforeIdentity) : current.identity === null) &&
  current.mode === entry.mode

export const prepareEntry = async (root, transaction, entry, text) => {
  const parent = await openTargetParent(root, entry.file)
  try {
    const parentStats = await parent.handle.stat({ bigint: true })
    const transactionStats = await transaction.handle.stat({ bigint: true })
    if (String(parentStats.dev) !== entry.device || String(transactionStats.dev) !== entry.device) {
      throw new WriteBackError('WRITE_FAILED', `Repository target must be on the journal filesystem: ${entry.file}`)
    }
    await syncDirectory(parent.handle)
    if (entry.beforeExists) {
      const source = await openRegularAt(
        parent.handle,
        path.basename(entry.file),
        MAX_TARGET_BYTES,
        `Repository target ${entry.file}`,
        invalidTarget
      )
      let backup
      try {
        if (!sameIdentity(identityOf(source.stats), entry.beforeIdentity) || Number(source.stats.mode & 0o777n) !== entry.mode) {
          const current = await inspectTarget(root, entry.file)
          throw conflictFor(entry, current, 'base_identity_changed')
        }
        backup = await openAt(transaction.handle, backupFileName(entry), writeFlags, entry.mode)
        const copied = await copyHandle(source.handle, backup, MAX_TARGET_BYTES, `Repository target ${entry.file}`, invalidTarget)
        if (copied.sha256 !== entry.beforeSha256) throw conflictFor(entry, { beforeSha256: copied.sha256 }, 'base_hash_mismatch')
        await backup.chmod(entry.mode)
        await backup.sync()
      } finally {
        await backup?.close().catch(() => undefined)
        await source.handle.close()
      }
      const backupInfo = await inspectIdentityAt(transaction.handle, backupFileName(entry))
      if (!backupInfo) throw new WriteBackError('WRITE_FAILED', `Cannot inspect repository backup: ${entry.file}`)
      entry.backupIdentity = backupInfo.identity
    }

    const temporary = await openAt(transaction.handle, newFileName(entry), writeFlags, entry.mode ?? 0o666)
    try {
      await writeAll(temporary, Buffer.from(text, 'utf8'))
      if (entry.beforeExists) await temporary.chmod(entry.mode)
      await temporary.sync()
    } finally {
      await temporary.close()
    }
    const temporaryInfo = await inspectIdentityAt(transaction.handle, newFileName(entry))
    if (!temporaryInfo) throw new WriteBackError('WRITE_FAILED', `Cannot inspect prepared repository file: ${entry.file}`)
    entry.afterIdentity = temporaryInfo.identity
    entry.state = 'prepared'
  } finally {
    await parent.close()
  }
}

const restoreQuarantinedBase = async (transaction, parent, entry) => {
  const quarantine = quarantineFileName(entry)
  const targetName = path.basename(entry.file)
  const current = await inspectTargetAt(parent, targetName, entry.file)
  if (current.exists) {
    throw rollbackFailed('Cannot restore quarantined base without overwriting an external target')
  }
  await linkBetween(transaction.handle, quarantine, parent, targetName)
  await syncDirectory(parent)
  await unlinkAt(transaction.handle, quarantine)
  await syncDirectory(transaction.handle)
}

export const commitEntry = async (root, transaction, entry) => {
  const parent = await openTargetParent(root, entry.file)
  try {
    const parentStats = await parent.handle.stat({ bigint: true })
    const transactionStats = await transaction.handle.stat({ bigint: true })
    if (String(parentStats.dev) !== entry.device || String(transactionStats.dev) !== entry.device) {
      throw new WriteBackError('WRITE_FAILED', `Repository target moved to a different filesystem: ${entry.file}`)
    }
    const targetName = path.basename(entry.file)
    const current = await inspectTargetAt(parent.handle, targetName, entry.file)
    if (current.beforeSha256 !== entry.beforeSha256) {
      throw conflictFor(entry, current, current.exists ? 'base_hash_mismatch' : 'missing_file_requires_zero_base_hash')
    }
    if (!baseIdentityMatches(current, entry)) throw conflictFor(entry, current, 'base_identity_changed')

    const quarantine = quarantineFileName(entry)
    if (entry.beforeExists) {
      if (await inspectIdentityAt(transaction.handle, quarantine)) {
        throw new WriteBackError('WRITE_FAILED', `Repository quarantine already exists: ${entry.file}`)
      }
      // Capture the exact target inode atomically. A writer that races this rename is captured too,
      // so it can be restored instead of being silently overwritten by the prepared file.
      await renameBetween(parent.handle, targetName, transaction.handle, quarantine)
      await syncDirectory(parent.handle)
      await syncDirectory(transaction.handle)
      const quarantined = await inspectTargetAt(transaction.handle, quarantine, entry.file)
      if (quarantined.beforeSha256 !== entry.beforeSha256 || !baseIdentityMatches(quarantined, entry)) {
        await restoreQuarantinedBase(transaction, parent.handle, entry)
        throw conflictFor(
          entry,
          quarantined,
          quarantined.beforeSha256 === entry.beforeSha256 ? 'base_identity_changed' : 'base_hash_mismatch'
        )
      }
    }

    try {
      // Hard-link publication is atomic and fails with EEXIST rather than replacing a racing writer.
      await linkBetween(transaction.handle, newFileName(entry), parent.handle, targetName)
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
      const external = await inspectTargetAt(parent.handle, targetName, entry.file)
      throw conflictFor(entry, external, 'base_identity_changed')
    }
    await syncDirectory(parent.handle)
    if (entry.beforeExists) await unlinkAt(transaction.handle, quarantine)
    await unlinkAt(transaction.handle, newFileName(entry))
    await syncDirectory(transaction.handle)
  } finally {
    await parent.close()
  }
}
