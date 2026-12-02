import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import ts from 'typescript'
import prettier from 'prettier'
import { fileURLToPath } from 'node:url'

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

const compilerOptions = {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2022,
  verbatimModuleSyntax: true
}

const formatGeneratedJavaScript = async (text, filepath) => {
  const config = (await prettier.resolveConfig(filepath)) ?? {}
  return prettier.format(text, { ...config, filepath })
}

for (const source of sources) {
  const text = await readFile(source.sourcePath, 'utf8')
  const result = ts.transpileModule(text, {
    fileName: source.sourcePath,
    compilerOptions,
    reportDiagnostics: true
  })
  const errors = (result.diagnostics ?? []).filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)
  if (errors.length) {
    throw new Error(
      ts.formatDiagnosticsWithColorAndContext(errors, {
        getCurrentDirectory: () => repoRoot,
        getCanonicalFileName: (fileName) => fileName,
        getNewLine: () => '\n'
      })
    )
  }
  await writeFile(source.outputPath, await formatGeneratedJavaScript(result.outputText, source.outputPath))
}

let generatorSource = await readFile(generatorSourcePath, 'utf8')
for (const source of sources) {
  if (!generatorSource.includes(source.specifier)) throw new Error(`Packed generator import was not found: ${source.specifier}`)
  generatorSource = generatorSource.replace(source.specifier, `./${path.basename(source.outputPath)}`)
}
const packedGeneratorPath = path.join(bundleDirectory, 'generate-packed.mjs')
await writeFile(packedGeneratorPath, await formatGeneratedJavaScript(generatorSource, packedGeneratorPath))
process.stdout.write('Packed generator JavaScript artifacts are current\n')
