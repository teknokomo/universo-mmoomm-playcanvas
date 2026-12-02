import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import { TextDecoder } from 'node:util'
import { randomBytes } from 'node:crypto'
import { generatorEntryUrl } from '../bundle/generator-runtime.mjs'
import {
  MMOOMM_EMPTY_SHA256,
  mmoommWriteBackReceiptSchema,
  validateMmoommWriteBackBundle
} from '@teknokomo/mmoomm-playcanvas/authoring/write-back'
import { WriteBackError, baseConflict, invalidBundle, invalidInput } from './errors.mjs'
import { atomicWrite, parseJson, readJson, serialize, sha256 } from './json.mjs'
import {
  MAX_MANIFEST_BYTES,
  MAX_TARGET_BYTES,
  copyHandle,
  ensureAnchoredIo,
  fdPath,
  hashHandle,
  identityOf,
  linkBetween,
  openAbsoluteDirectory,
  openAt,
  openDirectory,
  openRegularAt,
  readBoundedHandle,
  renameBetween,
  sameIdentity,
  syncDirectory,
  unlinkAt,
  writeAll,
  writeFlags
} from './anchored-io.mjs'
import {
  STATE_DIRECTORY,
  createTransactionDirectory,
  deleteJournal,
  openStateDirectory,
  openTransactionDirectory,
  processStartTime,
  readJournal,
  removeTransactionDirectory,
  writeJournal
} from './journal.mjs'

const compare = (left, right) => (left < right ? -1 : left > right ? 1 : 0)
const { buildBundle } = await import(generatorEntryUrl.href)
const missing = (error) => error && typeof error === 'object' && error.code === 'ENOENT'
const readFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_CLOEXEC
const authoringSourceDirectories = ['src', 'modules', 'projects']
const authoringSourcePrefix = /^packages\/authoring\/(?:src|modules|projects)\//u
const maxAuthoringSourceBytes = 5 * 1024 * 1024
const activeRootOwners = new Map()
const rootIdentityKey = (identity) => `${identity.dev}:${identity.ino}`

const registerActiveOwner = (identity, token) => {
  const key = rootIdentityKey(identity)
  const owners = activeRootOwners.get(key) ?? new Set()
  owners.add(token)
  activeRootOwners.set(key, owners)
  return key
}

const unregisterActiveOwner = (key, token) => {
  const owners = activeRootOwners.get(key)
  if (!owners) return
  owners.delete(token)
  if (owners.size === 0) activeRootOwners.delete(key)
}

const invalidTarget = (message) => new WriteBackError('INVALID_TARGET', message)
const rollbackFailed = (message, failures = []) => new WriteBackError('ROLLBACK_FAILED', message, failures)

const validateRoot = async (requestedRoot) => {
  await ensureAnchoredIo()
  const rootPath = path.resolve(requestedRoot)
  let handle
  try {
    handle = await openAbsoluteDirectory(rootPath)
  } catch {
    throw invalidInput(`Invalid product root: ${rootPath}`)
  }
  try {
    const stats = await handle.stat({ bigint: true })
    if (!stats.isDirectory()) throw invalidInput(`Invalid product root: ${rootPath}`)
    let manifest
    try {
      manifest = await openRegularAt(handle, 'package.json', MAX_MANIFEST_BYTES, 'Product package manifest')
    } catch (error) {
      throw invalidInput(`Invalid product package manifest: ${error instanceof Error ? error.message : String(error)}`)
    }
    let value
    try {
      const bytes = await readBoundedHandle(manifest.handle, MAX_MANIFEST_BYTES, 'Product package manifest')
      value = parseJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes), 'product package manifest')
    } finally {
      await manifest.handle.close()
    }
    if (value.name !== '@teknokomo/mmoomm-playcanvas' || typeof value.version !== 'string' || !value.version) {
      throw invalidInput('Product root package name or version is invalid')
    }
    return { handle, productVersion: value.version, identity: identityOf(stats) }
  } catch (error) {
    await handle.close().catch(() => undefined)
    throw error
  }
}

const validateBundle = (value, productVersion) => {
  let bundle
  try {
    bundle = validateMmoommWriteBackBundle(value)
  } catch (error) {
    throw invalidBundle(`Invalid write-back bundle: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (bundle.productVersion !== productVersion) {
    throw invalidBundle(`Write-back productVersion ${bundle.productVersion} does not match repository version ${productVersion}`)
  }
  for (const entry of bundle.files) {
    if (sha256(entry.text) !== entry.sha256) {
      throw invalidBundle(`Target text hash mismatch: ${entry.file}`)
    }
  }
  return { ...bundle, files: [...bundle.files].sort((left, right) => compare(left.file, right.file)) }
}

const openTargetParent = async (root, file) => {
  const segments = file.split('/').slice(0, -1)
  try {
    return await openDirectory(root.handle, segments)
  } catch (error) {
    throw invalidTarget(`Cannot inspect repository target: ${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

const inspectTargetAt = async (directory, name, file) => {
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

const inspectTarget = async (root, file) => {
  const parent = await openTargetParent(root, file)
  try {
    return await inspectTargetAt(parent.handle, path.basename(file), file)
  } finally {
    await parent.close()
  }
}

const preflight = async (root, bundle) => {
  const targets = []
  const conflicts = []
  for (const entry of bundle.files) {
    if (entry.file.split('/')[0].toLowerCase() === STATE_DIRECTORY) {
      throw invalidTarget(`Repository target uses the reserved write-back state directory: ${entry.file}`)
    }
    const target = await inspectTarget(root, entry.file)
    targets.push({ entry, ...target })
    if (target.beforeSha256 !== entry.baseSha256) {
      conflicts.push({
        file: entry.file,
        expectedBaseSha256: entry.baseSha256,
        actualBaseSha256: target.beforeSha256,
        reason: target.exists ? 'base_hash_mismatch' : 'missing_file_requires_zero_base_hash'
      })
    }
  }
  if (conflicts.length) throw baseConflict(conflicts)
  return targets
}

const scanAuthoringDirectory = async (root, segments, files) => {
  let directory
  try {
    directory = await openDirectory(root.handle, segments)
    const entries = await fs.readdir(fdPath(directory.handle), { withFileTypes: true })
    entries.sort((left, right) => compare(left.name, right.name))
    for (const entry of entries) {
      const childSegments = [...segments, entry.name]
      const file = childSegments.join('/')
      if (entry.isSymbolicLink()) throw invalidBundle(`Authoring symlinks are not allowed: ${file}`)
      if (entry.isDirectory()) {
        await scanAuthoringDirectory(root, childSegments, files)
        continue
      }
      if (!entry.isFile()) throw invalidBundle(`Authoring source must be a regular file: ${file}`)
      let opened
      try {
        opened = await openRegularAt(directory.handle, entry.name, maxAuthoringSourceBytes, `Authoring source ${file}`, invalidBundle)
        const bytes = await readBoundedHandle(opened.handle, maxAuthoringSourceBytes, `Authoring source ${file}`, invalidBundle)
        let text
        try {
          text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
        } catch {
          throw invalidBundle(`Authoring source must be UTF-8 text: ${file}`)
        }
        files.push({ file, sha256: sha256(bytes), text })
      } finally {
        await opened?.handle.close()
      }
    }
  } catch (error) {
    if (error instanceof WriteBackError) throw error
    throw invalidBundle(`Cannot inspect authoring source tree: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    await directory?.close()
  }
}

const validateResultingAuthoringManifest = async (root, bundle) => {
  const files = []
  for (const sourceDirectory of authoringSourceDirectories) {
    await scanAuthoringDirectory(root, ['packages', 'authoring', sourceDirectory], files)
  }
  const resultingSources = new Map(files.map((source) => [source.file, source]))
  for (const entry of bundle.files) {
    if (authoringSourcePrefix.test(entry.file)) {
      resultingSources.set(entry.file, { file: entry.file, sha256: entry.sha256, text: entry.text })
    }
  }
  try {
    await buildBundle(
      root.productVersion,
      [...resultingSources.values()].sort((left, right) => compare(left.file, right.file))
    )
  } catch (error) {
    throw invalidBundle(
      `Staged result is not a valid complete authoring manifest: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

const receiptFor = (bundle, targets) => {
  const files = targets.map((target) => ({
    file: target.entry.file,
    status: !target.exists ? 'created' : target.beforeSha256 === target.entry.sha256 ? 'unchanged' : 'updated',
    beforeSha256: target.beforeSha256,
    afterSha256: target.entry.sha256
  }))
  const changedPaths = files.filter((entry) => entry.status !== 'unchanged').map((entry) => entry.file)
  return mmoommWriteBackReceiptSchema.parse({
    schemaVersion: bundle.schemaVersion,
    product: bundle.product,
    productVersion: bundle.productVersion,
    sourceRevision: bundle.sourceRevision,
    status: changedPaths.length ? 'applied' : 'noop',
    files,
    changedPaths
  })
}

const newFileName = (entry) => `${entry.index}.new`
const backupFileName = (entry) => `${entry.index}.bak`
const quarantineFileName = (entry) => `${entry.index}.rollback`

const inspectIdentityAt = async (directory, name) => {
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

const hashFileAt = async (directory, name, maximum, label) => {
  const opened = await openRegularAt(directory, name, maximum, label, invalidTarget)
  try {
    return await hashHandle(opened.handle, maximum, label, invalidTarget)
  } finally {
    await opened.handle.close()
  }
}

const conflictFor = (entry, current, reason) =>
  baseConflict([
    {
      file: entry.file,
      expectedBaseSha256: entry.beforeSha256,
      actualBaseSha256: current?.beforeSha256 ?? MMOOMM_EMPTY_SHA256,
      reason
    }
  ])

const baseIdentityMatches = (current, entry) =>
  current.exists === entry.beforeExists &&
  (entry.beforeExists ? sameIdentity(current.identity, entry.beforeIdentity) : current.identity === null) &&
  current.mode === entry.mode

const prepareEntry = async (root, transaction, entry, text) => {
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

const commitEntry = async (root, transaction, entry) => {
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

const verifyBackup = async (transaction, entry) => {
  const info = await inspectIdentityAt(transaction.handle, backupFileName(entry))
  if (!info || !sameIdentity(info.identity, entry.backupIdentity)) throw new Error('Repository backup identity changed')
  const digest = await hashFileAt(transaction.handle, backupFileName(entry), MAX_TARGET_BYTES, `Repository backup ${entry.file}`)
  if (digest.sha256 !== entry.beforeSha256) throw new Error('Repository backup hash changed')
}

const restoreBackup = async (transaction, parent, entry) => {
  await verifyBackup(transaction, entry)
  await linkBetween(transaction.handle, backupFileName(entry), parent, path.basename(entry.file))
  await syncDirectory(parent)
  await syncDirectory(transaction.handle)
}

const isExpectedAfterFile = async (transaction, name, entry) => {
  const info = await inspectIdentityAt(transaction, name)
  if (!info || !sameIdentity(info.identity, entry.afterIdentity)) return false
  const digest = await hashFileAt(transaction, name, MAX_TARGET_BYTES, `Prepared repository file ${entry.file}`)
  return digest.sha256 === entry.afterSha256
}

const isExpectedBeforeFile = async (transaction, name, entry) => {
  if (!entry.beforeExists) return false
  const info = await inspectIdentityAt(transaction, name)
  if (!info || !sameIdentity(info.identity, entry.beforeIdentity)) return false
  const digest = await hashFileAt(transaction, name, MAX_TARGET_BYTES, `Quarantined repository file ${entry.file}`)
  return digest.sha256 === entry.beforeSha256
}

const isExpectedAfterTarget = async (parent, entry) => {
  const current = await inspectTargetAt(parent, path.basename(entry.file), entry.file)
  return (
    current.exists &&
    sameIdentity(current.identity, entry.afterIdentity) &&
    (await hashFileAt(parent, path.basename(entry.file), MAX_TARGET_BYTES, `Repository target ${entry.file}`)).sha256 === entry.afterSha256
  )
}

const resolveQuarantine = async (transaction, parent, entry) => {
  const name = quarantineFileName(entry)
  const info = await inspectIdentityAt(transaction, name)
  if (!info) return
  const targetName = path.basename(entry.file)
  const current = await inspectTargetAt(parent, targetName, entry.file)
  if (await isExpectedAfterFile(transaction, name, entry)) {
    if (current.exists) {
      if (entry.beforeExists && sameIdentity(current.identity, entry.beforeIdentity)) {
        await unlinkAt(transaction, name)
      } else if (entry.beforeExists && sameIdentity(current.identity, entry.backupIdentity)) {
        await unlinkAt(transaction, name)
      } else {
        throw new Error('Refusing to overwrite an externally changed file during rollback')
      }
    } else if (entry.beforeExists) {
      await restoreBackup(transaction, parent, entry)
      await unlinkAt(transaction, name)
    } else {
      await unlinkAt(transaction, name)
    }
  } else if (await isExpectedBeforeFile(transaction, name, entry)) {
    if (!current.exists) {
      await linkBetween(transaction, name, parent, targetName)
      await unlinkAt(transaction, name)
    } else if (sameIdentity(current.identity, info.identity)) {
      await unlinkAt(transaction, name)
    } else if (await isExpectedAfterTarget(parent, entry)) {
      // The new inode was published before the old target quarantine was cleaned up.
      await unlinkAt(transaction, name)
    } else if (entry.state !== 'committed') {
      // This entry never committed; preserve the external target and discard only our old inode.
      await unlinkAt(transaction, name)
    } else {
      throw new Error('Refusing to overwrite an externally changed file during rollback')
    }
  } else {
    if (!current.exists) {
      await linkBetween(transaction, name, parent, targetName)
    } else if (!sameIdentity(current.identity, info.identity)) {
      throw new Error('Externally changed rollback content cannot be restored without overwriting another file')
    }
    await unlinkAt(transaction, name)
  }
  await syncDirectory(parent)
  await syncDirectory(transaction)
}

const rollbackEntry = async (root, transaction, entry) => {
  const parent = await openTargetParent(root, entry.file)
  try {
    await resolveQuarantine(transaction, parent.handle, entry)
    let current = await inspectTargetAt(parent.handle, path.basename(entry.file), entry.file)
    const expectedAfter =
      current.exists &&
      sameIdentity(current.identity, entry.afterIdentity) &&
      (await hashFileAt(parent.handle, path.basename(entry.file), MAX_TARGET_BYTES, `Repository target ${entry.file}`)).sha256 ===
        entry.afterSha256

    if (expectedAfter) {
      const quarantine = quarantineFileName(entry)
      await renameBetween(parent.handle, path.basename(entry.file), transaction.handle, quarantine)
      await syncDirectory(parent.handle)
      await syncDirectory(transaction.handle)
      await resolveQuarantine(transaction, parent.handle, entry)
      current = await inspectTargetAt(parent.handle, path.basename(entry.file), entry.file)
    }

    if (!entry.beforeExists) {
      if (current.exists && sameIdentity(current.identity, entry.afterIdentity)) {
        throw new Error('Refusing to delete an externally modified created file')
      }
      if (current.exists && entry.state !== 'committed') return
      if (current.exists) throw new Error('Refusing to delete an externally replaced created file')
      return
    }
    if (sameIdentity(current.identity, entry.beforeIdentity) || sameIdentity(current.identity, entry.backupIdentity)) return
    if (current.exists && sameIdentity(current.identity, entry.afterIdentity)) {
      throw new Error('Refusing to overwrite an externally modified committed file during rollback')
    }
    if (current.exists && entry.state !== 'committed') return
    if (current.exists) throw new Error('Refusing to overwrite an externally changed file during rollback')
    await restoreBackup(transaction, parent.handle, entry)
  } finally {
    await parent.close()
  }
}

const cleanupTransaction = async (state, transaction, journal) => {
  if (transaction) {
    for (const entry of journal.entries) {
      for (const name of [newFileName(entry), backupFileName(entry), quarantineFileName(entry)]) {
        await unlinkAt(transaction.handle, name).catch((error) => {
          if (error?.code !== 'ENOENT') throw error
        })
      }
    }
    await syncDirectory(transaction.handle)
  }
  await removeTransactionDirectory(state, journal.transactionId)
  await deleteJournal(state)
}

const cleanupPreparingTransaction = async (state, transaction, journal) => {
  if (!transaction) {
    await deleteJournal(state)
    return
  }
  for (const entry of journal.entries) {
    for (const name of [newFileName(entry), backupFileName(entry)]) {
      await unlinkAt(transaction.handle, name).catch((error) => {
        if (error?.code !== 'ENOENT') throw error
      })
    }
  }
  await syncDirectory(transaction.handle)
  await removeTransactionDirectory(state, journal.transactionId)
  await deleteJournal(state)
}

const rollbackJournal = async (root, state, journal, transaction) => {
  const failures = []
  for (const entry of [...journal.entries].reverse()) {
    try {
      await rollbackEntry(root, transaction, entry)
      entry.state = 'rolled_back'
    } catch (error) {
      failures.push({ file: entry.file, message: error instanceof Error ? error.message : String(error) })
    }
  }
  try {
    await writeJournal(state, journal)
  } catch (error) {
    failures.push({ file: '', message: `Cannot persist rollback journal: ${error instanceof Error ? error.message : String(error)}` })
  }
  if (failures.length) return failures
  try {
    await cleanupTransaction(state, transaction, journal)
  } catch (error) {
    return [{ file: '', message: `Cannot clean rollback transaction: ${error instanceof Error ? error.message : String(error)}` }]
  }
  return []
}

const ownerIsActive = async (owner, rootIdentity) => {
  const owners = activeRootOwners.get(rootIdentityKey(rootIdentity))
  if (owners?.has(owner.token)) return true
  if (owner.pid === process.pid) return Boolean(owners?.size)
  try {
    return (await processStartTime(owner.pid)) === owner.startTime
  } catch {
    return true
  }
}

const recoverJournal = async (root, state) => {
  const journal = await readJournal(state)
  if (!journal) return null
  if (!sameIdentity(journal.rootIdentity, root.identity)) {
    throw rollbackFailed('Write-back journal belongs to a different product root')
  }
  if (await ownerIsActive(journal.owner, root.identity)) {
    throw new WriteBackError('WRITE_FAILED', 'Another write-back invocation is still active')
  }
  if (journal.status === 'preparing') {
    const transaction = await openTransactionDirectory(state, journal.transactionId).catch((error) => {
      if (missing(error)) return null
      throw error
    })
    try {
      await cleanupPreparingTransaction(state, transaction, journal)
    } finally {
      await transaction?.close()
    }
    return journal
  }
  if (journal.status === 'complete') {
    const transaction = await openTransactionDirectory(state, journal.transactionId).catch((error) => {
      if (missing(error)) return null
      throw error
    })
    try {
      if (transaction) await cleanupTransaction(state, transaction, journal)
      else await deleteJournal(state)
    } finally {
      await transaction?.close()
    }
    return journal
  }

  journal.status = 'rollback'
  await writeJournal(state, journal)
  let transaction
  try {
    transaction = await openTransactionDirectory(state, journal.transactionId)
  } catch (error) {
    if (!missing(error)) throw error
  }
  try {
    if (!transaction && journal.entries.every((entry) => entry.state === 'rolled_back')) {
      await deleteJournal(state)
      return journal
    }
    if (!transaction) throw rollbackFailed('Write-back transaction directory is missing')
    const failures = await rollbackJournal(root, state, journal, transaction)
    if (failures.length) {
      throw rollbackFailed('Write-back failed and recovery could not restore every file', failures)
    }
    return journal
  } finally {
    await transaction?.close()
  }
}

const createJournal = async (root, bundle, targets, owner) => ({
  schemaVersion: 1,
  transactionId: randomBytes(16).toString('hex'),
  owner,
  rootIdentity: root.identity,
  productVersion: bundle.productVersion,
  sourceRevision: bundle.sourceRevision,
  bundleSha256: sha256(serialize(bundle)),
  status: 'preparing',
  entries: targets
    .filter((target) => target.beforeSha256 !== target.entry.sha256)
    .map((target, index) => ({
      file: target.entry.file,
      index,
      device: target.device,
      beforeSha256: target.beforeSha256,
      afterSha256: target.entry.sha256,
      beforeExists: target.exists,
      mode: target.mode,
      beforeIdentity: target.identity,
      backupIdentity: null,
      afterIdentity: null,
      state: 'pending'
    }))
})

/** Validate a bundle against the anchored product root and atomically write canonical staged JSON. */
export const stageWriteBack = async (inputPath, requestedRoot, outPath) => {
  const value = await readJson(inputPath, 'write-back bundle')
  const root = await validateRoot(requestedRoot)
  try {
    const bundle = validateBundle(value, root.productVersion)
    await preflight(root, bundle)
    await atomicWrite(outPath, serialize(bundle))
    return bundle
  } finally {
    await root.handle.close()
  }
}

/** Recover a stale journal without applying a new bundle; external changes fail closed and remain untouched. */
export const recoverWriteBack = async (requestedRoot) => {
  const root = await validateRoot(requestedRoot)
  let state
  try {
    state = await openStateDirectory(root, false)
    if (!state) return { recovered: false, status: null }
    const journal = await recoverJournal(root, state)
    return { recovered: Boolean(journal), status: journal?.status ?? null }
  } finally {
    await state?.close()
    await root.handle.close()
  }
}

/** Apply a staged bundle with anchored I/O, durable rollback journaling and deterministic stale-owner recovery. */
export const applyWriteBack = async (inputPath, requestedRoot) => {
  const value = await readJson(inputPath, 'staged write-back bundle')
  const root = await validateRoot(requestedRoot)
  let state
  let transaction
  let journal
  let owner
  let activeOwnerKey
  try {
    state = await openStateDirectory(root, false)
    if (state) await recoverJournal(root, state)

    const bundle = validateBundle(value, root.productVersion)
    const targets = await preflight(root, bundle)
    await validateResultingAuthoringManifest(root, bundle)
    const changed = targets.filter((target) => target.beforeSha256 !== target.entry.sha256)
    if (changed.length === 0) return receiptFor(bundle, targets)

    if (!state) state = await openStateDirectory(root, true)
    const startTime = await processStartTime(process.pid)
    if (!startTime) throw new WriteBackError('WRITE_FAILED', 'Cannot identify the active write-back process')
    owner = { pid: process.pid, startTime, token: randomBytes(16).toString('hex') }
    activeOwnerKey = registerActiveOwner(root.identity, owner.token)
    journal = await createJournal(root, bundle, targets, owner)
    try {
      await writeJournal(state, journal, true)
    } catch (error) {
      if (error?.code === 'EEXIST') throw new WriteBackError('WRITE_FAILED', 'Another write-back invocation claimed the journal')
      throw error
    }
    transaction = await createTransactionDirectory(state, journal.transactionId)

    try {
      const texts = new Map(bundle.files.map((entry) => [entry.file, entry.text]))
      for (const entry of journal.entries) await prepareEntry(root, transaction, entry, texts.get(entry.file))
      await syncDirectory(transaction.handle)
      journal.status = 'applying'
      await writeJournal(state, journal)

      // The durable applying journal and prepared identities make intermediate commits recoverable without quadratic journal rewrites.
      for (const entry of journal.entries) {
        await commitEntry(root, transaction, entry)
        entry.state = 'committed'
      }
    } catch (error) {
      if (journal.status === 'preparing') {
        try {
          await cleanupPreparingTransaction(state, transaction, journal)
        } catch (cleanupError) {
          throw rollbackFailed('Write-back preparation failed and temporary files could not be cleaned', [
            { file: '', message: cleanupError instanceof Error ? cleanupError.message : String(cleanupError) }
          ])
        }
      } else {
        journal.status = 'rollback'
        await writeJournal(state, journal).catch(() => undefined)
        const failures = await rollbackJournal(root, state, journal, transaction)
        if (failures.length) {
          throw rollbackFailed('Write-back failed and rollback was incomplete', failures)
        }
      }
      if (error instanceof WriteBackError) throw error
      throw new WriteBackError(
        'WRITE_FAILED',
        `Repository write failed and was rolled back: ${error instanceof Error ? error.message : String(error)}`
      )
    }

    journal.status = 'complete'
    await writeJournal(state, journal)
    await cleanupTransaction(state, transaction, journal).catch(() => undefined)
    return receiptFor(bundle, targets)
  } finally {
    if (activeOwnerKey) unregisterActiveOwner(activeOwnerKey, owner.token)
    await transaction?.close()
    await state?.close()
    await root.handle.close()
  }
}

export const serializeReceipt = serialize
