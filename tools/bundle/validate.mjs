import { readFile } from 'node:fs/promises'
import process from 'node:process'
import {
  canonicalizeMmoommAuthoringBundle,
  diffMmoommAuthoringBundles,
  validateMmoommAuthoringBundle
} from '@teknokomo/mmoomm-playcanvas/authoring'

const usage = 'Usage: node tools/bundle/validate.mjs <bundle.json> [candidate.json]'

const run = async () => {
  const [bundlePath, candidatePath] = process.argv.slice(2)
  if (!bundlePath) {
    console.error(usage)
    process.exitCode = 1
    return
  }
  const bundle = validateMmoommAuthoringBundle(JSON.parse(await readFile(bundlePath, 'utf8')))
  if (!candidatePath) {
    process.stdout.write(`${canonicalizeMmoommAuthoringBundle(bundle)}\n`)
    return
  }
  const candidate = validateMmoommAuthoringBundle(JSON.parse(await readFile(candidatePath, 'utf8')))
  const differences = diffMmoommAuthoringBundles(bundle, candidate)
  if (differences.length > 0) {
    console.error(JSON.stringify(differences, null, 2))
    process.exitCode = 1
    return
  }
  console.log('Bundles are semantically equal')
}

await run()
