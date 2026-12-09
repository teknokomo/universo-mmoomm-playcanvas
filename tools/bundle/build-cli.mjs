import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { build } from 'esbuild'
import prettier from 'prettier'
import { fileURLToPath, URL } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
const bundleDirectory = path.dirname(fileURLToPath(import.meta.url))
const generatorSourcePath = path.join(bundleDirectory, 'generate.mjs')

const sources = [
  {
    sourcePath: path.join(repoRoot, 'packages/authoring/src/generator/data.ts'),
    outputPath: path.join(bundleDirectory, 'generator-data-packed.mjs'),
    specifier: '../../packages/authoring/src/generator/data.ts'
  },
  {
    sourcePath: path.join(repoRoot, 'packages/authoring/src/generator/normalize-scene.ts'),
    outputPath: path.join(bundleDirectory, 'normalize-scene-packed.mjs'),
    specifier: '../../packages/authoring/src/generator/normalize-scene.ts'
  }
]

const formatGeneratedJavaScript = async (text, filepath) => {
  const config = (await prettier.resolveConfig(filepath)) ?? {}
  return prettier.format(text, { ...config, filepath })
}

for (const source of sources) {
  const result = await build({
    entryPoints: [source.sourcePath],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    packages: 'external',
    sourcemap: false,
    legalComments: 'none',
    logLevel: 'silent'
  })
  const output = result.outputFiles?.[0]
  if (!output || result.outputFiles.length !== 1) {
    throw new Error(`Expected one bundled generator output for ${source.sourcePath}`)
  }
  await writeFile(source.outputPath, await formatGeneratedJavaScript(output.text, source.outputPath))
}

let generatorSource = await readFile(generatorSourcePath, 'utf8')
for (const source of sources) {
  if (!generatorSource.includes(source.specifier)) throw new Error(`Packed generator import was not found: ${source.specifier}`)
  generatorSource = generatorSource.replace(source.specifier, `./${path.basename(source.outputPath)}`)
}
const packedGeneratorPath = path.join(bundleDirectory, 'generate-packed.mjs')
await writeFile(packedGeneratorPath, await formatGeneratedJavaScript(generatorSource, packedGeneratorPath))
process.stdout.write('Packed generator JavaScript artifacts are current\n')
