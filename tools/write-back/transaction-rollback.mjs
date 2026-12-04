import path from 'node:path'
import { MAX_TARGET_BYTES, linkBetween, renameBetween, sameIdentity, syncDirectory, unlinkAt } from './anchored-io.mjs'
import { deleteJournal, removeTransactionDirectory, writeJournal } from './journal.mjs'
import {
  backupFileName,
  hashFileAt,
  inspectIdentityAt,
  inspectTargetAt,
  newFileName,
  quarantineFileName,
  openTargetParent
} from './transaction-files.mjs'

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

export const cleanupTransaction = async (state, transaction, journal) => {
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

export const cleanupPreparingTransaction = async (state, transaction, journal) => {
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

export const rollbackJournal = async (root, state, journal, transaction) => {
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
