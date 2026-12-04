import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const packageDirectory = path.dirname(fileURLToPath(import.meta.url))
const distDirectory = path.resolve(packageDirectory, '../dist')

for (const format of ['cjs', 'esm']) {
  const entryPoint = path.join(distDirectory, format, 'playcanvas', 'mmoommRuntimeMetadata.js')
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: format === 'cjs' ? 'cjs' : 'esm',
    platform: 'node',
    target: 'node22',
    outfile: entryPoint,
    sourcemap: true,
    write: false
  })

  await Promise.all(result.outputFiles.map((output) => writeFile(output.path, output.contents)))
}

const cjsEntry = path.join(distDirectory, 'cjs', 'playcanvas', 'mmoommRuntimeMetadata.js')
const esmEntry = path.join(distDirectory, 'esm', 'playcanvas', 'mmoommRuntimeMetadata.js')
const externalZodImport = /(?:require\s*\(\s*['"]zod['"]\s*\)|from\s*['"]zod['"])/u
for (const entry of [cjsEntry, esmEntry]) {
  if (externalZodImport.test(await readFile(entry, 'utf8'))) {
    throw new Error(`Bundled runtime metadata still imports zod externally: ${entry}`)
  }
}

const cjsExports = createRequire(import.meta.url)(cjsEntry)
const esmExports = await import(pathToFileURL(esmEntry).href)
for (const exports of [cjsExports, esmExports]) {
  const normalized = exports.normalizeMmoommRuntimeMetadata({ scene: { controlledObjectId: 'ship' } })
  if (normalized?.scene?.controlledObjectId !== 'ship') {
    throw new Error('Bundled MMOOMM runtime metadata artifact failed its ESM/CJS smoke check')
  }
}
