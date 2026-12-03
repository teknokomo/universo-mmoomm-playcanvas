import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import { createProductRuntimeAdapter } from '../../adapter.mjs'
import { BROWSER_ADAPTER_ABI_VERSION, PLAYCANVAS_HOST_CONTRACT_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const browserArtifactPath = path.join(repoRoot, 'packages/runtime/dist/browser/adapter.js')
const require = createRequire(import.meta.url)
const sha256 = (input) => createHash('sha256').update(input).digest('hex')

const browserArtifactText = await readFile(browserArtifactPath, 'utf8')
const browserAdapterModule = await import(pathToFileURL(browserArtifactPath).href)

test('browser artifact is a single ESM bundle without forbidden runtime imports', () => {
  assert.doesNotMatch(
    browserArtifactText,
    /(?:\bimport\s*(?:\(\s*)?|\bexport\s+[^;]*?\s+from\s*)['"](?:playcanvas|@colyseus\/sdk|@teknokomo\/platformo-react-contracts)(?:\/[^'"]*)?['"]/u
  )
  assert.deepEqual(Object.keys(browserAdapterModule).sort(), ['createBrowserProductRuntimeAdapter', 'createHostAdapter', 'descriptor'])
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

test('browser adapter exposes metadata normalization and a host contract factory', () => {
  const browserAdapter = browserAdapterModule.createBrowserProductRuntimeAdapter({})
  const metadata = {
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
  assert.equal(typeof browserAdapter.normalizeRuntimeMetadata, 'function')
  assert.deepEqual(browserAdapter.normalizeRuntimeMetadata(metadata), metadata)
  assert.equal(typeof browserAdapter.createHostAdapter, 'function')
  assert.equal(typeof browserAdapterModule.createHostAdapter, 'function')
})

test('browser host adapter consumes the engine namespace supplied by the host', async () => {
  class Color {
    constructor(r = 0, g = 0, b = 0) {
      Object.assign(this, { r, g, b })
    }
  }
  class Entity {
    constructor(name) {
      this.name = name
      this.position = { x: 0, y: 0, z: 0 }
    }
    addComponent() {}
    setEulerAngles() {}
    setPosition(x, y, z) {
      Object.assign(this.position, { x, y, z })
    }
    setLocalPosition(x, y, z) {
      this.setPosition(x, y, z)
    }
    setLocalScale() {}
    getPosition() {
      return this.position
    }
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
  const browserAdapter = browserAdapterModule.createBrowserProductRuntimeAdapter()
  const hostAdapter = browserAdapter.createHostAdapter({
    apiBaseUrl: '/api/v1',
    canControlScene: false,
    moduleCodename: null,
    runtimeAccessMode: 'member',
    sceneObjects: [{ id: 'controlled', position: { x: 0, y: 0, z: 0 }, scale: { x: 2, y: 2, z: 2 } }],
    controlledObjectId: 'controlled'
  })

  assert.equal(hostAdapter.contractVersion, PLAYCANVAS_HOST_CONTRACT_VERSION)
  const mount = hostAdapter.mount({ app, canvas, container: {}, engine })
  await mount.ready

  assert.equal(canvas.dataset.realtimeStatus, 'unavailable')
  assert.equal(mount.entities.get('controlled') instanceof Entity, true)
  mount.dispose()
})
