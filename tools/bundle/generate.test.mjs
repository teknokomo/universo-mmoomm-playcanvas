import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { URL, fileURLToPath } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
const cliPath = path.join(repoRoot, 'tools', 'bundle', 'generator-cli.mjs')
const authoringRoot = path.join(repoRoot, 'packages', 'authoring')
const sha256 = (value) => createHash('sha256').update(value).digest('hex')

const runCli = (args = [], options = {}) =>
  spawnSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
    ...options
  })

const generate = (args = []) => {
  const result = runCli(args)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

const stepParams = (plan, type) => {
  const step = plan.steps.find((candidate) => candidate.type === type)
  assert.ok(step, `Missing step ${type}`)
  return step.params
}

const copyProduct = async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-generator-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await cp(path.join(repoRoot, 'package.json'), path.join(root, 'package.json'))
  await cp(path.join(repoRoot, 'packages'), path.join(root, 'packages'), { recursive: true })
  await cp(path.join(repoRoot, 'tools', 'bundle'), path.join(root, 'tools', 'bundle'), { recursive: true })
  await symlink(path.join(repoRoot, 'node_modules'), path.join(root, 'node_modules'), 'dir')
  return root
}

test('CLI output is repeat-stable and default equals --plan-only', () => {
  const first = generate()
  const second = generate(['--plan-only'])
  assert.equal(first, second)
  assert.ok(first.endsWith('\n'))
  const plan = JSON.parse(first)
  assert.equal(plan.schemaVersion, 1)
  assert.equal(plan.product, 'universo-mmoomm')
  assert.equal(plan.platformCompatibility.platformRevision, '62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2')
  assert.equal(plan.platformCompatibility.editor, 'v2.30.4')
  assert.equal(plan.platformCompatibility.editorBuildLockHash, 'sha256:fd1a6bb914290a43198473b94f1ec0f01e59bd6a5a116898320491023bfe1f0c')
  assert.deepEqual(plan.platformCompatibility, plan.sourceBundle.platformCompatibility)
  assert.equal(plan.sourceBundle.provenance.generator, 'mmoomm-generator')
  assert.match(plan.sourceBundle.provenance.sourceRevision, /^[a-f0-9]{64}$/u)
  assert.equal(plan.steps.length, 32)
  assert.equal(new Set(plan.steps.map((step) => step.id)).size, 32)
  assert.deepEqual(stepParams(plan, 'exportSnapshot').include, ['metahub', 'snapshot'])
  const authoredScenes = stepParams(plan, 'authorScene').scenes
  assert.equal(authoredScenes.length, 2)
  for (const scene of authoredScenes) {
    assert.match(scene.payloadSha256, /^[a-f0-9]{64}$/u)
    assert.notEqual(scene.payloadSha256, scene.source.sha256)
    const inventoryEntry = plan.sourceBundle.files.find((entry) => entry.file === scene.source.file)
    assert.equal(inventoryEntry?.sha256, scene.source.sha256)
  }
  assert.deepEqual(stepParams(plan, 'verifyRuntime').viewports, [
    { name: 'mobile', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1920, height: 1080 }
  ])
  const postingModule = stepParams(plan, 'createEconomyPostingModule')
  assert.equal(postingModule.role, 'module')
  assert.equal(postingModule.attachedToObjectCodename, 'Operation')
  assert.equal(postingModule.name.ru, 'Модуль проведения операций экономики MMOOMM')
  const domainObjects = stepParams(plan, 'createDomainObjects').objects
  const ship = domainObjects.find((object) => object.codename === 'FlightShip')
  const transfer = domainObjects.find((object) => object.codename === 'FlightGateTransfer')
  for (const codename of ['ControllerFencingToken', 'ControllerAcquiredAtMs', 'ControllerExpiresAtMs', 'ControllerRenewedAtMs']) {
    assert.equal(ship?.components.find((component) => component.codename === codename)?.precision, 15)
  }
  for (const codename of ['ReservedAtMs', 'CommittedAtMs', 'RecoveringAtMs', 'ArrivedAtMs', 'CancelledAtMs']) {
    assert.equal(transfer?.components.find((component) => component.codename === codename)?.precision, 15)
  }
  assert.equal(JSON.stringify(plan).includes('metahub_snapshot_bundle'), false)
})

test('CLI uses validated host compatibility overrides without changing product source', () => {
  const expectedCompatibility = {
    platformRevision: 'a'.repeat(40),
    editorBuildLockHash: `sha256:${'f'.repeat(64)}`
  }
  const result = runCli(['--plan-only'], {
    env: {
      ...process.env,
      MMOOMM_HOST_PLATFORM_REVISION: expectedCompatibility.platformRevision,
      MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH: expectedCompatibility.editorBuildLockHash
    }
  })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout).platformCompatibility, {
    platformRevision: expectedCompatibility.platformRevision,
    editor: 'v2.30.4',
    editorBuildLockHash: expectedCompatibility.editorBuildLockHash,
    runtimeEngine: '2.21.4',
    colyseusProtocol: 2
  })

  const invalid = runCli(['--plan-only'], {
    env: {
      ...process.env,
      MMOOMM_HOST_PLATFORM_REVISION: expectedCompatibility.platformRevision,
      MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH: 'not-a-hash'
    }
  })
  assert.notEqual(invalid.status, 0)
  assert.match(invalid.stderr, /MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH must be a sha256 digest/u)

  const incomplete = runCli(['--plan-only'], {
    env: { ...process.env, MMOOMM_HOST_PLATFORM_REVISION: expectedCompatibility.platformRevision }
  })
  assert.notEqual(incomplete.status, 0)
  assert.match(incomplete.stderr, /requires both platform revision and Editor build-lock hash/u)
})

test('bundle inventory hashes every raw authoring source and manifests match', async () => {
  const bundle = JSON.parse(generate(['--bundle-only']))
  assert.ok(bundle.files.length > 0)
  assert.deepEqual(
    bundle.files.map((entry) => entry.file),
    [...bundle.files.map((entry) => entry.file)].sort()
  )
  for (const entry of bundle.files) {
    const bytes = await readFile(path.join(repoRoot, entry.file))
    assert.equal(sha256(bytes), entry.sha256, entry.file)
  }
  assert.deepEqual(
    bundle.projects.map((project) => project.codename),
    ['mmoomm_authoring', 'mmoomm_visual_linkup_lab']
  )
  for (const project of bundle.projects) {
    const manifest = JSON.parse(await readFile(path.join(repoRoot, project.manifestFile), 'utf8'))
    assert.equal(manifest.projectCodename, project.codename)
    assert.equal(project.scenes.length, 1)
    assert.equal(project.scripts.length, project.codename === 'mmoomm_authoring' ? 3 : 0)
  }
  assert.deepEqual(
    bundle.modules.map((module) => module.codename),
    ['fixed-tick-flight-runtime', 'mmoomm-economy-posting-module']
  )
})

test('canonical native bindings are preserved but authorScene receives a script-free base scene', async () => {
  const plan = JSON.parse(generate())
  const scenePath = path.join(authoringRoot, 'projects', 'mmoomm-authoring', 'scenes', 'main-scene.json')
  const sceneText = await readFile(scenePath, 'utf8')
  const scene = JSON.parse(sceneText)
  assert.equal(sha256(sceneText), '802774b64e8608fcb39daf283e7cf15576281a4ba268a87024575c84563856e1')
  const ship = scene.entities.find((entity) => entity.name === 'MMOOMM Ship')
  const camera = scene.entities.find((entity) => entity.name === 'MMOOMM Follow Camera')
  assert.deepEqual(ship.components.script.order, ['flightControl', 'remoteShips'])
  assert.deepEqual(camera.components.script.order, ['followCamera'])
  assert.equal(ship.components.script.scripts.flightControl.enabled, true)
  assert.equal(ship.components.script.scripts.flightControl.attributes.controlledEntityId, 'mmoomm-ship')

  const authorScene = stepParams(plan, 'authorScene')
  assert.equal(authorScene.scenes.length, 2)
  for (const authored of authorScene.scenes) {
    for (const entity of authored.payload.entities) assert.equal(Object.hasOwn(entity.components, 'script'), false)
  }
  const bindings = stepParams(plan, 'bindSceneScripts').bindings
  assert.deepEqual(
    bindings.map((binding) => binding.scriptName),
    ['flightControl', 'remoteShips', 'followCamera']
  )
  assert.deepEqual(
    bindings.map((binding) => binding.sortOrder),
    [0, 1, 0]
  )
  assert.deepEqual(bindings[0].attributeValues, ship.components.script.scripts.flightControl.attributes)
  assert.equal(
    bindings.every((binding) => binding.enabled),
    true
  )
  assert.doesNotMatch(sceneText, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/iu)
  assert.doesNotMatch(sceneText, /"createdAt"|"updatedAt"/u)
})

test('Visual Linkup Lab remains script-free with canonical geometry and materials', async () => {
  const plan = JSON.parse(generate())
  const scenePath = path.join(authoringRoot, 'projects', 'visual-linkup-lab', 'scenes', 'main-scene.json')
  const sceneText = await readFile(scenePath, 'utf8')
  const scene = JSON.parse(sceneText)
  assert.equal(sha256(sceneText), '9d09b05dacb46e9332b0bab44f7ed88fc664ce156b7caa510923f0af36fd4bd1')
  assert.equal(scene.entities.length, 148)
  assert.equal(scene.assets.length, 144)
  assert.equal(scene.metadata.mmoomm.visualLab.variantCount, 16)
  assert.equal(
    scene.entities.every((entity) => !Object.hasOwn(entity.components, 'script')),
    true
  )
  const geometry = scene.entities.map((entity) => ({
    name: entity.name,
    position: entity.position,
    rotation: entity.rotation,
    scale: entity.scale,
    render: entity.components.render ?? null
  }))
  const projection = JSON.stringify({ entities: geometry, assets: scene.assets, visualLab: scene.metadata.mmoomm.visualLab })
  assert.equal(sha256(projection), 'c57de43d627a492055157cc0c96b5305c1f52b5783a2a67d8c57f2116f37d010')
  const visualScene = stepParams(plan, 'authorScene').scenes.find((entry) => entry.projectCodename === 'mmoomm_visual_linkup_lab')
  assert.equal(visualScene.payload.entities.length, 148)
  assert.equal(visualScene.payload.assets.length, 144)
  assert.equal(
    stepParams(plan, 'verifyRuntime').projects.find((entry) => entry.projectCodename === 'mmoomm_visual_linkup_lab').expectNoScripts,
    true
  )
})

test('script and runtime module sources are canonical, hashed and not duplicated in data.ts', async () => {
  const plan = JSON.parse(generate())
  const scripts = stepParams(plan, 'authorScripts').scripts
  const expected = {
    'flight-control.mjs': 'b96051977f7c1a421340ea1b3f0379b521bed8fcab28c1c8311debfd7b902668',
    'follow-camera.mjs': 'ac700ad45e91278a6ebde48a6ae3d491da864e6f840d971052bc656460a60efa',
    'remote-ships.mjs': 'aac4bab806cc2d6fb3491b0b399e2968f581ac8a9de0d3c3ffea90bebb03925e'
  }
  for (const script of scripts) {
    const filename = path.posix.basename(script.source.file)
    assert.equal(script.source.sha256, expected[filename])
    assert.equal(sha256(script.source.text), script.source.sha256)
  }
  const modules = stepParams(plan, 'createRuntimeModules').modules
  assert.deepEqual(
    modules.map((module) => module.codename),
    ['flight-math', 'fixed-tick-flight-runtime']
  )
  assert.equal(
    modules.find((module) => module.codename === 'flight-math').source.sha256,
    '470f7b0ca598b8923c694bc2abadc83b719234b1d7e94cb510d0eb91757ff8a9'
  )
  assert.equal(
    modules.find((module) => module.codename === 'fixed-tick-flight-runtime').source.sha256,
    '1deafe9047f0f28684f643e6cd834fb6630ba1b8d2e11329735f25d4dd136480'
  )
  assert.equal(modules.find((module) => module.codename === 'fixed-tick-flight-runtime').scope, 'metahub')
  assert.equal(modules.find((module) => module.codename === 'flight-math').scope, 'general')
  const posting = stepParams(plan, 'createEconomyPostingModule')
  assert.equal(posting.source.sha256, '1924773c15eb62264285ac36e2a0fecfe2673cdf14e7da5310c91ab17bc71469')
  assert.equal(sha256(posting.source.text), posting.source.sha256)
  assert.match(posting.source.text, /const CURRENCY_CODE = 'CR'/u)
  for (const module of modules) assert.equal(sha256(module.source.text), module.source.sha256)
  const data = await readFile(path.join(authoringRoot, 'src', 'generator', 'data.ts'), 'utf8')
  assert.equal(data.includes('createRealtimeRoomOptions'), false)
  assert.equal(data.includes('buildEconomyMovements'), false)
  assert.equal(data.includes('packages/authoring/modules/fixed-tick-flight-runtime.ts'), true)
})

test('CLI fails closed without partial output on missing files, traversal, symlinks, hash mismatch and invalid manifests', async (t) => {
  const mutations = [
    {
      name: 'missing file',
      mutate: async (root) => rm(path.join(root, 'packages/authoring/projects/mmoomm-authoring/scripts/flight-control.mjs')),
      pattern: /missing/iu
    },
    {
      name: 'path traversal',
      mutate: async (root) => {
        const file = path.join(root, 'packages/authoring/projects/mmoomm-authoring/manifest.json')
        const manifest = JSON.parse(await readFile(file, 'utf8'))
        manifest.scripts[0].file = '../../escape.mjs'
        await writeFile(file, JSON.stringify(manifest))
      },
      pattern: /safe|invalid/iu
    },
    {
      name: 'symlink escape',
      mutate: async (root) => symlink('/etc/passwd', path.join(root, 'packages/authoring/projects/mmoomm-authoring/scripts/escape.mjs')),
      pattern: /symlink/iu
    },
    {
      name: 'hash mismatch',
      mutate: async (root) => {
        const file = path.join(root, 'packages/authoring/projects/mmoomm-authoring/manifest.json')
        const manifest = JSON.parse(await readFile(file, 'utf8'))
        manifest.scripts[0].sha256 = '0'.repeat(64)
        await writeFile(file, JSON.stringify(manifest))
      },
      pattern: /hash mismatch/iu
    },
    {
      name: 'invalid manifest',
      mutate: async (root) => writeFile(path.join(root, 'packages/authoring/projects/visual-linkup-lab/manifest.json'), '{'),
      pattern: /invalid project manifest/iu
    }
  ]
  for (const mutation of mutations) {
    await t.test(mutation.name, async (t) => {
      const root = await copyProduct(t)
      await mutation.mutate(root)
      const out = path.join(root, 'output.json')
      await writeFile(out, 'sentinel')
      const result = runCli(['--root', root, '--out', out])
      assert.notEqual(result.status, 0)
      assert.match(result.stderr, mutation.pattern)
      assert.equal(await readFile(out, 'utf8'), 'sentinel')
      assert.deepEqual(
        await readdir(root),
        (await readdir(root)).filter((entry) => !entry.endsWith('.tmp'))
      )
    })
  }
})

test('--out writes atomically, rejects unknown/conflicting flags and keeps stdout empty on success', async (t) => {
  const root = await copyProduct(t)
  const out = path.join(root, 'nested', 'plan.json')
  const result = runCli(['--root', root, '--out', out])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, '')
  assert.equal(JSON.parse(await readFile(out, 'utf8')).product, 'universo-mmoomm')
  assert.notEqual(runCli(['--plan-only', '--bundle-only']).status, 0)
  assert.notEqual(runCli(['--unknown']).status, 0)
  assert.match(generate(['--help']), /Usage: mmoomm-generator/u)
})

test('packed root artifact exposes an executable repeat-stable generator bin', async (t) => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-generator-pack-'))
  t.after(() => rm(temporary, { recursive: true, force: true }))
  const packDirectory = path.join(temporary, 'pack')
  const extractDirectory = path.join(temporary, 'extract')
  await mkdir(packDirectory)
  await mkdir(extractDirectory)
  execFileSync('pnpm', ['pack', '--pack-destination', packDirectory], { cwd: repoRoot, stdio: 'pipe' })
  const archive = (await readdir(packDirectory)).find((entry) => entry.endsWith('.tgz'))
  assert.ok(archive, 'pnpm pack must emit a tarball')
  execFileSync('tar', ['-xzf', path.join(packDirectory, archive), '-C', extractDirectory])
  const packageRoot = path.join(extractDirectory, 'package')
  const packageJson = JSON.parse(await readFile(path.join(packageRoot, 'package.json'), 'utf8'))
  assert.equal(packageJson.bin['mmoomm-generator'], './tools/bundle/generator-cli.mjs')
  assert.equal(packageJson.bin['mmoomm-bundle-archive'], './tools/bundle/archive-cli.mjs')
  await symlink(path.join(repoRoot, 'node_modules'), path.join(packageRoot, 'node_modules'), 'dir')
  const bin = path.join(packageRoot, packageJson.bin['mmoomm-generator'])
  const first = spawnSync(bin, ['--bundle-only'], { cwd: packageRoot, encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 })
  const second = spawnSync(bin, ['--bundle-only'], { cwd: packageRoot, encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 })
  assert.equal(first.status, 0, first.stderr)
  assert.equal(second.status, 0, second.stderr)
  assert.equal(first.stdout, second.stdout)
  assert.equal(JSON.parse(first.stdout).product, 'universo-mmoomm')

  const hostPlatformRevision = 'a'.repeat(40)
  const hostEditorBuildLockHash = `sha256:${'b'.repeat(64)}`
  const hostPlan = spawnSync(bin, ['--bundle-only'], {
    cwd: packageRoot,
    encoding: 'utf8',
    maxBuffer: 5 * 1024 * 1024,
    env: {
      ...process.env,
      MMOOMM_HOST_PLATFORM_REVISION: hostPlatformRevision,
      MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH: hostEditorBuildLockHash
    }
  })
  assert.equal(hostPlan.status, 0, hostPlan.stderr)
  assert.equal(JSON.parse(hostPlan.stdout).platformCompatibility.platformRevision, hostPlatformRevision)
  assert.equal(JSON.parse(hostPlan.stdout).platformCompatibility.editorBuildLockHash, hostEditorBuildLockHash)

  const incompleteHostPlan = spawnSync(bin, ['--bundle-only'], {
    cwd: packageRoot,
    encoding: 'utf8',
    maxBuffer: 5 * 1024 * 1024,
    env: { ...process.env, MMOOMM_HOST_PLATFORM_REVISION: hostPlatformRevision }
  })
  assert.notEqual(incompleteHostPlan.status, 0)
  assert.match(incompleteHostPlan.stderr, /requires both platform revision and Editor build-lock hash/u)
})

test('generator core stays Node-free and imports no Platformo, Playwright or backend code', async () => {
  const coreFiles = [
    'packages/contracts/src/authoring/generator.ts',
    'packages/contracts/src/authoring/bundle.ts',
    'packages/contracts/src/authoring/codec.ts',
    'packages/authoring/src/generator/data.ts',
    'packages/authoring/src/generator/normalize-scene.ts'
  ]
  for (const file of coreFiles) {
    const source = await readFile(path.join(repoRoot, file), 'utf8')
    assert.doesNotMatch(source, /from\s+['"]node:/u, file)
    assert.doesNotMatch(source, /from\s+['"]@universo-react\//u, file)
    assert.doesNotMatch(source, /from\s+['"]@playwright\//u, file)
    assert.doesNotMatch(source, /upstream-universo-platformo-react|universo-mmoomm-playcanvas\/packages/u, file)
  }
})

test('ESM, CJS and type declaration generator exports are consumable', async () => {
  const esm = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import { buildMmoommGeneratorPlan, MMOOMM_GENERATOR_STEP_TYPES } from '@teknokomo/mmoomm-playcanvas/authoring/generator'; if (typeof buildMmoommGeneratorPlan !== 'function' || MMOOMM_GENERATOR_STEP_TYPES.length !== 32) process.exit(1)"
    ],
    { cwd: repoRoot, encoding: 'utf8' }
  )
  assert.equal(esm.status, 0, esm.stderr)
  const cjs = spawnSync(
    process.execPath,
    [
      '-e',
      "const api = require('@teknokomo/mmoomm-playcanvas/authoring/generator'); if (typeof api.buildMmoommGeneratorPlan !== 'function' || api.MMOOMM_GENERATOR_STEP_TYPES.length !== 32) process.exit(1)"
    ],
    { cwd: repoRoot, encoding: 'utf8' }
  )
  assert.equal(cjs.status, 0, cjs.stderr)
  const esmTypes = await readFile(path.join(repoRoot, 'packages/contracts/dist/esm/authoring/generator.d.ts'), 'utf8')
  const cjsTypes = await readFile(path.join(repoRoot, 'packages/contracts/dist/cjs/authoring/generator.d.cts'), 'utf8')
  assert.match(esmTypes, /buildMmoommGeneratorPlan/u)
  assert.match(cjsTypes, /buildMmoommGeneratorPlan/u)
})

test('root package exposes the neutral runtime adapter factory to ESM and CJS consumers', () => {
  const esm = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import { createProductRuntimeAdapter } from '@teknokomo/mmoomm-playcanvas'; const adapter=createProductRuntimeAdapter(); if(adapter.manifest.productId!=='universo-mmoomm'||adapter.manifest.protocolVersion!==2||adapter.policyVersion!==1||typeof adapter.createRoomPolicy!=='function') process.exit(1)"
    ],
    { cwd: repoRoot, encoding: 'utf8' }
  )
  assert.equal(esm.status, 0, esm.stderr)
  const cjs = spawnSync(
    process.execPath,
    [
      '-e',
      "const { createProductRuntimeAdapter }=require('@teknokomo/mmoomm-playcanvas'); const adapter=createProductRuntimeAdapter(); if(adapter.manifest.productId!=='universo-mmoomm'||adapter.manifest.protocolVersion!==2||adapter.policyVersion!==1||typeof adapter.createRoomPolicy!=='function') process.exit(1)"
    ],
    { cwd: repoRoot, encoding: 'utf8' }
  )
  assert.equal(cjs.status, 0, cjs.stderr)
})

test('root package keeps built-in pnpm sbom available and uses store-backed generation', async () => {
  const packageJson = JSON.parse(await readFile(path.join(repoRoot, 'package.json'), 'utf8'))
  assert.equal(Object.hasOwn(packageJson.scripts, 'sbom'), false)
  assert.equal(packageJson.scripts['generate:sbom'], 'pnpm sbom --sbom-format cyclonedx --out sbom.cdx.json')
  const sbom = JSON.parse(await readFile(path.join(repoRoot, 'sbom.cdx.json'), 'utf8'))
  assert.ok(sbom.components.length > 0)
  for (const component of sbom.components) {
    assert.ok(
      Array.isArray(component.licenses) && component.licenses.length > 0,
      `Missing license metadata: ${component.ref ?? component.name}`
    )
  }
})
