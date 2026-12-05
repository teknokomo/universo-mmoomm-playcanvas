import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const defaultAdapterDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const adapterDirectory = process.env.MMOOMM_NODE_ADAPTER_TEST_DIRECTORY ?? defaultAdapterDirectory
const { createProductRuntimeAdapter: createEsmAdapter } = await import(pathToFileURL(path.join(adapterDirectory, 'adapter.mjs')).href)
const require = createRequire(path.join(adapterDirectory, 'adapter.cjs'))
const { createProductRuntimeAdapter: createCjsAdapter } = require(path.join(adapterDirectory, 'adapter.cjs'))

const editorSceneProjectionInput = {
  metadata: { opaque: true },
  entities: [
    {
      id: 'ship-1',
      name: 'MMOOMM Ship',
      enabled: true,
      renderable: true,
      position: [1, 2, 3],
      scale: [8, 4, 4]
    },
    {
      id: 'station-1',
      name: 'MMOOMM Station',
      enabled: true,
      renderable: true,
      position: [72, 0, -48],
      scale: [48, 16, 16]
    }
  ]
}

test('CJS and ESM product adapter factories expose scene and economy policies', () => {
  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const adapter = createAdapter()
    assert.equal(typeof adapter.projectEditorSceneMetadata, 'function')
    assert.equal(typeof adapter.createEconomyPolicy, 'function')
    assert.deepEqual(adapter.projectEditorSceneMetadata(editorSceneProjectionInput), {
      opaque: true,
      mmoomm: {
        scene: {
          controlledObjectId: 'ship-1',
          targetObjectId: 'station-1',
          cruiseSpeed: 36,
          intentDistance: 720,
          objects: [
            { id: 'ship-1', position: { x: 1, y: 2, z: 3 }, scale: { x: 8, y: 4, z: 4 }, selectable: true },
            { id: 'station-1', position: { x: 72, y: 0, z: -48 }, scale: { x: 48, y: 16, z: 16 }, selectable: true, guard: true }
          ]
        },
        provenance: { authoringFlow: 'playcanvas-editor-native-scene' }
      }
    })

    const economyPolicy = adapter.createEconomyPolicy()
    assert.deepEqual(economyPolicy.marketNomenclatureCodes, ['ORE', 'FUEL'])
    assert.deepEqual(
      economyPolicy.buildMarketEntries([{ code: 'ORE', name: 'Ore', unit: null }], { OrePricePerKg: 12, FuelPricePerLiter: 4 }),
      { ok: true, value: [{ nomenclatureCode: 'ORE', nomenclatureName: 'Ore', side: 'sell', price: 12, unit: 'Kg' }] }
    )
  }
})

test('packed CJS and ESM adapters expose immutable pure gate and controller command policies', () => {
  const expectedPolicyFunctions = [
    'authorizeMmoommControllerWrite',
    'createMmoommControllerLeaseState',
    'createMmoommGateTransferState',
    'transitionMmoommControllerLease',
    'transitionMmoommGateTransfer'
  ]

  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const adapter = createAdapter()
    assert.equal(typeof adapter.createMmoommCommandPolicy, 'function')
    assert.equal(
      Object.keys(adapter).some((key) => /(?:db|database|executor)/iu.test(key)),
      false,
      'product adapter must not expose a database executor'
    )

    const commandPolicy = adapter.createMmoommCommandPolicy()
    assert.equal(Object.isFrozen(commandPolicy), true)
    assert.deepEqual(Object.keys(commandPolicy).sort(), expectedPolicyFunctions)
    for (const functionName of expectedPolicyFunctions) {
      assert.equal(typeof commandPolicy[functionName], 'function', `${functionName} must be exposed`)
    }

    const reservation = commandPolicy.transitionMmoommGateTransfer(commandPolicy.createMmoommGateTransferState(), {
      type: 'reserve',
      transferId: 'transfer-1',
      actorUserId: 'user-1',
      ship: { shipId: 'ship-1', ownerUserId: 'user-1', worldId: 'world-a' },
      sourceWorldId: 'world-a',
      sourceGate: { gateId: 'gate-a', worldId: 'world-a' },
      destinationWorldId: 'world-b',
      destinationGate: { gateId: 'gate-b', worldId: 'world-b' },
      nowMs: 100
    })
    assert.equal(reservation.ok, true)
    assert.equal(reservation.transfer.status, 'reserved')
    assert.equal(reservation.hostCommands[0].type, 'compare_and_set_transfer')

    const acquisition = commandPolicy.transitionMmoommControllerLease(
      commandPolicy.createMmoommControllerLeaseState({ shipId: 'ship-1', ownerUserId: 'user-1' }),
      {
        type: 'acquire',
        ship: { shipId: 'ship-1', ownerUserId: 'user-1' },
        actorUserId: 'user-1',
        controllerId: 'controller-1',
        nowMs: 100,
        leaseDurationMs: 1000
      }
    )
    assert.equal(acquisition.ok, true)
    assert.equal(acquisition.state.fencingToken, 1)
    assert.equal(acquisition.lease.controllerId, 'controller-1')
    assert.equal(acquisition.hostCommands[0].type, 'compare_and_set_controller_lease')
    assert.equal(
      commandPolicy.authorizeMmoommControllerWrite(acquisition.state, {
        ship: { shipId: 'ship-1', ownerUserId: 'user-1' },
        actorUserId: 'user-1',
        controllerId: 'controller-1',
        fencingToken: 1,
        nowMs: 101
      }).ok,
      true
    )
  }
})
