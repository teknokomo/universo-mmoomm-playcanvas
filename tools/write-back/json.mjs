import fs from 'node:fs/promises'
import process from 'node:process'
import { TextDecoder } from 'node:util'
import { createHash, randomBytes } from 'node:crypto'
import path from 'node:path'
import { canonicalizeMmoommJson } from '@teknokomo/mmoomm-playcanvas/authoring'
import { WriteBackError, invalidInput } from './errors.mjs'
import { MAX_JSON_BYTES, readBoundedHandle } from './anchored-io.mjs'

const dangerousKeys = new Set(['__proto__', 'prototype', 'constructor'])

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

export const parseJson = (text, label) => {
  try {
    return JSON.parse(text, (_key, value) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const key of Object.keys(value)) {
          if (dangerousKeys.has(key)) throw new Error(`Dangerous JSON key is not allowed: ${key}`)
        }
      }
      return value
    })
  } catch (error) {
    throw invalidInput(`Invalid ${label}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const readJson = async (file, label, maximum = MAX_JSON_BYTES) => {
  let handle
  let text
  try {
    handle = await fs.open(file, fs.constants.O_RDONLY | fs.constants.O_CLOEXEC)
    const stats = await handle.stat({ bigint: true })
    if (!stats.isFile()) throw new Error('Input must be a regular file')
    if (stats.size > BigInt(maximum)) throw new Error(`Input exceeds the ${maximum}-byte limit`)
    const bytes = await readBoundedHandle(handle, maximum, label)
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch (error) {
    throw invalidInput(`Cannot read ${label}: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    if (handle) await handle.close().catch(() => undefined)
  }
  return parseJson(text, label)
}

export const serialize = (value) => `${canonicalizeMmoommJson(value)}\n`

export const atomicWrite = async (destination, text) => {
  const absolute = path.resolve(destination)
  const directory = path.dirname(absolute)
  await fs.mkdir(directory, { recursive: true })
  const temporary = path.join(directory, `.${path.basename(absolute)}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`)
  try {
    const handle = await fs.open(temporary, 'wx', 0o600)
    try {
      await handle.writeFile(text, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(temporary, absolute)
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => undefined)
    if (error instanceof WriteBackError) throw error
    throw new WriteBackError('OUTPUT_FAILED', `Cannot write output: ${error instanceof Error ? error.message : String(error)}`)
  }
}
