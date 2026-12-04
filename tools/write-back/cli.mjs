#!/usr/bin/env node
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { WriteBackError, invalidInput } from './errors.mjs'
import { applyWriteBack, serializeReceipt, stageWriteBack } from './repository.mjs'

const usage = `Usage: mmoomm-bundle stage --input <write-back.json> --root <product-root> --out <staged.json>
       mmoomm-bundle apply --input <staged.json> --root <product-root>

stage: validate the complete bundle and current base hashes, then atomically write staged.json.
apply: revalidate all base hashes, journal durable changes, recover interrupted work, and print a JSON receipt.
`

const parseArgs = (argv) => {
  const [command, ...args] = argv
  if (command === '--help' || command === '-h') return { help: true }
  if (command !== 'stage' && command !== 'apply') throw invalidInput('Expected stage or apply command')
  const options = { command, input: null, root: null, out: null }
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]
    if (argument === '--help' || argument === '-h') return { help: true }
    if (!['--input', '--root', '--out'].includes(argument)) throw invalidInput(`Unknown argument: ${argument}`)
    const value = args[index + 1]
    if (!value || value.startsWith('--')) throw invalidInput(`${argument} requires a value`)
    const key = argument.slice(2)
    if (key === 'out' && command !== 'stage') throw invalidInput('--out is only valid for stage')
    options[key] = value
    index += 1
  }
  if (!options.input || !options.root) throw invalidInput('--input and --root are required')
  if (command === 'stage' && !options.out) throw invalidInput('stage requires --out')
  return options
}

export const run = async (argv = process.argv.slice(2)) => {
  const options = parseArgs(argv)
  if (options.help) {
    process.stdout.write(usage)
    return
  }
  const root = path.resolve(options.root)
  if (options.command === 'stage') {
    const bundle = await stageWriteBack(path.resolve(options.input), root, path.resolve(options.out))
    process.stdout.write(`${JSON.stringify({ code: 'STAGED', sourceRevision: bundle.sourceRevision, files: bundle.files.length })}\n`)
  } else {
    const receipt = await applyWriteBack(path.resolve(options.input), root)
    process.stdout.write(serializeReceipt(receipt))
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    await run()
  } catch (error) {
    const failure =
      error instanceof WriteBackError
        ? error
        : new WriteBackError('UNEXPECTED_ERROR', error instanceof Error ? error.message : String(error))
    process.stderr.write(`${JSON.stringify(failure.toJSON())}\n`)
    process.exitCode = 1
  }
}
