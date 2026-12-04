import { readFile } from 'node:fs/promises'
import { isBuiltin } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const entryPoint = 'tools/bundle/node-adapter-entry.mjs'
const browserIntegrityPath = path.join(repoRoot, 'packages/runtime/dist/browser/artifact-integrity.json')
const browserIntegrity = JSON.parse(await readFile(browserIntegrityPath, 'utf8'))
if (typeof browserIntegrity.artifactHash !== 'string' || !/^[a-f0-9]{64}$/u.test(browserIntegrity.artifactHash)) {
  throw new Error('Browser adapter artifact integrity is invalid')
}

for (const [format, outputPath] of [
  ['cjs', 'adapter.cjs'],
  ['esm', 'adapter.mjs']
]) {
  const absoluteOutputPath = path.join(repoRoot, outputPath)
  const result = await build({
    absWorkingDir: repoRoot,
    entryPoints: [entryPoint],
    bundle: true,
    platform: 'node',
    target: 'node22',
    format,
    minify: true,
    outfile: absoluteOutputPath,
    legalComments: 'eof',
    define: { 'process.env.MMOOMM_BROWSER_ARTIFACT_HASH': JSON.stringify(browserIntegrity.artifactHash) },
    metafile: true
  })
  const output = result.metafile.outputs[outputPath]
  if (!output) throw new Error(`Node adapter build omitted ${outputPath}`)
  const nonBuiltinImports = output.imports.filter((item) => !isBuiltin(item.path))
  if (nonBuiltinImports.length) {
    throw new Error(`Node adapter ${outputPath} has external imports: ${nonBuiltinImports.map((item) => item.path).join(', ')}`)
  }
}

process.stdout.write('Self-contained Node adapter CJS and ESM artifacts are current\n')
