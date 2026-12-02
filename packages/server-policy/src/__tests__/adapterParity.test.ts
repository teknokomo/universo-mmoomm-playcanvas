import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { MmoommRoomMovementPrimitives, MmoommServerRoomPolicy, MmoommServerRoomPolicyOptions } from '../roomPolicy'

interface RuntimeAdapter {
  policyVersion: number
  normalizePlayCanvasRuntimeManifestMetadata(metadata: unknown): Record<string, unknown> | undefined
  createRoomPolicy(context: {
    roomOptions: MmoommServerRoomPolicyOptions
    schemaClasses: { Vector3State: new () => object; ShipState: new () => object; FixedTickSceneState: new () => object }
    movementPrimitives: MmoommRoomMovementPrimitives
  }): MmoommServerRoomPolicy
}

interface AdapterModule {
  createProductRuntimeAdapter(): RuntimeAdapter
}

const options: MmoommServerRoomPolicyOptions = {
  roomConfigHash: 'room-hash',
  productVersion: '0.1.0',
  protocolVersion: 1,
  schemaFingerprint: 'mmoomm:schema-v1',
  initialPosition: { x: 0, y: 0, z: 0 },
  targetObjects: {},
  guardBoxes: [],
  occupiedSpheres: [],
  controlledHalfExtents: { x: 6, y: 2, z: 2 },
  spawnSafetyMargin: 8,
  spawnMaxAttempts: 64,
  spawnRingSpacing: 24,
  cruiseSpeed: 36,
  acceleration: 48,
  deceleration: 48,
  arrivalRadius: 0.5
}

const movementPrimitives: MmoommRoomMovementPrimitives = {
  applyMoveToPointIntent: (state, target) => ({ ...state, target }),
  applyStopIntent: (state) => ({ ...state, target: null }),
  createStoppedMovementState: (position) => ({ position, velocity: { x: 0, y: 0, z: 0 }, target: null, speed: 0 }),
  findFreeSpawnPosition: ({ origin }) => origin,
  resolveSafeTargetOutsideGuards: (_from, target) => target,
  resolveSafeTargetOutsideOccupiedEntities: (_from, target) => target,
  stepFixedTickMovement: (state) => ({ state, arrived: false, blocked: false }),
  orientedBodyBoxesOverlap: () => false,
  resolveSweptOrientedBodyContact: () => null
}

const schemaClasses = {
  Vector3State: class {},
  ShipState: class {},
  FixedTickSceneState: class {}
}

const rootUrl = new URL('../../../../', import.meta.url)
const esmAdapterPath = fileURLToPath(new URL('adapter.mjs', rootUrl))
const cjsAdapterPath = fileURLToPath(new URL('adapter.cjs', rootUrl))
const requireFromTest = createRequire(import.meta.url)

describe('Product runtime adapter module parity', () => {
  it('keeps the trusted adapter ABI at v1 and exposes the v2 simulation policy in ESM and CJS', async () => {
    const esmModule: unknown = await import(pathToFileURL(esmAdapterPath).href)
    const cjsModule: unknown = requireFromTest(cjsAdapterPath)
    const modules = [esmModule, cjsModule] as AdapterModule[]
    const untrustedMetadata = {
      generatedFrom: 'playcanvasProjectStorageModel',
      sourceProjectChecksum: 'a'.repeat(64),
      accessToken: 'remove-me',
      provenance: { apiKey: 'remove-me' },
      mmoomm: {
        scene: { controlledObjectId: 'ship', nestedSecret: 'remove-me' },
        visualLab: {
          projectRole: 'visual-linkup-lab',
          variantCount: 1,
          objectTypes: ['ship'],
          objects: [
            {
              id: 'ship',
              name: 'Ship',
              variant: 'base',
              family: 'ship',
              objectType: 'ship',
              primitive: 'box',
              position: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 },
              coreOpacity: 1,
              glowColor: { r: 0, g: 0, b: 0 },
              glowOpacity: 1,
              shellScale: 1,
              secret: 'remove-me'
            }
          ],
          provenance: { apiKey: 'remove-me' }
        },
        provenance: { accessToken: 'remove-me' }
      }
    }
    const projections: Array<Record<string, unknown> | undefined> = []

    for (const module of modules) {
      const adapter = module.createProductRuntimeAdapter()
      expect(adapter.policyVersion).toBe(1)
      projections.push(adapter.normalizePlayCanvasRuntimeManifestMetadata(untrustedMetadata))
      const policy = adapter.createRoomPolicy({ roomOptions: options, schemaClasses, movementPrimitives })
      expect(policy.policyVersion).toBe(2)
      expect(policy.resolveSpawnPosition(new Map())).toEqual(options.initialPosition)
      expect(typeof policy.simulateTick).toBe('function')
    }

    expect(projections[0]).toEqual(projections[1])
    expect(projections[0]).toMatchObject({
      generatedFrom: 'playcanvasProjectStorageModel',
      sourceProjectChecksum: 'a'.repeat(64),
      mmoomm: {
        scene: { controlledObjectId: 'ship' },
        visualLab: { projectRole: 'visual-linkup-lab', variantCount: 1 }
      }
    })
    expect(JSON.stringify(projections[0])).not.toMatch(/remove-me/u)
  })
})
