import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import process from 'node:process'
import { spawnSync } from 'node:child_process'
import { isBuiltin } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import stableStringify from 'json-stable-stringify'
import { PLAYCANVAS_HOST_CONTRACT_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from '../../packages/contracts/dist/esm/colyseus/protocol.js'
import { MMOOMM_GENERATOR_DEFINITION, MMOOMM_RUNTIME_MODULES } from './generator-data-packed.mjs'
import { normalizeMmoommSuiteArchiveScenePayload } from '../../packages/authoring/src/generator/suiteArchiveSnapshot.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const entryPoint = 'tools/bundle/node-adapter-entry.mjs'
const browserIntegrityPath = path.join(repoRoot, 'packages/runtime/dist/browser/artifact-integrity.json')
const browserIntegrity = JSON.parse(await readFile(browserIntegrityPath, 'utf8'))
if (typeof browserIntegrity.artifactHash !== 'string' || !/^[a-f0-9]{64}$/u.test(browserIntegrity.artifactHash)) {
  throw new Error('Browser adapter artifact integrity is invalid')
}

const browserUiArtifactPath = 'packages/mmoomm-browser-ui/dist/browser-ui.mjs'
const browserUiBytes = await readFile(path.join(repoRoot, browserUiArtifactPath))
const browserUiSha256 = createHash('sha256').update(browserUiBytes).digest('hex')
const browserUiIntegrityPath = path.join(repoRoot, 'packages/mmoomm-browser-ui/dist/browser-ui.integrity.json')
const browserUiIntegrity = JSON.parse(await readFile(browserUiIntegrityPath, 'utf8'))
const expectedBrowserUiDescriptor = {
  artifactType: 'mmoomm-browser-ui',
  browserUiAbiVersion: 1,
  productId: MMOOMM_RUNTIME_ADAPTER_MANIFEST.productId,
  productVersion: MMOOMM_RUNTIME_ADAPTER_MANIFEST.productVersion,
  hostContractVersion: PLAYCANVAS_HOST_CONTRACT_VERSION,
  moduleFormat: 'esm'
}

assert.equal(
  browserUiIntegrity.artifact,
  path.posix.basename(browserUiArtifactPath),
  'Browser UI integrity metadata must name the emitted artifact'
)
assert.equal(browserUiIntegrity.algorithm, 'sha256', 'Browser UI integrity metadata must use SHA-256')
assert.match(browserUiIntegrity.sha256, /^[a-f0-9]{64}$/u, 'Browser UI integrity metadata must contain a lowercase SHA-256 digest')
assert.equal(browserUiIntegrity.sha256, browserUiSha256, 'Browser UI integrity metadata must match the generated artifact bytes')
assert.deepEqual(browserUiIntegrity.descriptor, expectedBrowserUiDescriptor, 'Browser UI descriptor must match product and host identity')

const browserUiDescriptor = { ...expectedBrowserUiDescriptor, artifactHash: browserUiSha256 }

const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-authoring-inventory-'))
const bundlePath = path.join(temporaryDirectory, 'authoring-bundle.json')
let authoringBundle
try {
  const generator = spawnSync(process.execPath, ['tools/bundle/generator-cli.mjs', '--bundle-only', '--out', bundlePath], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024
  })
  if (generator.error) throw generator.error
  if (generator.status !== 0) {
    throw new Error(`Cannot build trusted MMOOMM authoring inventory: ${(generator.stderr || generator.stdout || '').trim()}`)
  }
  authoringBundle = JSON.parse(await readFile(bundlePath, 'utf8'))
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true })
}

const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const sourceHashes = new Map(authoringBundle.files.map(({ file, sha256: sourceHash }) => [file, sourceHash]))
const operationBehavior = MMOOMM_GENERATOR_DEFINITION.economy?.operationBehavior
const operationModuleCodename = operationBehavior?.moduleCodename
const operationObjectCodename = operationBehavior?.objectCodename
if (typeof operationModuleCodename !== 'string' || typeof operationObjectCodename !== 'string') {
  throw new Error('Trusted MMOOMM operation-module attachment metadata is invalid')
}
const trustedMethodsByCodename = new Map([
  ['flight-math', []],
  ['fixed-tick-flight-runtime', [{ name: 'createRealtimeRoomOptions', target: 'server', eventName: null }]],
  [operationModuleCodename, [{ name: 'buildEconomyMovements', target: 'server', eventName: 'beforePost' }]]
])
if (trustedMethodsByCodename.size !== MMOOMM_RUNTIME_MODULES.length) {
  throw new Error('Trusted MMOOMM module method inventory does not match the runtime module inventory')
}
const trustedModules = MMOOMM_RUNTIME_MODULES.map(({ codename, role, scope, capabilities, file }) => {
  const sourceHash = sourceHashes.get(file)
  if (!sourceHash) throw new Error(`Trusted MMOOMM module source is missing from the generated inventory: ${codename}`)
  const methods = trustedMethodsByCodename.get(codename)
  if (!methods) throw new Error(`Trusted MMOOMM module method inventory is missing: ${codename}`)
  const attachedToObjectCodename = codename === operationModuleCodename ? operationObjectCodename : null
  return {
    codename,
    sha256: sourceHash,
    moduleRole: role,
    attachedToKind: attachedToObjectCodename ? 'object' : scope,
    attachedToObjectCodename,
    sourceKind: 'embedded',
    sdkApiVersion: '0.1.0',
    capabilities: [...capabilities],
    methods
  }
})
const readTrustedSource = async (file) => {
  const absolutePath = path.resolve(repoRoot, file)
  const relativePath = path.relative(repoRoot, absolutePath)
  if (!relativePath || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
    throw new Error(`Trusted MMOOMM source path escapes the product root: ${file}`)
  }
  const bytes = await readFile(absolutePath)
  if (sha256(bytes) !== sourceHashes.get(file)) throw new Error(`Trusted MMOOMM source changed during adapter build: ${file}`)
  return bytes.toString('utf8')
}
const trustedAuthoringInventory = {
  modules: trustedModules,
  projects: await Promise.all(
    authoringBundle.projects.map(async (project) => {
      const manifest = JSON.parse(await readTrustedSource(project.manifestFile))
      const scenes = await Promise.all(
        project.scenes.map(async (scene) => {
          const payload = JSON.parse(await readTrustedSource(scene.file))
          const bindings = []
          for (const entity of payload.entities) {
            const scriptComponent = entity.components?.script
            if (!scriptComponent) continue
            for (const [sortOrder, scriptName] of scriptComponent.order.entries()) {
              const script = scriptComponent.scripts[scriptName]
              bindings.push({
                sceneEntityStableId: entity.id,
                scriptName,
                attributeValues: script.attributes,
                sortOrder,
                enabled: script.enabled
              })
            }
          }
          const basePayload = {
            ...payload,
            entities: payload.entities.map((entity) => {
              const components = { ...entity.components }
              delete components.script
              return { ...entity, components }
            })
          }
          const childrenByEntityId = Object.fromEntries(
            payload.entities.map((entity) => [entity.id, Array.isArray(entity.children) ? [...entity.children] : []])
          )
          return {
            codename: scene.codename,
            file: scene.file,
            sha256: scene.sha256,
            entityIds: payload.entities.map((entity) => entity.id),
            childrenByEntityId,
            payloadSha256: sha256(stableStringify(normalizeMmoommSuiteArchiveScenePayload(basePayload, { childrenByEntityId }))),
            authoringPayloadSha256: sha256(stableStringify(normalizeMmoommSuiteArchiveScenePayload(payload, { childrenByEntityId }))),
            bindings
          }
        })
      )
      return {
        codename: project.codename,
        settings: manifest.settings ?? {},
        scenes,
        scripts: project.scripts.map(({ assetId, file, scriptName, sha256: sourceHash }) => ({
          assetId,
          file,
          scriptName,
          sha256: sourceHash
        })),
        sourcefiles: project.sourcefiles.map(({ sourcefileId, file, sha256: sourceHash }) => ({
          sourcefileId,
          file,
          sha256: sourceHash
        }))
      }
    })
  )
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
    define: {
      'process.env.MMOOMM_BROWSER_ARTIFACT_HASH': JSON.stringify(browserIntegrity.artifactHash),
      'process.env.MMOOMM_BROWSER_UI_DESCRIPTOR': JSON.stringify(JSON.stringify(browserUiDescriptor)),
      'process.env.MMOOMM_AUTHORING_INVENTORY': JSON.stringify(JSON.stringify(trustedAuthoringInventory))
    },
    metafile: true
  })
  const output = result.metafile.outputs[outputPath]
  if (!output) throw new Error(`Node adapter build omitted ${outputPath}`)
  const nonBuiltinImports = output.imports.filter((item) => !isBuiltin(item.path))
  if (nonBuiltinImports.length) {
    throw new Error(`Node adapter ${outputPath} has external imports: ${nonBuiltinImports.map((item) => item.path).join(', ')}`)
  }
}

process.stdout.write(`Self-contained Node adapter CJS and ESM artifacts embed browser UI SHA-256 ${browserUiSha256}\n`)
