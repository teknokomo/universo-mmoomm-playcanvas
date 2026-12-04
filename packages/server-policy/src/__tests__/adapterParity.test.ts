import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  MMOOMM_PRODUCT_ID,
  MMOOMM_PRODUCT_VERSION,
  MMOOMM_PROTOCOL_VERSION,
  MMOOMM_SCHEMA_FINGERPRINT
} from '@teknokomo/mmoomm-contracts/colyseus'
import type { PlayCanvasRuntimeRoomCapabilities, PlayCanvasRuntimeRoomContext, PlayCanvasRuntimeRoomPolicy } from '../roomPolicy'

interface RuntimeAdapter {
  policyVersion: number
  normalizePlayCanvasRuntimeManifestMetadata(metadata: unknown): Record<string, unknown> | undefined
  resolveRuntimeSceneConfig(metadata: unknown): unknown
  resolveRoomIdentityConfiguration(productConfiguration: unknown): unknown
  createRoomPolicy(context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities): PlayCanvasRuntimeRoomPolicy
}

interface AdapterModule {
  createProductRuntimeAdapter(): RuntimeAdapter
}

const context: PlayCanvasRuntimeRoomContext = {
  applicationId: 'app-1',
  scopeId: 'scope-1',
  accessMode: 'member',
  publicationId: null,
  workspaceId: null,
  roomConfigHash: 'room-hash',
  productId: MMOOMM_PRODUCT_ID,
  productVersion: MMOOMM_PRODUCT_VERSION,
  protocolVersion: MMOOMM_PROTOCOL_VERSION,
  schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT,
  scene: { objects: [] },
  productConfiguration: {}
}

class SchemaBase {}
class MapSchemaBase extends Map<string, unknown> {}
const capabilities: PlayCanvasRuntimeRoomCapabilities = {
  createUuidV7: () => '019ccefc-2f7b-7b36-82f4-85cdb1312201',
  now: () => 1000,
  schema: { SchemaBase, MapSchemaBase, defineTypes: () => undefined },
  setState: () => undefined,
  allowReconnection: async () => undefined,
  broadcast: () => undefined
}

const rootUrl = new URL('../../../../', import.meta.url)
const esmAdapterPath = fileURLToPath(new URL('adapter.mjs', rootUrl))
const cjsAdapterPath = fileURLToPath(new URL('adapter.cjs', rootUrl))
const requireFromTest = createRequire(import.meta.url)

describe('Product runtime adapter module parity', () => {
  it('keeps the trusted adapter ABI at v1 and creates the neutral policy in ESM and CJS', async () => {
    const esmModule: unknown = await import(pathToFileURL(esmAdapterPath).href)
    const cjsModule: unknown = requireFromTest(cjsAdapterPath)
    const modules = [esmModule, cjsModule] as AdapterModule[]
    const untrustedMetadata = {
      productId: 'universo-mmoomm',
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
    const sceneMetadata = {
      productId: 'universo-mmoomm',
      generatedFrom: 'playcanvasProjectStorageModel',
      sourceProjectChecksum: 'a'.repeat(64),
      accessToken: 'remove-me',
      provenance: { apiKey: 'remove-me' },
      mmoomm: {
        scene: {
          objects: [
            {
              id: 'ship',
              role: 'mesh',
              position: { x: 1, y: 2, z: 3 },
              scale: { x: 1, y: 1, z: 1 },
              selectable: true,
              guard: false
            }
          ],
          controlledObjectId: 'ship',
          targetObjectId: 'station',
          privateData: { token: 'remove-me' }
        },
        privateData: 'remove-me'
      }
    }
    const malformedSceneMetadata = {
      productId: 'universo-mmoomm',
      mmoomm: { scene: { controlledObjectId: 42 } }
    }
    const projections: Array<Record<string, unknown> | undefined> = []
    const sceneProjections: unknown[] = []
    const identityProjections: unknown[] = []
    const productConfiguration = {
      manifestMetadata: { productId: 'universo-mmoomm', stableSetting: 'same' },
      serverRoomOptions: { cruiseSpeed: 36, occupiedSpheres: [{ position: { x: 1, y: 2, z: 3 } }], spawnRingSpacing: 24 }
    }

    for (const module of modules) {
      const adapter = module.createProductRuntimeAdapter()
      expect(adapter.policyVersion).toBe(1)
      projections.push(adapter.normalizePlayCanvasRuntimeManifestMetadata(untrustedMetadata))
      sceneProjections.push(adapter.resolveRuntimeSceneConfig(sceneMetadata))
      identityProjections.push(adapter.resolveRoomIdentityConfiguration(productConfiguration))
      expect(adapter.resolveRuntimeSceneConfig({ ...sceneMetadata, productId: undefined })).toBeUndefined()
      expect(adapter.resolveRuntimeSceneConfig({ ...sceneMetadata, productId: 'another-product' })).toBeUndefined()
      expect(adapter.resolveRuntimeSceneConfig(malformedSceneMetadata)).toBeUndefined()
      let assigned: unknown
      const localCapabilities = {
        ...capabilities,
        setState: (state: object) => {
          assigned = state
        }
      }
      const policy = adapter.createRoomPolicy(context, localCapabilities)
      expect(policy.policyVersion).toBe(1)
      policy.onCreate()
      expect(assigned).toBeInstanceOf(SchemaBase)
      const pilot = {
        sessionId: 'adapter-session',
        userId: 'adapter-user',
        displayName: 'Adapter',
        canControl: true,
        send: () => undefined
      }
      expect(policy.onJoin(pilot)).toBe(true)
      policy.onMessage(pilot, 'identify_local_ship', null)
      policy.onTick(50)
      expect(policy.resolveParticipantContext('adapter-user')).toEqual({ position: { x: 0, y: 0, z: 0 }, stations: [] })
      policy.onDispose()
    }

    expect(projections[0]).toEqual(projections[1])
    expect(projections[0]).toMatchObject({
      productId: 'universo-mmoomm',
      generatedFrom: 'playcanvasProjectStorageModel',
      sourceProjectChecksum: 'a'.repeat(64),
      mmoomm: {
        scene: { controlledObjectId: 'ship' },
        visualLab: { projectRole: 'visual-linkup-lab', variantCount: 1 }
      }
    })
    expect(JSON.stringify(projections[0])).not.toMatch(/remove-me/u)

    expect(sceneProjections[0]).toEqual(sceneProjections[1])
    expect(sceneProjections[0]).toEqual({
      objects: [
        {
          id: 'ship',
          role: 'mesh',
          position: { x: 1, y: 2, z: 3 },
          scale: { x: 1, y: 1, z: 1 },
          selectable: true
        }
      ]
    })
    expect(JSON.stringify(sceneProjections[0])).not.toMatch(/guard|controlledObjectId|targetObjectId/u)
    expect(JSON.stringify(sceneProjections[0])).not.toMatch(/remove-me/u)

    expect(identityProjections[0]).toEqual(identityProjections[1])
    expect(identityProjections[0]).toEqual({
      manifestMetadata: { productId: 'universo-mmoomm', stableSetting: 'same' },
      serverRoomOptions: { cruiseSpeed: 36, spawnRingSpacing: 24 }
    })
    expect(productConfiguration.serverRoomOptions.occupiedSpheres).toHaveLength(1)
  })
})
