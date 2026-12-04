import fs from 'node:fs/promises'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import { TextDecoder } from 'node:util'
import { randomBytes } from 'node:crypto'
import { mmoommWriteBackPathSchema } from '@teknokomo/mmoomm-playcanvas/authoring/write-back'
import { WriteBackError } from './errors.mjs'
import {
  MAX_JSON_BYTES,
  fdPath,
  linkBetween,
  mkdirAt,
  openAt,
  openDirectory,
  openRegularAt,
  readBoundedHandle,
  renameBetween,
  syncDirectory,
  unlinkAt,
  writeAll,
  writeFlags
} from './anchored-io.mjs'
import { parseJson, serialize } from './json.mjs'

export const STATE_DIRECTORY = '.mmoomm-write-back'
export const JOURNAL_FILE = 'journal.json'
export const MAX_JOURNAL_BYTES = 32 * 1024 * 1024
const journalVersion = 1
const transactionPrefix = 'txn-'
const statuses = new Set(['preparing', 'applying', 'rollback', 'complete'])
const entryStates = new Set(['pending', 'prepared', 'committed', 'rolled_back'])
const sha256Pattern = /^[0-9a-f]{64}$/u
const tokenPattern = /^[0-9a-f]{32}$/u

const rollbackFailed = (message) => new WriteBackError('ROLLBACK_FAILED', message)

const exactKeys = (value, keys) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const actual = Object.keys(value)
  return actual.length === keys.length && keys.every((key) => Object.hasOwn(value, key))
}

const validIdentity = (value) =>
  exactKeys(value, ['dev', 'ino']) &&
  typeof value.dev === 'string' &&
  typeof value.ino === 'string' &&
  /^\d+$/u.test(value.dev) &&
  /^\d+$/u.test(value.ino)

const validMode = (value) => Number.isInteger(value) && value >= 0 && value <= 0o777

export const validateJournal = (value) => {
  const valid =
    exactKeys(value, [
      'schemaVersion',
      'transactionId',
      'owner',
      'rootIdentity',
      'productVersion',
      'sourceRevision',
      'bundleSha256',
      'status',
      'entries'
    ]) &&
    value.schemaVersion === journalVersion &&
    tokenPattern.test(value.transactionId) &&
    exactKeys(value.owner, ['pid', 'startTime', 'token']) &&
    Number.isInteger(value.owner.pid) &&
    value.owner.pid > 0 &&
    typeof value.owner.startTime === 'string' &&
    /^\d+$/u.test(value.owner.startTime) &&
    tokenPattern.test(value.owner.token) &&
    validIdentity(value.rootIdentity) &&
    typeof value.productVersion === 'string' &&
    value.productVersion.length > 0 &&
    value.productVersion.length <= 80 &&
    sha256Pattern.test(value.sourceRevision) &&
    sha256Pattern.test(value.bundleSha256) &&
    statuses.has(value.status) &&
    Array.isArray(value.entries) &&
    value.entries.length > 0 &&
    value.entries.length <= 10000
  if (!valid) throw rollbackFailed('Write-back journal is invalid')

  const files = new Set()
  for (const [index, entry] of value.entries.entries()) {
    const entryValid =
      exactKeys(entry, [
        'file',
        'index',
        'device',
        'beforeSha256',
        'afterSha256',
        'beforeExists',
        'mode',
        'beforeIdentity',
        'backupIdentity',
        'afterIdentity',
        'state'
      ]) &&
      mmoommWriteBackPathSchema.safeParse(entry.file).success &&
      entry.index === index &&
      typeof entry.device === 'string' &&
      /^\d+$/u.test(entry.device) &&
      sha256Pattern.test(entry.beforeSha256) &&
      sha256Pattern.test(entry.afterSha256) &&
      typeof entry.beforeExists === 'boolean' &&
      (entry.beforeExists
        ? validMode(entry.mode) && validIdentity(entry.beforeIdentity)
        : entry.mode === null && entry.beforeIdentity === null) &&
      (entry.backupIdentity === null || validIdentity(entry.backupIdentity)) &&
      (entry.afterIdentity === null || validIdentity(entry.afterIdentity)) &&
      entryStates.has(entry.state)
    if (!entryValid) throw rollbackFailed('Write-back journal entry is invalid')
    const key = entry.file.toLowerCase()
    if (files.has(key)) throw rollbackFailed('Write-back journal contains duplicate files')
    files.add(key)
    if (value.status !== 'preparing' && !validIdentity(entry.afterIdentity)) {
      throw rollbackFailed('Write-back journal is missing a committed file identity')
    }
    if (value.status !== 'preparing' && entry.beforeExists && !validIdentity(entry.backupIdentity)) {
      throw rollbackFailed('Write-back journal is missing a backup identity')
    }
  }
  if (value.status === 'complete' && value.entries.some((entry) => entry.state !== 'committed')) {
    throw rollbackFailed('Completed write-back journal contains an uncommitted entry')
  }
  return value
}

const openPrivateDirectory = async (root, segments, label) => {
  const opened = await openDirectory(root, segments)
  try {
    const stats = await opened.handle.stat({ bigint: true })
    if ((stats.mode & 0o077n) !== 0n) {
      throw new WriteBackError('WRITE_FAILED', `${label} must not grant group or other access`)
    }
    return opened
  } catch (error) {
    await opened.close()
    throw error
  }
}

export const openStateDirectory = async (root, create) => {
  try {
    return await openPrivateDirectory(root.handle, [STATE_DIRECTORY], 'Write-back state directory')
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
    if (!create) return null
    try {
      await mkdirAt(root.handle, STATE_DIRECTORY, 0o700)
      await syncDirectory(root.handle)
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
    }
    return openPrivateDirectory(root.handle, [STATE_DIRECTORY], 'Write-back state directory')
  }
}

export const transactionDirectoryName = (transactionId) => `${transactionPrefix}${transactionId}`

export const openTransactionDirectory = async (state, transactionId) =>
  openPrivateDirectory(state.handle, [transactionDirectoryName(transactionId)], 'Write-back transaction directory')

export const createTransactionDirectory = async (state, transactionId) => {
  const name = transactionDirectoryName(transactionId)
  await mkdirAt(state.handle, name, 0o700)
  await syncDirectory(state.handle)
  return openTransactionDirectory(state, transactionId)
}

export const readJournal = async (state) => {
  let opened
  try {
    opened = await openRegularAt(state.handle, JOURNAL_FILE, MAX_JOURNAL_BYTES, 'Write-back journal', rollbackFailed)
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    if (error instanceof WriteBackError) throw error
    throw rollbackFailed(`Cannot read write-back journal: ${error instanceof Error ? error.message : String(error)}`)
  }
  try {
    const bytes = await readBoundedHandle(opened.handle, MAX_JOURNAL_BYTES, 'Write-back journal', rollbackFailed)
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    return validateJournal(parseJson(text, 'write-back journal'))
  } catch (error) {
    if (error instanceof WriteBackError && error.code === 'ROLLBACK_FAILED') throw error
    throw rollbackFailed(`Invalid write-back journal: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    await opened.handle.close().catch(() => undefined)
  }
}

/** Atomically persist the journal; exclusive creation elects a single active apply owner. */
export const writeJournal = async (state, journal, exclusive = false) => {
  validateJournal(journal)
  const text = serialize(journal)
  if (Buffer.byteLength(text, 'utf8') > MAX_JOURNAL_BYTES) throw rollbackFailed('Write-back journal exceeds its size limit')
  const temporary = `.${JOURNAL_FILE}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`
  let handle
  try {
    handle = await openAt(state.handle, temporary, writeFlags, 0o600)
    await writeAll(handle, Buffer.from(text, 'utf8'))
    await handle.sync()
    await handle.close()
    handle = null
    if (exclusive) await linkBetween(state.handle, temporary, state.handle, JOURNAL_FILE)
    else await renameBetween(state.handle, temporary, state.handle, JOURNAL_FILE)
    await syncDirectory(state.handle)
  } finally {
    if (handle) await handle.close().catch(() => undefined)
    await unlinkAt(state.handle, temporary).catch((error) => {
      if (error?.code !== 'ENOENT') throw error
    })
  }
}

export const deleteJournal = async (state) => {
  await unlinkAt(state.handle, JOURNAL_FILE)
  await syncDirectory(state.handle)
}

export const removeTransactionDirectory = async (state, transactionId) => {
  await fs.rmdir(fdPath(state.handle, transactionDirectoryName(transactionId)))
  await syncDirectory(state.handle)
}

export const processStartTime = async (pid) => {
  let handle
  try {
    handle = await fs.open(`/proc/${pid}/stat`, fs.constants.O_RDONLY | fs.constants.O_CLOEXEC)
    const bytes = await readBoundedHandle(handle, MAX_JSON_BYTES, `Process ${pid} status`)
    const text = bytes.toString('utf8')
    const closingParenthesis = text.lastIndexOf(')')
    const fields =
      closingParenthesis >= 0
        ? text
            .slice(closingParenthesis + 2)
            .trim()
            .split(/\s+/u)
        : []
    return fields[19] ?? null
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  } finally {
    if (handle) await handle.close().catch(() => undefined)
  }
}
