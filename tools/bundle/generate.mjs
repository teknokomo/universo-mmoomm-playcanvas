#!/usr/bin/env node
import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  buildMmoommGeneratorPlan,
  mmoommProjectManifestSchema,
  validateMmoommGeneratorPlan
} from '@teknokomo/mmoomm-playcanvas/authoring/generator'
import {
  canonicalizeMmoommAuthoringBundle,
  canonicalizeMmoommJson,
  validateMmoommAuthoringBundle
} from '@teknokomo/mmoomm-playcanvas/authoring'
import {
  MMOOMM_GENERATOR_DEFINITION,
  MMOOMM_PLATFORM_COMPATIBILITY,
  MMOOMM_RUNTIME_MODULES
} from '../../packages/authoring/src/generator/data.ts'
import { normalizeMmoommScenePayload } from '../../packages/authoring/src/generator/normalize-scene.ts'

const usage = `Usage: mmoomm-generator [--plan-only | --bundle-only] [--out <file>] [--root <dir>]

Default (and --plan-only): write a self-contained MmoommGeneratorPlan JSON to stdout.
--bundle-only: write the MmoommAuthoringBundle JSON to stdout.
--out <file>: atomically write the selected JSON instead of stdout.
--root <dir>: product package/checkout root (defaults to the installed package root).
`

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const maxSourceBytes = 5 * 1024 * 1024

const resolvePlatformCompatibility = (environment = process.env) => {
  const platformRevision = environment.MMOOMM_HOST_PLATFORM_REVISION?.trim()
  const editorBuildLockHash = environment.MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH?.trim()
  if (Boolean(platformRevision) !== Boolean(editorBuildLockHash)) {
    throw new Error('MMOOMM host compatibility requires both platform revision and Editor build-lock hash')
  }
  if (platformRevision && !/^[a-f0-9]{40}$/u.test(platformRevision)) {
    throw new Error('MMOOMM_HOST_PLATFORM_REVISION must be a 40-character lowercase Git SHA-1')
  }
  if (editorBuildLockHash && !/^sha256:[a-f0-9]{64}$/u.test(editorBuildLockHash)) {
    throw new Error('MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH must be a sha256 digest')
  }
  return {
    ...MMOOMM_PLATFORM_COMPATIBILITY,
    ...(platformRevision ? { platformRevision } : {}),
    ...(editorBuildLockHash ? { editorBuildLockHash } : {})
  }
}

const parseArgs = (argv) => {
  const options = { root: defaultRoot, out: null, planOnly: false, bundleOnly: false, help: false }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--plan-only') options.planOnly = true
    else if (argument === '--bundle-only') options.bundleOnly = true
    else if (argument === '--help' || argument === '-h') options.help = true
    else if (argument === '--out' || argument === '--root') {
      const value = argv[index + 1]
      if (!value || value.startsWith('--')) throw new Error(`${argument} requires a value`)
      options[argument === '--out' ? 'out' : 'root'] = value
      index += 1
    } else throw new Error(`Unknown argument: ${argument}`)
  }
  if (options.planOnly && options.bundleOnly) throw new Error('--plan-only and --bundle-only are mutually exclusive')
  return options
}

const compareCodeUnits = (left, right) => (left < right ? -1 : left > right ? 1 : 0)

const assertContained = (root, candidate, label) => {
  const relative = path.relative(root, candidate)
  if (!relative || relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative)) {
    throw new Error(`${label} escapes the product root`)
  }
}

const scanAuthoringFiles = async (root) => {
  const authoringRoot = path.join(root, 'packages', 'authoring')
  const authoringRealRoot = await realpath(authoringRoot)
  const scanRoots = ['src', 'modules', 'projects'].map((directory) => path.join(authoringRoot, directory))
  const files = []

  const walk = async (directory) => {
    const realDirectory = await realpath(directory)
    assertContained(authoringRealRoot, realDirectory, 'Authoring directory')
    const entries = await readdir(directory, { withFileTypes: true })
    entries.sort((left, right) => compareCodeUnits(left.name, right.name))
    for (const entry of entries) {
      const absolutePath = path.join(directory, entry.name)
      if (entry.isSymbolicLink()) throw new Error(`Authoring symlinks are not allowed: ${path.relative(root, absolutePath)}`)
      if (entry.isDirectory()) {
        await walk(absolutePath)
        continue
      }
      if (!entry.isFile()) throw new Error(`Authoring source must be a regular file: ${path.relative(root, absolutePath)}`)
      const realFile = await realpath(absolutePath)
      assertContained(authoringRealRoot, realFile, 'Authoring file')
      const stats = await lstat(absolutePath)
      if (!stats.isFile() || stats.size > maxSourceBytes)
        throw new Error(`Authoring source is too large: ${path.relative(root, absolutePath)}`)
      const bytes = await readFile(absolutePath)
      let text
      try {
        text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
      } catch {
        throw new Error(`Authoring source must be UTF-8 text: ${path.relative(root, absolutePath)}`)
      }
      const file = path.relative(root, absolutePath).split(path.sep).join('/')
      files.push({ file, sha256: createHash('sha256').update(bytes).digest('hex'), text })
    }
  }

  for (const scanRoot of scanRoots) {
    const stats = await lstat(scanRoot)
    if (!stats.isDirectory() || stats.isSymbolicLink()) throw new Error(`Missing authoring source directory: ${scanRoot}`)
    await walk(scanRoot)
  }
  files.sort((left, right) => compareCodeUnits(left.file, right.file))
  if (files.length === 0) throw new Error('No authoring sources were found')
  return files
}

const sourceMap = (sources) => new Map(sources.map((source) => [source.file, source]))

const requireSource = (sources, file, label) => {
  const source = sources.get(file)
  if (!source) throw new Error(`${label} is missing: ${file}`)
  return source
}

const projectFile = (manifestFile, file) => path.posix.join(path.posix.dirname(manifestFile), file)

export const buildBundle = async (productVersion, files, platformCompatibility = MMOOMM_PLATFORM_COMPATIBILITY) => {
  const sources = sourceMap(files)
  const projects = MMOOMM_GENERATOR_DEFINITION.projects.map((definition) => {
    const manifestSource = requireSource(sources, definition.manifestFile, 'Project manifest')
    let manifest
    try {
      manifest = mmoommProjectManifestSchema.parse(JSON.parse(manifestSource.text))
    } catch (error) {
      throw new Error(`Invalid project manifest ${definition.manifestFile}: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (manifest.projectCodename !== definition.codename || JSON.stringify(manifest.name) !== JSON.stringify(definition.name)) {
      throw new Error(`Project manifest identity does not match product data: ${definition.manifestFile}`)
    }
    if (manifest.scenes.length === 0) throw new Error(`Project manifest has no scenes: ${definition.manifestFile}`)
    if (!manifest.scenes.some((scene) => scene.codename === definition.defaultSceneCodename)) {
      throw new Error(`Project manifest has no default scene: ${definition.manifestFile}`)
    }
    const unique = (values, label) => {
      if (new Set(values).size !== values.length) throw new Error(`${label} must be unique in ${definition.manifestFile}`)
    }
    unique(
      manifest.scenes.map((scene) => scene.codename),
      'Scene codenames'
    )
    unique(
      manifest.scripts.map((script) => script.assetId),
      'Script asset ids'
    )
    unique(
      manifest.scripts.map((script) => script.scriptName),
      'Script names'
    )
    unique(
      manifest.libraries.map((library) => library.sourcefileId),
      'Library sourcefile ids'
    )

    const scenes = manifest.scenes.map((scene) => {
      const file = projectFile(definition.manifestFile, scene.file)
      const source = requireSource(sources, file, 'Scene source')
      if (source.sha256 !== scene.sha256) throw new Error(`Scene hash mismatch: ${file}`)
      let payload
      try {
        payload = JSON.parse(source.text)
      } catch (error) {
        throw new Error(`Invalid scene JSON ${file}: ${error instanceof Error ? error.message : String(error)}`)
      }
      if (JSON.stringify(normalizeMmoommScenePayload(payload)) !== JSON.stringify(payload)) {
        throw new Error(`Scene is not explicitly normalized: ${file}`)
      }
      return { codename: scene.codename, file, sha256: source.sha256 }
    })
    const scripts = manifest.scripts.map((script) => {
      const file = projectFile(definition.manifestFile, script.file)
      const source = requireSource(sources, file, 'Script source')
      if (source.sha256 !== script.sha256) throw new Error(`Script hash mismatch: ${file}`)
      return { assetId: script.assetId, file, scriptName: script.scriptName, sha256: source.sha256 }
    })
    const sourcefiles = manifest.libraries.map((library) => {
      const file = projectFile(definition.manifestFile, library.file)
      const source = requireSource(sources, file, 'Library source')
      if (source.sha256 !== library.sha256) throw new Error(`Library hash mismatch: ${file}`)
      return { sourcefileId: library.sourcefileId, file, sha256: source.sha256 }
    })
    return {
      codename: definition.codename,
      name: definition.name,
      manifestFile: definition.manifestFile,
      scenes,
      scripts,
      sourcefiles,
      assets: []
    }
  })

  const modules = MMOOMM_RUNTIME_MODULES.filter((definition) => definition.file.startsWith('packages/authoring/modules/')).map(
    (definition) => {
      const source = requireSource(sources, definition.file, 'Runtime module source')
      return { codename: definition.codename, file: definition.file, sha256: source.sha256 }
    }
  )
  const inventoryDigest = createHash('sha256')
  inventoryDigest.update('mmoomm-authoring-inventory-v1\0')
  for (const file of files) inventoryDigest.update(`${file.file}\0${file.sha256}\n`)
  const sourceRevision = inventoryDigest.digest('hex')
  return validateMmoommAuthoringBundle({
    schemaVersion: 1,
    product: 'universo-mmoomm',
    productVersion,
    platformCompatibility,
    projects,
    files: files.map(({ file, sha256 }) => ({ file, sha256 })),
    modules,
    provenance: {
      generator: 'mmoomm-generator',
      sourceRevision,
      normalization: [
        'fixture-entity-ids-to-name-slugs',
        'strip-createdAt-updatedAt',
        'preserve-array-order',
        'preserve-native-script-bindings',
        'preserve-visual-lab-geometry'
      ]
    }
  })
}

const writeOutput = async (out, serialized) => {
  const destination = path.resolve(out)
  const directory = path.dirname(destination)
  await mkdir(directory, { recursive: true })
  const temporary = path.join(directory, `.${path.basename(destination)}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`)
  try {
    await writeFile(temporary, serialized, { encoding: 'utf8', flag: 'wx' })
    await rename(temporary, destination)
  } catch (error) {
    await rm(temporary, { force: true })
    throw error
  }
}

const run = async () => {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    process.stdout.write(usage)
    return
  }
  const root = path.resolve(options.root)
  const rootStats = await lstat(root)
  if (!rootStats.isDirectory() || rootStats.isSymbolicLink()) throw new Error(`Invalid product root: ${root}`)
  let packageJson
  try {
    packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  } catch (error) {
    throw new Error(`Invalid package manifest: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (packageJson.name !== '@teknokomo/mmoomm-playcanvas' || typeof packageJson.version !== 'string' || !packageJson.version) {
    throw new Error('Product root package name or version is invalid')
  }
  const platformCompatibility = resolvePlatformCompatibility()
  const files = await scanAuthoringFiles(root)
  const bundle = await buildBundle(packageJson.version, files, platformCompatibility)
  const plan = buildMmoommGeneratorPlan({
    sourceBundle: bundle,
    sourceRevision: bundle.provenance.sourceRevision,
    sources: files,
    definition: MMOOMM_GENERATOR_DEFINITION
  })
  const authorScene = plan.steps.find((step) => step.type === 'authorScene')
  for (const scene of authorScene?.params.scenes ?? []) {
    scene.payloadSha256 = createHash('sha256').update(canonicalizeMmoommJson(scene.payload), 'utf8').digest('hex')
  }
  const output = options.bundleOnly ? validateMmoommAuthoringBundle(bundle) : validateMmoommGeneratorPlan(plan)
  const serialized = `${canonicalizeMmoommAuthoringBundle(output)}\n`
  if (options.out) await writeOutput(options.out, serialized)
  else process.stdout.write(serialized)
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    await run()
  } catch (error) {
    console.error(`mmoomm-generator: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
