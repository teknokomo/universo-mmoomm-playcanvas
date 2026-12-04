#!/usr/bin/env node
import { createHash, randomBytes } from 'node:crypto'
import { link, mkdir, open, realpath, unlink } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { validateMmoommGeneratorPlan } from '@teknokomo/mmoomm-playcanvas/authoring/generator'
import { validateMmoommAuthoringBundle } from '@teknokomo/mmoomm-playcanvas/authoring'
import { MMOOMM_ARCHIVE_LIMITS, createMmoommBundleArchive, readMmoommBundleJsonArchive } from './archive.mjs'

const usage = `Usage: mmoomm-bundle-archive pack --input <bundle.json> --out <bundle.zip>
       mmoomm-bundle-archive unpack --input <bundle.zip> --out <bundle.json>
       mmoomm-bundle-archive validate --input <bundle.zip>

The ZIP contains exactly one bounded bundle.json entry. Input JSON must be a
valid MmoommAuthoringBundle or MmoommGeneratorPlan. Outputs are atomic and never
overwrite an existing path.
`

const fail = (message) => {
  throw new Error(message)
}

const parseArgs = (argv) => {
  const [command, ...rest] = argv
  if (command === '--help' || command === '-h') return { help: true }
  if (!['pack', 'unpack', 'validate'].includes(command)) fail(usage)
  const options = { command, input: '', output: '' }
  for (let index = 0; index < rest.length; index += 1) {
    const flag = rest[index]
    if (flag !== '--input' && flag !== '--out') fail(`Unknown argument: ${flag}\n${usage}`)
    const value = rest[index + 1]
    if (!value || value.startsWith('--')) fail(`${flag} requires a path`)
    options[flag === '--input' ? 'input' : 'output'] = value
    index += 1
  }
  if (!options.input) fail(`--input is required\n${usage}`)
  if (command !== 'validate' && !options.output) fail(`--out is required\n${usage}`)
  if (command === 'validate' && options.output) fail(`validate does not accept --out\n${usage}`)
  return options
}

const readBoundedFile = async (filePath, maximumBytes) => {
  const handle = await open(filePath, 'r')
  try {
    const stat = await handle.stat()
    if (!stat.isFile()) fail(`Input must be a regular file: ${filePath}`)
    if (stat.size > maximumBytes) fail(`Input exceeds the ${maximumBytes}-byte transport limit`)
    const chunks = []
    let total = 0
    while (true) {
      const chunk = Buffer.alloc(Math.min(64 * 1024, maximumBytes + 1 - total))
      if (chunk.length === 0) fail(`Input exceeds the ${maximumBytes}-byte transport limit`)
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, null)
      if (bytesRead === 0) break
      chunks.push(chunk.subarray(0, bytesRead))
      total += bytesRead
      if (total > maximumBytes) fail(`Input exceeds the ${maximumBytes}-byte transport limit`)
    }
    return Buffer.concat(chunks, total)
  } finally {
    await handle.close()
  }
}

const writeNewFileAtomically = async (filePath, content) => {
  const destination = path.resolve(filePath)
  await mkdir(path.dirname(destination), { recursive: true })
  const temporary = path.join(path.dirname(destination), `.${path.basename(destination)}.${randomBytes(8).toString('hex')}.tmp`)
  try {
    const handle = await open(temporary, 'wx')
    try {
      await handle.writeFile(content)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await link(temporary, destination)
  } finally {
    await unlink(temporary).catch(() => undefined)
  }
}

const validateJson = (bytes) => {
  let value
  try {
    value = JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    fail(`Bundle JSON is invalid: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (Array.isArray(value?.steps)) return { kind: 'generator-plan', value: validateMmoommGeneratorPlan(value) }
  return { kind: 'authoring-bundle', value: validateMmoommAuthoringBundle(value) }
}

const main = async () => {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    process.stdout.write(usage)
    return
  }
  if (options.command === 'pack') {
    const bytes = await readBoundedFile(options.input, MMOOMM_ARCHIVE_LIMITS.maxEntryBytes)
    const validated = validateJson(bytes)
    const archive = createMmoommBundleArchive(bytes)
    await writeNewFileAtomically(options.output, archive)
    process.stdout.write(`${JSON.stringify({ kind: validated.kind, archiveBytes: archive.length })}\n`)
    return
  }
  const archive = await readBoundedFile(options.input, MMOOMM_ARCHIVE_LIMITS.maxArchiveBytes)
  const bytes = await readMmoommBundleJsonArchive(archive)
  const validated = validateJson(bytes)
  if (options.command === 'unpack') {
    await writeNewFileAtomically(options.output, bytes)
    process.stdout.write(`${JSON.stringify({ kind: validated.kind, jsonBytes: bytes.length })}\n`)
    return
  }
  process.stdout.write(
    `${JSON.stringify({
      kind: validated.kind,
      schemaVersion: validated.value.schemaVersion,
      product: validated.value.product,
      productVersion: validated.value.productVersion,
      archiveBytes: archive.length,
      jsonBytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex')
    })}\n`
  )
}

const invokedPath = process.argv[1] ? await realpath(process.argv[1]).catch(() => path.resolve(process.argv[1])) : null
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    await main()
  } catch (error) {
    console.error(`mmoomm-bundle-archive: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
