import { randomBytes } from 'node:crypto'
import process from 'node:process'
import { WriteBackError } from './errors.mjs'
import { sameIdentity } from './anchored-io.mjs'
import { deleteJournal, openTransactionDirectory, processStartTime, readJournal, writeJournal } from './journal.mjs'
import { cleanupPreparingTransaction, cleanupTransaction, rollbackJournal } from './transaction-rollback.mjs'
import { serialize, sha256 } from './json.mjs'

const missing = (error) => error && typeof error === 'object' && error.code === 'ENOENT'
const rollbackFailed = (message, failures = []) => new WriteBackError('ROLLBACK_FAILED', message, failures)

const activeRootOwners = new Map()
const rootIdentityKey = (identity) => `${identity.dev}:${identity.ino}`

export const registerActiveOwner = (identity, token) => {
  const key = rootIdentityKey(identity)
  const owners = activeRootOwners.get(key) ?? new Set()
  owners.add(token)
  activeRootOwners.set(key, owners)
  return key
}

export const unregisterActiveOwner = (key, token) => {
  const owners = activeRootOwners.get(key)
  if (!owners) return
  owners.delete(token)
  if (owners.size === 0) activeRootOwners.delete(key)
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

export const recoverJournal = async (root, state) => {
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

export const createJournal = async (root, bundle, targets, owner) => ({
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
