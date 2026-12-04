import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createProductRuntimeAdapter as createEsmAdapter } from '../../adapter.mjs'

const require = createRequire(import.meta.url)
const { createProductRuntimeAdapter: createCjsAdapter } = require('../../adapter.cjs')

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
