import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import test from 'node:test'
import stableStringify from 'json-stable-stringify'
import {
  normalizeMmoommSuiteArchiveScenePayload,
  prepareMmoommSuiteArchiveMetahubSnapshot
} from '../src/generator/suiteArchiveSnapshot.mjs'

const hash = (value) => createHash('sha256').update(value).digest('hex')
const clone = (value) => JSON.parse(JSON.stringify(value))
const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}
const localizedCodename = (content) => ({
  _schema: '1',
  locales: {
    en: { content, version: 1, isActive: true, createdAt: '1970-01-01T00:00:00.000Z', updatedAt: '1970-01-01T00:00:00.000Z' }
  },
  _primary: 'en'
})
const scriptSource = 'export const flightControl = true\n'
const moduleSource = 'export default class TrustedModule {}\n'
const scriptHash = hash(scriptSource)
const moduleHash = hash(moduleSource)
const scenePayload = {
  schemaVersion: '1',
  entities: [
    {
      id: 'ship',
      parentId: 'root',
      components: {
        script: {
          order: ['flightControl'],
          scripts: { flightControl: { attributes: { speed: 36 }, enabled: true } }
        }
      }
    },
    {
      id: 'camera',
      parentId: 'root',
      components: { camera: { clearColor: [0.02, 0.025, 0.035, 1], enabled: true } }
    },
    { id: 'station', parentId: 'root', components: {} },
    { id: 'root', parentId: null, children: ['ship', 'camera', 'station'], components: {} }
  ]
}
const scenePayloadWithoutBindings = {
  ...scenePayload,
  entities: scenePayload.entities.map((entity) => ({
    ...entity,
    components: Object.fromEntries(Object.entries(entity.components ?? {}).filter(([name]) => name !== 'script'))
  }))
}
const childrenByEntityId = Object.fromEntries(
  scenePayload.entities.map((entity) => [entity.id, Array.isArray(entity.children) ? [...entity.children] : []])
)
const binding = {
  sceneEntityStableId: 'ship',
  scriptName: 'flightControl',
  attributeValues: { speed: 36 },
  sortOrder: 0,
  enabled: true
}
const inventory = {
  modules: [
    {
      codename: 'trusted-runtime',
      sha256: moduleHash,
      moduleRole: 'module',
      attachedToKind: 'metahub',
      attachedToObjectCodename: null,
      sourceKind: 'embedded',
      sdkApiVersion: '0.1.0',
      capabilities: ['records.read'],
      methods: [{ name: 'readTrustedRecords', target: 'server', eventName: null }]
    }
  ],
  projects: [
    {
      codename: 'mmoomm_authoring',
      settings: { playCanvasEditorRealtime: {} },
      scenes: [
        {
          codename: 'main-scene',
          file: 'scenes/main-scene.json',
          sha256: hash(JSON.stringify(scenePayload)),
          entityIds: scenePayload.entities.map((entity) => entity.id),
          childrenByEntityId,
          payloadSha256: hash(
            stableStringify(normalizeMmoommSuiteArchiveScenePayload(scenePayloadWithoutBindings, { childrenByEntityId }))
          ),
          authoringPayloadSha256: hash(stableStringify(normalizeMmoommSuiteArchiveScenePayload(scenePayload, { childrenByEntityId }))),
          bindings: [binding]
        }
      ],
      scripts: [{ assetId: 'flight-control', file: 'scripts/flight-control.mjs', scriptName: 'flightControl', sha256: scriptHash }],
      sourcefiles: []
    }
  ]
}

const fileRef = (text, filePath) => ({
  provider: 'local',
  path: filePath,
  hash: hash(text),
  size: Buffer.byteLength(text),
  snapshotContentBase64: Buffer.from(text).toString('base64')
})

const createSnapshot = () => ({
  metahubId: 'metahub',
  sourceGraph: { namespace: 'metahub.universommoomm' },
  runtimePolicy: { workspaceMode: 'optional' },
  modules: [
    {
      id: 'module',
      codename: 'trusted-runtime',
      attachedToKind: 'metahub',
      attachedToId: null,
      moduleRole: 'module',
      sourceKind: 'embedded',
      sdkApiVersion: '0.1.0',
      sourceCode: moduleSource,
      sourceStorage: { mode: 'inline', path: null, status: 'inline', checksum: moduleHash },
      manifest: {
        moduleRole: 'module',
        sourceKind: 'embedded',
        sdkApiVersion: '0.1.0',
        capabilities: ['records.read'],
        methods: [{ name: 'readTrustedRecords', target: 'server', eventName: null }],
        checksum: 'compiled-module-checksum'
      },
      checksum: 'compiled-module-checksum',
      isActive: true,
      clientBundle: 'derived client bundle',
      serverBundle: 'derived server bundle'
    }
  ],
  playcanvasProjects: {
    schemaVersion: 1,
    projects: [
      {
        id: 'project',
        codename: localizedCodename('mmoomm_authoring'),
        settings: { playCanvasEditorRealtime: {} },
        defaultSceneId: 'scene'
      }
    ],
    scenes: [
      {
        id: 'scene',
        projectId: 'project',
        codename: localizedCodename('main-scene'),
        payload: clone(scenePayload),
        payloadFile: fileRef(JSON.stringify(scenePayload), 'scenes/main-scene.json')
      }
    ],
    assets: [
      {
        id: 'asset',
        projectId: 'project',
        stableAssetId: 'editor-generated-flight-control',
        type: 'script',
        publish: true,
        file: fileRef(scriptSource, 'scripts/flight-control.mjs')
      }
    ],
    scriptAssets: [
      {
        id: 'script',
        assetId: 'asset',
        scriptName: 'flightControl',
        scriptKind: 'esm',
        parseStatus: 'ready'
      }
    ],
    sceneScriptBindings: [
      {
        id: 'binding',
        sceneId: 'scene',
        sceneEntityStableId: binding.sceneEntityStableId,
        scriptAssetId: 'script',
        scriptName: binding.scriptName,
        attributeValues: clone(binding.attributeValues),
        sortOrder: binding.sortOrder,
        enabled: binding.enabled
      }
    ],
    sourceFiles: [],
    generatedArtifacts: [{ outputFile: 'derived runtime source' }],
    runtimeManifests: [{ script: 'derived runtime manifest' }]
  },
  playcanvasRuntimeManifests: [{ script: 'derived published runtime manifest' }]
})

test('prepares only exact product authoring sources and strips derived runtime artifacts', () => {
  const snapshot = createSnapshot()
  const prepared = prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory)

  assert.deepEqual(prepared?.trustedRootSections, ['modules', 'playcanvasProjects', 'playcanvasRuntimeManifests', 'runtimePolicy'])
  assert.equal('clientBundle' in prepared.snapshot.modules[0], false)
  assert.equal('serverBundle' in prepared.snapshot.modules[0], false)
  assert.deepEqual(prepared?.snapshot.runtimePolicy, { workspaceMode: 'optional' })
  assert.deepEqual(prepared?.snapshot.playcanvasProjects.generatedArtifacts, [])
  assert.equal('runtimeManifests' in prepared.snapshot.playcanvasProjects, false)
  assert.equal('playcanvasRuntimeManifests' in prepared.snapshot, false)
})

test('does not mutate a frozen input snapshot while preparing the archive payload', () => {
  const snapshot = createSnapshot()
  const before = clone(snapshot)

  const prepared = prepareMmoommSuiteArchiveMetahubSnapshot(deepFreeze(snapshot), inventory)

  assert.deepEqual(snapshot, before)
  assert.notEqual(prepared?.snapshot, snapshot)
  assert.equal('clientBundle' in prepared.snapshot.modules[0], false)
  assert.deepEqual(prepared.snapshot.playcanvasProjects.generatedArtifacts, [])
})

test('rejects runtime policy values outside the exact trusted product policy', () => {
  const snapshot = createSnapshot()
  snapshot.runtimePolicy.workspaceMode = 'required'

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /runtime policy/u)
})

test('rejects module source not present in the exact product authoring inventory', () => {
  const snapshot = createSnapshot()
  snapshot.modules[0].sourceCode += '// untrusted change\n'
  snapshot.modules[0].sourceStorage.checksum = hash(snapshot.modules[0].sourceCode)

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /trusted revision/u)
})

test('rejects module capabilities that exceed the trusted product definition', () => {
  const snapshot = createSnapshot()
  snapshot.modules[0].manifest.capabilities = ['records.read', 'lifecycle']

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /module metadata/u)
})

test('rejects module methods that exceed the trusted product definition', () => {
  const snapshot = createSnapshot()
  snapshot.modules[0].manifest.methods = [
    { name: 'readTrustedRecords', target: 'server', eventName: null },
    { name: 'attackerAddedMethod', target: 'server', eventName: null }
  ]

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /module metadata/u)
})

test('requires object-scoped product modules to remain attached to their canonical entity', () => {
  const snapshot = createSnapshot()
  snapshot.modules[0].attachedToKind = 'object'
  snapshot.modules[0].attachedToId = 'operation-entity'
  snapshot.entities = {
    'operation-entity': { kind: 'object', codename: 'Operation' }
  }
  const objectScopedInventory = clone(inventory)
  objectScopedInventory.modules[0].attachedToKind = 'object'
  objectScopedInventory.modules[0].attachedToObjectCodename = 'Operation'

  assert.ok(prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, objectScopedInventory))
  snapshot.entities['operation-entity'].codename = 'OtherObject'
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, objectScopedInventory), /module attachment/u)
})

test('accepts an omitted PlayCanvas library only when its exact source is a trusted module', () => {
  const sourceFileInventory = clone(inventory)
  sourceFileInventory.projects[0].sourcefiles = [{ sourcefileId: 'trusted-runtime', sha256: moduleHash }]
  assert.ok(prepareMmoommSuiteArchiveMetahubSnapshot(createSnapshot(), sourceFileInventory))

  const snapshot = createSnapshot()
  snapshot.modules[0].sourceCode += '// altered\n'
  snapshot.modules[0].checksum = hash(snapshot.modules[0].sourceCode)
  snapshot.modules[0].manifest.checksum = snapshot.modules[0].checksum
  snapshot.modules[0].sourceStorage.checksum = hash(snapshot.modules[0].sourceCode)
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, sourceFileInventory), /trusted revision/u)
})

test('rejects modified PlayCanvas source, scene payload, or script bindings', () => {
  const modifiedScript = createSnapshot()
  modifiedScript.playcanvasProjects.assets[0].file = fileRef(`${scriptSource}// modified`, 'scripts/flight-control.mjs')
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(modifiedScript, inventory), /trusted authoring source hash/u)

  const unsafePath = createSnapshot()
  unsafePath.playcanvasProjects.assets[0].file.path = '../outside.mjs'
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(unsafePath, inventory), /portable local project file/u)

  const driveQualifiedPath = createSnapshot()
  driveQualifiedPath.playcanvasProjects.assets[0].file.path = 'C:/outside.mjs'
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(driveQualifiedPath, inventory), /expected portable local project file/u)

  const mismatchedPath = createSnapshot()
  mismatchedPath.playcanvasProjects.assets[0].file.path = 'scripts/another-script.mjs'
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(mismatchedPath, inventory), /expected portable local project file/u)

  const modifiedScene = createSnapshot()
  modifiedScene.playcanvasProjects.scenes[0].payload.entities[0].components.script.scripts.flightControl.attributes.speed = 1000
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(modifiedScene, inventory), /scene payload/u)

  const modifiedBinding = createSnapshot()
  modifiedBinding.playcanvasProjects.sceneScriptBindings[0].attributeValues.speed = 1000
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(modifiedBinding, inventory), /script bindings/u)
})

test('accepts trusted PlayCanvas authoring bytes from Platformo project storage paths only within the owning project', () => {
  const snapshot = createSnapshot()
  snapshot.playcanvasProjects.scenes[0].payloadFile = {
    ...snapshot.playcanvasProjects.scenes[0].payloadFile,
    root: 'playcanvas-projects',
    path: 'playcanvas-projects/project/scenes/scene.json'
  }
  snapshot.playcanvasProjects.assets[0].file = {
    ...snapshot.playcanvasProjects.assets[0].file,
    root: 'playcanvas-projects',
    path: 'playcanvas-projects/project/assets/flight-control.mjs'
  }

  assert.ok(prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory))

  snapshot.playcanvasProjects.assets[0].file.path = 'playcanvas-projects/other-project/assets/flight-control.mjs'
  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /expected portable local project file/u)
})

test('accepts a reserialized PlayCanvas scene when its canonical authoring payload remains trusted', () => {
  const snapshot = createSnapshot()
  const reserializedScene = JSON.stringify(scenePayload, null, 2)
  snapshot.playcanvasProjects.scenes[0].payloadFile = fileRef(reserializedScene, 'playcanvas-projects/project/scenes/scene.json')
  snapshot.playcanvasProjects.scenes[0].payloadFile.root = 'playcanvas-projects'

  assert.ok(prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory))
})

test('restores the trusted scene entity order after an Editor snapshot reorders the same stable entities', () => {
  const snapshot = createSnapshot()
  const scene = snapshot.playcanvasProjects.scenes[0]
  const reorderedPayload = { ...scenePayload, entities: [...scenePayload.entities].reverse() }
  scene.payload = clone(reorderedPayload)
  scene.payloadFile = fileRef(JSON.stringify(reorderedPayload), 'scenes/main-scene.json')

  const prepared = prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory)
  const preparedScene = prepared.snapshot.playcanvasProjects.scenes[0]
  const expectedEntityIds = scenePayload.entities.map((entity) => entity.id)

  assert.deepEqual(
    preparedScene.payload.entities.map((entity) => entity.id),
    expectedEntityIds
  )
  const preparedPayloadBytes = Buffer.from(preparedScene.payloadFile.snapshotContentBase64, 'base64')
  assert.deepEqual(
    JSON.parse(preparedPayloadBytes.toString('utf8')).entities.map((entity) => entity.id),
    expectedEntityIds
  )
  assert.deepEqual(JSON.parse(preparedPayloadBytes.toString('utf8')), preparedScene.payload)
})

test('restores trusted hierarchy order and Editor camera defaults while keeping scene content strict', () => {
  const snapshot = createSnapshot()
  const scene = snapshot.playcanvasProjects.scenes[0]
  const projectedPayload = clone(scene.payload)
  const root = projectedPayload.entities.find((entity) => entity.id === 'root')
  const camera = projectedPayload.entities.find((entity) => entity.id === 'camera')

  root.children.reverse()
  camera.components.camera.frustumCulling = false
  camera.components.camera.layers = [0, 1, 2, 3, 4]
  scene.payload = projectedPayload
  scene.payloadFile = fileRef(JSON.stringify(projectedPayload), 'scenes/main-scene.json')

  const prepared = prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory)
  assert.ok(prepared)
  assert.deepEqual(
    prepared.snapshot.playcanvasProjects.scenes[0].payload.entities.find((entity) => entity.id === 'root').children,
    childrenByEntityId.root
  )
  const preparedCamera = prepared.snapshot.playcanvasProjects.scenes[0].payload.entities.find((entity) => entity.id === 'camera')
  assert.equal(preparedCamera.components.camera.frustumCulling, false)
  assert.deepEqual(preparedCamera.components.camera.layers, [0, 1, 2, 3, 4])
  const preparedPayloadFile = prepared.snapshot.playcanvasProjects.scenes[0].payloadFile
  const preparedPayloadBytes = Buffer.from(preparedPayloadFile.snapshotContentBase64, 'base64')
  assert.equal(preparedPayloadFile.hash, hash(preparedPayloadBytes))
  assert.equal(preparedPayloadFile.size, preparedPayloadBytes.length)
  assert.equal(prepared.snapshot.playcanvasProjects.scenes[0].checksum, hash(preparedPayloadBytes))
  assert.deepEqual(JSON.parse(preparedPayloadBytes.toString('utf8')), prepared.snapshot.playcanvasProjects.scenes[0].payload)

  const changedHierarchy = createSnapshot()
  const changedHierarchyScene = changedHierarchy.playcanvasProjects.scenes[0]
  const changedRoot = changedHierarchyScene.payload.entities.find((entity) => entity.id === 'root')
  changedRoot.children.pop()
  changedHierarchyScene.payloadFile = fileRef(JSON.stringify(changedHierarchyScene.payload), 'scenes/main-scene.json')

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(changedHierarchy, inventory), /scene payload/u)

  const changedCamera = createSnapshot()
  const cameraScene = changedCamera.playcanvasProjects.scenes[0]
  const modifiedCamera = cameraScene.payload.entities.find((entity) => entity.id === 'camera')
  modifiedCamera.components.camera.layers = [0, 1, 2, 3]
  cameraScene.payloadFile = fileRef(JSON.stringify(cameraScene.payload), 'scenes/main-scene.json')

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(changedCamera, inventory), /scene payload/u)

  const changedFrustumCulling = createSnapshot()
  const changedFrustumScene = changedFrustumCulling.playcanvasProjects.scenes[0]
  changedFrustumScene.payload.entities.find((entity) => entity.id === 'camera').components.camera.frustumCulling = true
  changedFrustumScene.payloadFile = fileRef(JSON.stringify(changedFrustumScene.payload), 'scenes/main-scene.json')

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(changedFrustumCulling, inventory), /scene payload/u)
})

test('rejects duplicate-key scene bytes even when the archived file declares its own matching hash', () => {
  const snapshot = createSnapshot()
  const duplicateKeyScene = JSON.stringify(scenePayload).replace('"schemaVersion":"1"', '"schemaVersion":"1","schemaVersion":"1"')
  snapshot.playcanvasProjects.scenes[0].payloadFile = fileRef(duplicateKeyScene, 'scenes/main-scene.json')

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /duplicate object keys/u)
})

test('rejects a semantically modified PlayCanvas scene file even when its archived hash is internally consistent', () => {
  const snapshot = createSnapshot()
  const modifiedScene = clone(scenePayload)
  modifiedScene.entities[0].components.script.scripts.flightControl.attributes.speed = 1000
  snapshot.playcanvasProjects.scenes[0].payloadFile = fileRef(JSON.stringify(modifiedScene), 'scenes/main-scene.json')

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /scene file does not match the trusted source/u)
})

test('rejects a PlayCanvas scene file when declared hash metadata does not match the archived bytes', () => {
  const snapshot = createSnapshot()
  snapshot.playcanvasProjects.scenes[0].payloadFile.hash = '0'.repeat(64)

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /checksum metadata does not match its archived bytes/u)
})

test('rejects oversized encoded authoring data before decoding it', () => {
  const snapshot = createSnapshot()
  snapshot.playcanvasProjects.assets[0].file.snapshotContentBase64 = 'A'.repeat(4 * Math.ceil((5 * 1024 * 1024) / 3) + 4)

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /bounded portable file size/u)
})

test('ignores snapshots from another metahub source without MMOOMM authoring markers', () => {
  assert.equal(
    prepareMmoommSuiteArchiveMetahubSnapshot(
      { metahubId: 'foreign-metahub', sourceGraph: { namespace: 'metahub.foreign' }, entities: {}, modules: [] },
      inventory
    ),
    undefined
  )
})

test('fails closed when the MMOOMM authoring source loses all module and PlayCanvas markers', () => {
  const snapshot = createSnapshot()
  snapshot.modules = []
  delete snapshot.playcanvasProjects

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /module inventory/u)
})

test('fails closed when the MMOOMM authoring source loses its module section', () => {
  const snapshot = createSnapshot()
  delete snapshot.modules

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /module inventory/u)
})

test('rejects trusted MMOOMM authoring markers attached to a foreign source namespace', () => {
  const snapshot = createSnapshot()
  snapshot.sourceGraph.namespace = 'metahub.foreign'

  assert.throws(() => prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, inventory), /unexpected metahub source/u)
})
