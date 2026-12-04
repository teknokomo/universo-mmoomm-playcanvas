import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { TextDecoder } from 'node:util'
import { randomBytes } from 'node:crypto'
import { generatorEntryUrl } from '../bundle/generator-runtime.mjs'
import { mmoommWriteBackReceiptSchema, validateMmoommWriteBackBundle } from '@teknokomo/mmoomm-playcanvas/authoring/write-back'
import { WriteBackError, baseConflict, invalidBundle, invalidInput } from './errors.mjs'
import { atomicWrite, parseJson, readJson, serialize, sha256 } from './json.mjs'
import {
  MAX_MANIFEST_BYTES,
  ensureAnchoredIo,
  fdPath,
  identityOf,
  openAbsoluteDirectory,
  openDirectory,
  openRegularAt,
  readBoundedHandle,
  syncDirectory
} from './anchored-io.mjs'
import { STATE_DIRECTORY, createTransactionDirectory, openStateDirectory, processStartTime, writeJournal } from './journal.mjs'
import { commitEntry, inspectTarget, prepareEntry } from './transaction-files.mjs'
import { cleanupPreparingTransaction, cleanupTransaction, rollbackJournal } from './transaction-rollback.mjs'
import { createJournal, recoverJournal, registerActiveOwner, unregisterActiveOwner } from './transaction-recovery.mjs'

const compare = (left, right) => (left < right ? -1 : left > right ? 1 : 0)
const { buildBundle } = await import(generatorEntryUrl.href)
const authoringSourceDirectories = ['src', 'modules', 'projects']
const authoringSourcePrefix = /^packages\/authoring\/(?:src|modules|projects)\//u
const maxAuthoringSourceBytes = 5 * 1024 * 1024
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

const preflight = async (root, bundle) => {
  const targets = []
  const conflicts = []
  for (const entry of bundle.files) {
    if (!authoringSourcePrefix.test(entry.file)) {
      throw invalidTarget(`Repository target is outside the authoring source directories: ${entry.file}`)
    }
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
