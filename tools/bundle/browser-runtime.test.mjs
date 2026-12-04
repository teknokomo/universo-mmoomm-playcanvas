import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire, isBuiltin } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import { createProductRuntimeAdapter } from '../../adapter.mjs'
import { BROWSER_ADAPTER_ABI_VERSION, PLAYCANVAS_HOST_CONTRACT_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const browserArtifactPath = path.join(repoRoot, 'packages/runtime/dist/browser/adapter.js')
const require = createRequire(import.meta.url)
const runtimeRequire = createRequire(path.join(repoRoot, 'packages/runtime/package.json'))
const { mmoommVisualLabSceneSchema } = runtimeRequire('@teknokomo/mmoomm-contracts/playcanvas')
const sha256 = (input) => createHash('sha256').update(input).digest('hex')

const browserArtifactText = await readFile(browserArtifactPath, 'utf8')
const nodeAdapterText = await readFile(path.join(repoRoot, 'adapter.cjs'), 'utf8')
const browserAdapterModule = await import(pathToFileURL(browserArtifactPath).href)

const createHostRuntimeFixture = () => {
  class Color {
    constructor(r = 0, g = 0, b = 0) {
      Object.assign(this, { r, g, b })
    }
  }
  class Entity {
    constructor(name) {
      this.name = name
      this.position = { x: 0, y: 0, z: 0 }
      this.children = []
      this.enabled = true
    }
    addComponent(componentType, attributes = {}) {
      if (componentType === 'render') this.render = { type: attributes.type }
    }
    setEulerAngles() {}
    setLocalEulerAngles() {}
    setPosition(x, y, z) {
      Object.assign(this.position, { x, y, z })
    }
    setLocalPosition(x, y, z) {
      this.setPosition(x, y, z)
    }
    setLocalScale() {}
    addChild(entity) {
      this.children.push(entity)
    }
    getPosition() {
      return this.position
    }
    lookAt() {}
    destroy() {}
  }
  class StandardMaterial {
    update() {}
    destroy() {}
  }

  const engine = {
    BLEND_ADDITIVE: 1,
    BLEND_NORMAL: 2,
    Color,
    Entity,
    StandardMaterial,
    Vec3: class Vec3 {},
    Mesh: { fromGeometry() {} },
    MeshInstance: class MeshInstance {},
    SphereGeometry: class SphereGeometry {}
  }
  const canvas = {
    width: 640,
    height: 480,
    dataset: {},
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 480 }),
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {}
  }
  const app = {
    scene: { ambientLight: null, fog: { type: 'none', color: null, density: 0 } },
    root: {
      children: [],
      addChild(entity) {
        this.children.push(entity)
      }
    }
  }

  return { app, canvas, engine, Entity }
}

test('browser artifact is a single ESM bundle without forbidden runtime imports', () => {
  assert.doesNotMatch(
    browserArtifactText,
    /(?:\bimport\s*(?:\(\s*)?|\bexport\s+[^;]*?\s+from\s*)['"](?:playcanvas|@colyseus\/sdk|@teknokomo\/platformo-react-contracts)(?:\/[^'"]*)?['"]/u
  )
  assert.deepEqual(Object.keys(browserAdapterModule).sort(), ['createBrowserProductRuntimeAdapter', 'createHostAdapter', 'descriptor'])
})

test('Node adapter bundles workspace packages and keeps only built-in Node imports external', () => {
  const imports = [...nodeAdapterText.matchAll(/(?:require\s*\(\s*|from\s+|import\s+)['"]([^'"]+)['"]/gu)].map((match) => match[1])
  assert.ok(
    imports.every((specifier) => isBuiltin(specifier)),
    `unexpected external imports: ${imports.join(', ')}`
  )
  assert.match(nodeAdapterText, /MMOOMM_ROOM_POLICY_CONFIGURATION_INVALID/u)
})

test('Node adapter loads from an isolated artifact snapshot without workspace dependencies', async () => {
  const snapshotRoot = await mkdtemp(path.join(tmpdir(), 'mmoomm-node-adapter-'))
  const manifestPath = path.join(snapshotRoot, 'package.json')
  const cjsAdapterPath = path.join(snapshotRoot, 'adapter.cjs')
  const esmAdapterPath = path.join(snapshotRoot, 'adapter.mjs')
  try {
    await writeFile(
      manifestPath,
      JSON.stringify({ name: '@teknokomo/mmoomm-playcanvas', version: '0.1.0', type: 'commonjs', main: './adapter.cjs' })
    )
    await copyFile(path.join(repoRoot, 'adapter.cjs'), cjsAdapterPath)
    await copyFile(path.join(repoRoot, 'adapter.mjs'), esmAdapterPath)
    const isolatedRequire = createRequire(manifestPath)
    const cjsAdapter = isolatedRequire(cjsAdapterPath).createProductRuntimeAdapter()
    const esmModule = await import(pathToFileURL(esmAdapterPath).href)
    const esmAdapter = esmModule.createProductRuntimeAdapter()
    assert.equal(cjsAdapter.manifest.productId, 'universo-mmoomm')
    assert.equal(esmAdapter.manifest.productId, 'universo-mmoomm')
    assert.equal(typeof cjsAdapter.createRoomPolicy, 'function')
    assert.equal(typeof esmAdapter.createRoomPolicy, 'function')
  } finally {
    await rm(snapshotRoot, { recursive: true, force: true })
  }
})

test('browser descriptor matches the Node adapter manifest and the server descriptor carries the bundle SHA-256', () => {
  const nodeAdapterManifest = createProductRuntimeAdapter().manifest
  const cjsAdapterManifest = require('../../adapter.cjs').createProductRuntimeAdapter().manifest
  const { descriptor } = browserAdapterModule

  assert.deepEqual(nodeAdapterManifest.browserAdapter, {
    artifactPath: 'packages/runtime/dist/browser/adapter.js',
    adapterAbiVersion: BROWSER_ADAPTER_ABI_VERSION
  })
  assert.equal(descriptor.productId, nodeAdapterManifest.productId)
  assert.equal(descriptor.productVersion, nodeAdapterManifest.productVersion)
  assert.equal(descriptor.protocolVersion, nodeAdapterManifest.protocolVersion)
  assert.equal(descriptor.schemaFingerprint, nodeAdapterManifest.schemaFingerprint)
  assert.equal(descriptor.adapterAbiVersion, nodeAdapterManifest.browserAdapter.adapterAbiVersion)
  assert.equal(Number.isSafeInteger(descriptor.protocolVersion) && descriptor.protocolVersion > 0, true)
  assert.equal(Object.hasOwn(descriptor, 'artifactHash'), false)
  assert.equal(nodeAdapterManifest.artifactHash, sha256(browserArtifactText))
  assert.deepEqual(cjsAdapterManifest, nodeAdapterManifest)
})

test('browser adapter projects runtime metadata and exposes a host contract factory', () => {
  const browserAdapter = browserAdapterModule.createBrowserProductRuntimeAdapter({})
  const metadata = {
    productId: 'universo-mmoomm',
    generatedFrom: 'playcanvasProjectStorageModel',
    sourceProjectChecksum: 'a'.repeat(64),
    mmoomm: {
      scene: {
        controlledObjectId: 'ship',
        objects: [{ id: 'ship', position: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } }]
      }
    }
  }

  assert.equal(browserAdapter.descriptor.adapterAbiVersion, BROWSER_ADAPTER_ABI_VERSION)
  assert.deepEqual(browserAdapter.projectRuntimeConfiguration({ source: 'manifest', value: metadata }), {
    sceneObjects: [{ id: 'ship', position: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } }],
    controlledObjectId: 'ship',
    sceneAvailable: true,
    productConfiguration: {},
    attachManifestScripts: true,
    realtimeEnabled: true
  })
  assert.equal(typeof browserAdapter.createHostAdapter, 'function')
  assert.equal(typeof browserAdapterModule.createHostAdapter, 'function')
})

test('browser host adapter consumes the engine namespace supplied by the host', async () => {
  const { app, canvas, engine, Entity } = createHostRuntimeFixture()
  const browserAdapter = browserAdapterModule.createBrowserProductRuntimeAdapter()
  const hostAdapter = browserAdapter.createHostAdapter({
    apiBaseUrl: '/api/v1',
    canControlScene: false,
    moduleCodename: null,
    runtimeAccessMode: 'member',
    sceneObjects: [{ id: 'controlled', position: { x: 0, y: 0, z: 0 }, scale: { x: 2, y: 2, z: 2 } }],
    controlledObjectId: 'controlled',
    productConfiguration: {},
    attachManifestScripts: true,
    realtimeEnabled: true,
    requiresRuntimeModule: false,
    widgetCapabilities: { createUuidV7: () => '0190a9b5-3cde-7abc-8def-0123456789a0' }
  })

  assert.equal(hostAdapter.contractVersion, PLAYCANVAS_HOST_CONTRACT_VERSION)
  const mount = hostAdapter.mount({ app, canvas, container: {}, engine })
  await mount.ready

  assert.equal(canvas.dataset.realtimeStatus, 'unavailable')
  assert.equal(mount.entities.get('controlled') instanceof Entity, true)
  assert.deepEqual(
    mount.entities
      .get('controlled')
      .children.map((part) => part.render?.type)
      .sort(),
    ['box', 'box', 'cone', 'sphere']
  )
  assert.equal(typeof mount.hostBridge?.sendMessage, 'function')
  assert.equal(typeof mount.hostBridge?.pickAt, 'function')
  assert.equal(Object.hasOwn(mount.hostBridge ?? {}, 'sendIntent'), false)
  mount.dispose()
})

test('browser host adapter selects the Visual Linkup runtime for a published visual lab scene', () => {
  const { app, canvas, engine } = createHostRuntimeFixture()
  const browserAdapter = browserAdapterModule.createBrowserProductRuntimeAdapter()
  const visualLabScene = {
    projectRole: 'visual-linkup-lab',
    variantCount: 1,
    objectTypes: ['ship'],
    variants: [
      {
        index: 1,
        slug: 'white-link-halo',
        title: 'White Link Halo',
        family: 'softWhiteLinkup',
        fogDensity: 0.014,
        coreOpacity: 0.68,
        glowOpacity: 0.12,
        shellScale: 1.06
      }
    ],
    sceneFog: { type: 'exp2', color: [0.045, 0.055, 0.08], density: 0.014 },
    objects: [
      {
        id: 'linkup-lab-01-ship-core',
        name: 'Linkup Lab 01 ship Core',
        variant: 'white-link-halo',
        family: 'softWhiteLinkup',
        objectType: 'ship',
        primitive: 'box',
        position: { x: 0, y: 0, z: 0 },
        scale: { x: 5, y: 1.5, z: 1.2 },
        coreOpacity: 0.68,
        glowColor: { r: 0.82, g: 0.92, b: 1 },
        glowOpacity: 0.12,
        shellScale: 1.06
      }
    ]
  }
  assert.deepEqual(mmoommVisualLabSceneSchema.parse(visualLabScene), visualLabScene)
  const hostAdapter = browserAdapter.createHostAdapter({
    apiBaseUrl: '/api/v1',
    canControlScene: false,
    moduleCodename: null,
    runtimeAccessMode: 'member',
    sceneObjects: [],
    controlledObjectId: '',
    productConfiguration: { visualLabScene },
    attachManifestScripts: false,
    realtimeEnabled: false,
    requiresRuntimeModule: false,
    widgetCapabilities: { createUuidV7: () => '0190a9b5-3cde-7abc-8def-0123456789a0' }
  })

  const mount = hostAdapter.mount({ app, canvas, container: {}, engine })

  assert.equal(canvas.dataset.runtimeSceneMode, 'visual_lab')
  assert.equal(canvas.dataset.visualLabObjectCount, '1')
  assert.equal(
    app.root.children.some((entity) => entity.name === visualLabScene.objects[0].name),
    true
  )
  mount.dispose()
})
