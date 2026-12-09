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
import type { createMmoommOnboardingState, mmoommOnboardingStateSchema, transitionMmoommOnboarding } from '../onboardingPolicy'
import type { createMmoommLogisticsState, mmoommLogisticsStateSchema, transitionMmoommLogisticsShipment } from '../logisticsPolicy'
import type { createMmoommOrganizationState, transitionMmoommOrganizationState } from '../organizationPolicy'
import type { transitionMmoommMissionProgression } from '../missionProgressionPolicy'
import type {
  RemoteFactoryAdvanceInput,
  RemoteFactoryCreateInput,
  RemoteFactoryOperationInput,
  RemoteFactoryPolicyResult,
  RemoteFactoryCreateResult,
  RemoteFactoryState,
  remoteFactoryConfigSchema,
  remoteFactoryStateSchema
} from '../remoteFactoryPolicy'

interface RemoteFactoryPolicy {
  createRemoteFactoryState(input: RemoteFactoryCreateInput): RemoteFactoryCreateResult
  advanceRemoteFactory(state: RemoteFactoryState, input: RemoteFactoryAdvanceInput): RemoteFactoryPolicyResult
  applyRemoteFactoryOperation(state: RemoteFactoryState, input: RemoteFactoryOperationInput): RemoteFactoryPolicyResult
  parseRemoteFactoryConfig(input: unknown): ReturnType<typeof remoteFactoryConfigSchema.safeParse>
  parseRemoteFactoryState(input: unknown): ReturnType<typeof remoteFactoryStateSchema.safeParse>
}

interface RuntimeAdapter {
  policyVersion: number
  normalizePlayCanvasRuntimeManifestMetadata(metadata: unknown): Record<string, unknown> | undefined
  resolveRuntimeSceneConfig(metadata: unknown): unknown
  resolveRoomIdentityConfiguration(productConfiguration: unknown): unknown
  createRoomPolicy(context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities): PlayCanvasRuntimeRoomPolicy
  createMmoommCommandPolicy(): RemoteFactoryPolicy & {
    createMmoommOnboardingState: typeof createMmoommOnboardingState
    transitionMmoommOnboarding: typeof transitionMmoommOnboarding
    parseMmoommOnboardingState: typeof mmoommOnboardingStateSchema.safeParse
    createMmoommLogisticsState: typeof createMmoommLogisticsState
    transitionMmoommLogisticsShipment: typeof transitionMmoommLogisticsShipment
    parseMmoommLogisticsState: typeof mmoommLogisticsStateSchema.safeParse
    createMmoommOrganizationState: typeof createMmoommOrganizationState
    transitionMmoommOrganizationState: typeof transitionMmoommOrganizationState
    transitionMmoommMissionProgression: typeof transitionMmoommMissionProgression
  }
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
  it('exposes the exact remote factory policy functions through the frozen trusted command policy in ESM and CJS', async () => {
    const esmModule: unknown = await import(pathToFileURL(esmAdapterPath).href)
    const cjsModule: unknown = requireFromTest(cjsAdapterPath)
    const modules = [esmModule, cjsModule] as AdapterModule[]
    const factoryId = '019f47f2-5c42-7c9a-8f11-000000000001'
    const ownerUserId = '019f47f2-5c42-7c9a-8f11-000000000002'
    const input: RemoteFactoryCreateInput = {
      factoryId,
      ownerUserId,
      location: { worldCode: 'SOL', planetCode: 'MARS', mode: 'orbital' },
      config: {
        recipe: {
          inputPerCycle: { ore: 1 },
          outputResourceId: 'alloy',
          outputUnitsPerCycle: 1,
          powerPerCycle: 1,
          fuelPerCycle: 1,
          productionCyclesPerHour: 3_600
        },
        limits: {
          inputBufferCapacityUnits: 10,
          powerCapacityUnits: 10,
          fuelCapacityUnits: 10,
          outputBufferCapacityUnits: 10,
          maxQueuedCycles: 10,
          maxOfflineProgressMs: 60_000
        }
      },
      initialResources: { ore: 3 },
      initialPowerUnits: 3,
      initialFuelUnits: 3,
      nowMs: 1_000
    }
    const policies = modules.map((module) => module.createProductRuntimeAdapter().createMmoommCommandPolicy())

    for (const policy of policies) {
      expect(Object.isFrozen(policy)).toBe(true)
      expect(typeof policy.createRemoteFactoryState).toBe('function')
      expect(typeof policy.advanceRemoteFactory).toBe('function')
      expect(typeof policy.applyRemoteFactoryOperation).toBe('function')
      expect(typeof policy.parseRemoteFactoryConfig).toBe('function')
      expect(typeof policy.parseRemoteFactoryState).toBe('function')
      expect(typeof policy.createMmoommOnboardingState).toBe('function')
      expect(typeof policy.transitionMmoommOnboarding).toBe('function')
      expect(typeof policy.parseMmoommOnboardingState).toBe('function')
      expect(typeof policy.createMmoommLogisticsState).toBe('function')
      expect(typeof policy.transitionMmoommLogisticsShipment).toBe('function')
      expect(typeof policy.parseMmoommLogisticsState).toBe('function')
      expect(typeof policy.createMmoommOrganizationState).toBe('function')
      expect(typeof policy.transitionMmoommOrganizationState).toBe('function')
      expect(typeof policy.transitionMmoommMissionProgression).toBe('function')
    }

    const onboarding = policies[0]!.createMmoommOnboardingState({ ownerUserId })
    expect(policies[1]!.createMmoommOnboardingState({ ownerUserId })).toEqual(onboarding)
    expect(policies[0]!.parseMmoommOnboardingState(onboarding).success).toBe(true)
    const logisticsSnapshot = {
      ownerUserId,
      sourceLocationId: '019f47f2-5c42-7c9a-8f11-000000000004',
      carrierId: '019f47f2-5c42-7c9a-8f11-000000000005',
      carrierCapacityUnits: 100,
      itemCatalog: [{ itemId: 'ore', unitId: 'kg', capacityUnitsPerUnit: 1 }],
      inventory: [{ itemId: 'ore', unitId: 'kg', quantity: 10 }]
    }
    const logistics = policies[0]!.createMmoommLogisticsState(logisticsSnapshot)
    expect(policies[1]!.createMmoommLogisticsState(logisticsSnapshot)).toEqual(logistics)
    expect(logistics.ok).toBe(true)
    if (!logistics.ok) throw new Error('The adapter must create valid logistics state.')
    expect(policies[0]!.parseMmoommLogisticsState(logistics.state).success).toBe(true)

    const organizationInput = {
      organizationId: '019f47f2-5c42-7c9a-8f11-000000000101',
      ownerUserId,
      ownerMembershipId: '019f47f2-5c42-7c9a-8f11-000000000102',
      name: 'Orbital Union',
      description: 'Shared operations',
      nowMs: 1_800_000_000_000,
      storageCapacityUnits: 20,
      maximumStorageCapacityUnits: 100,
      maximumMembers: 10,
      maximumPendingInvitations: 10,
      invitationLifetimeMs: 7 * 24 * 60 * 60 * 1000
    }
    const organizations = policies.map((policy) => policy.createMmoommOrganizationState(organizationInput))
    expect(organizations[0]).toEqual(organizations[1])
    expect(organizations[0]).toMatchObject({ ok: true, snapshot: { name: 'Orbital Union', members: [{ role: 'owner' }] } })
    if (!organizations[0].ok) throw new Error('The adapter must create valid organization state.')
    const organizationInvite = {
      snapshot: organizations[0].snapshot,
      command: {
        type: 'invite',
        actorUserId: ownerUserId,
        expectedRevision: organizations[0].snapshot.revision,
        invitationId: '019f47f2-5c42-7c9a-8f11-000000000103',
        invitedUserId: '019f47f2-5c42-7c9a-8f11-000000000104',
        role: 'member',
        nowMs: organizationInput.nowMs,
        expiresAtMs: organizationInput.nowMs + 60_000
      }
    }
    const invitedOrganizations = policies.map((policy) => policy.transitionMmoommOrganizationState(organizationInvite))
    expect(invitedOrganizations[0]).toEqual(invitedOrganizations[1])
    expect(invitedOrganizations[0]).toMatchObject({ ok: true, snapshot: { revision: 1, invitations: [{ status: 'pending' }] } })

    const created = policies.map((policy) => policy.createRemoteFactoryState(input))
    expect(created[0]).toEqual(created[1])
    expect(created[0].ok).toBe(true)
    if (!created[0].ok || !created[1].ok) throw new Error('The adapter must create valid remote factory state.')
    for (const policy of policies) {
      expect(policy.parseRemoteFactoryConfig(input.config).success).toBe(true)
      expect(policy.parseRemoteFactoryConfig({ ...input.config, unexpected: true }).success).toBe(false)
      expect(policy.parseRemoteFactoryState(created[0].state).success).toBe(true)
      expect(policy.parseRemoteFactoryState({ ...created[0].state, unexpected: true }).success).toBe(false)
    }

    const operation: RemoteFactoryOperationInput = {
      operation: {
        type: 'enqueue',
        operationId: '019f47f2-5c42-7c9a-8f11-000000000003',
        factoryId,
        expectedRevision: created[0].state.revision,
        nowMs: created[0].state.lastAdvancedAtMs,
        cycles: 1
      },
      authorization: { factoryId, role: 'owner' }
    }
    const applied = policies.map((policy) => policy.applyRemoteFactoryOperation(created[0].state, operation))
    expect(applied[0]).toEqual(applied[1])
    expect(applied[0]).toMatchObject({ ok: true, code: 'APPLIED', state: { queuedCycles: 1 } })

    const advanceInput: RemoteFactoryAdvanceInput = {
      expectedRevision: created[0].state.revision,
      nowMs: created[0].state.lastAdvancedAtMs + 1
    }
    const advanced = policies.map((policy) => policy.advanceRemoteFactory(created[0].state, advanceInput))
    expect(advanced[0]).toEqual(advanced[1])
    expect(advanced[0]).toMatchObject({ ok: true, code: 'NO_CHANGE', changed: false })
  })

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
