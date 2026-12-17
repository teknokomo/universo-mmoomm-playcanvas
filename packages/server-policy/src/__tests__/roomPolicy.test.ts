import { describe, expect, it, vi } from 'vitest'
import {
  MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE,
  MMOOMM_PRODUCT_ID,
  MMOOMM_PRODUCT_VERSION,
  MMOOMM_PROTOCOL_VERSION,
  MMOOMM_SCHEMA_FINGERPRINT
} from '@teknokomo/mmoomm-contracts/colyseus'
import {
  createMmoommRoomPolicy,
  type MmoommRoomState,
  type PlayCanvasRuntimeRoomCapabilities,
  type PlayCanvasRuntimeRoomClient,
  type PlayCanvasRuntimeRoomContext
} from '../roomPolicy'

class TestSchemaBase {}
class TestMapSchema extends Map<string, unknown> {}

type TestRoomPolicyContext = PlayCanvasRuntimeRoomContext

const createContext = (productConfiguration: unknown = {}, scopeId = 'opaque-source-scope'): TestRoomPolicyContext => ({
  applicationId: 'app-1',
  scopeId,
  accessMode: 'member',
  publicationId: 'publication-1',
  workspaceId: 'workspace-1',
  roomConfigHash: 'room-hash',
  productId: MMOOMM_PRODUCT_ID,
  productVersion: MMOOMM_PRODUCT_VERSION,
  protocolVersion: MMOOMM_PROTOCOL_VERSION,
  schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT,
  scene: {
    objects: [
      { id: 'ship', role: 'mesh', position: { x: 0, y: 0, z: 0 }, scale: { x: 12, y: 4, z: 4 } },
      { id: 'station', position: { x: 100, y: 0, z: 0 }, scale: { x: 12, y: 12, z: 12 } }
    ]
  },
  productConfiguration: {
    manifestMetadata: {
      productId: MMOOMM_PRODUCT_ID,
      mmoomm: {
        scene: {
          objects: [
            { id: 'ship', role: 'mesh', position: { x: 0, y: 0, z: 0 }, scale: { x: 12, y: 4, z: 4 } },
            { id: 'station', position: { x: 100, y: 0, z: 0 }, scale: { x: 12, y: 12, z: 12 }, guard: true }
          ],
          controlledObjectId: 'ship',
          targetObjectId: 'station'
        }
      }
    },
    ...(typeof productConfiguration === 'object' && productConfiguration !== null && !Array.isArray(productConfiguration)
      ? productConfiguration
      : {})
  }
})

const setup = (configuration: unknown = {}, scopeId = 'opaque-source-scope') => {
  let state!: MmoommRoomState
  let time = 1000
  let nextUuid = 0
  const schemaFields = new Map<new () => object, Record<string, unknown>>()
  const reconnectionWaiters: Array<{ client: PlayCanvasRuntimeRoomClient; resolve: () => void; reject: () => void }> = []
  const capabilities: PlayCanvasRuntimeRoomCapabilities = {
    createUuidV7: vi.fn(() => `019ccefc-2f7b-7b36-82f4-85cdb13122${String(++nextUuid).padStart(2, '0')}`),
    now: () => time,
    schema: {
      SchemaBase: TestSchemaBase,
      MapSchemaBase: TestMapSchema,
      defineTypes: (type, fields) => schemaFields.set(type as new () => object, fields)
    },
    setState: (value) => {
      state = value as MmoommRoomState
    },
    allowReconnection: vi.fn((client) => new Promise<void>((resolve, reject) => reconnectionWaiters.push({ client, resolve, reject }))),
    broadcast: vi.fn()
  }
  const policy = createMmoommRoomPolicy(createContext(configuration, scopeId), capabilities)
  const client = (
    sessionId: string,
    userId: string | null = 'user-a',
    canControl = true,
    displayName: string | null = 'Pilot'
  ): PlayCanvasRuntimeRoomClient => ({
    sessionId,
    userId,
    canControl,
    displayName,
    send: vi.fn()
  })
  return {
    policy,
    capabilities,
    schemaFields,
    reconnectionWaiters,
    client,
    get state() {
      return state
    },
    setTime: (value: number) => {
      time = value
    }
  }
}

const createNavigationTargetSetEvent = (aggregateId: string, overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  contractVersion: 1,
  operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320001',
  eventType: 'mmoomm.ship.navigation-target-set.v1',
  aggregateType: 'ship',
  aggregateId,
  occurredAt: '2026-12-05T12:00:00.000Z',
  payload: { target: { x: 40, y: 0, z: 0 } },
  ...overrides
})

const createLogisticsShipmentUpdatedEvent = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  contractVersion: 1,
  operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320021',
  eventType: 'mmoomm.logistics.shipment.updated',
  aggregateType: 'logistics_state',
  aggregateId: '019ccefc-2f7b-7b36-82f4-85cdb1320022',
  occurredAt: '2026-12-05T12:00:00.000Z',
  payload: {
    shipmentId: '019ccefc-2f7b-7b36-82f4-85cdb1320023',
    revision: 1,
    status: 'reserved'
  },
  ...overrides
})

const PERSISTED_SHIP_ID = '019ccefc-2f7b-7b36-82f4-85cdb1320003'
const SOURCE_WORLD_ID = '019ccefc-2f7b-7b36-82f4-85cdb1320006'
const DESTINATION_WORLD_ID = '019ccefc-2f7b-7b36-82f4-85cdb1320007'
const SOURCE_SCOPE_ID = 'opaque-source-scope'
const DESTINATION_SCOPE_ID = 'opaque-destination-scope'
const SOURCE_GATE_ID = '019ccefc-2f7b-7b36-82f4-85cdb1320008'
const DESTINATION_GATE_ID = '019ccefc-2f7b-7b36-82f4-85cdb1320009'
const GATE_TRANSFER_ID = '019ccefc-2f7b-7b36-82f4-85cdb1320010'
const CONTROL_CREDENTIAL = { controllerId: 'controller-a', fencingToken: 1 }

const createControllerLeaseEvent = (
  payloadOverrides: Record<string, unknown> = {},
  eventOverrides: Record<string, unknown> = {}
): Record<string, unknown> => ({
  contractVersion: 1,
  operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320002',
  eventType: 'mmoomm.controller-lease.changed',
  aggregateType: 'flight_ship',
  aggregateId: PERSISTED_SHIP_ID,
  occurredAt: '2026-12-05T12:00:00.000Z',
  payload: {
    shipId: PERSISTED_SHIP_ID,
    shipStateVersion: 1,
    ...CONTROL_CREDENTIAL,
    expiresAtMs: 16_000,
    integrityRevision: 0,
    integrity: 100_000,
    maxIntegrity: 100_000,
    disabled: false,
    position: { x: 24, y: 0, z: -12 },
    ...payloadOverrides
  },
  ...eventOverrides
})

const grantControlLease = (runtime: ReturnType<typeof setup>, trustedActorId = 'user-a'): void => {
  runtime.policy.onHostEvent(createControllerLeaseEvent(), trustedActorId)
}

const createShipIntegrityUpdatedEvent = (
  payloadOverrides: Record<string, unknown> = {},
  eventOverrides: Record<string, unknown> = {}
): Record<string, unknown> => ({
  contractVersion: 1,
  operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320030',
  eventType: 'mmoomm.ship-integrity.updated',
  aggregateType: 'flight_ship',
  aggregateId: PERSISTED_SHIP_ID,
  occurredAt: '2026-12-05T12:00:00.000Z',
  payload: {
    shipId: PERSISTED_SHIP_ID,
    revision: 2,
    integrity: 75_000,
    maxIntegrity: 100_000,
    disabled: false,
    shipStateVersion: 1,
    ...CONTROL_CREDENTIAL,
    expiresAtMs: 16_000,
    position: { x: 24, y: 0, z: -12 },
    ...payloadOverrides
  },
  ...eventOverrides
})

const createStructurePlacementUpdatedEvent = (
  placementOverrides: Record<string, unknown> = {},
  payloadOverrides: Record<string, unknown> = {},
  eventOverrides: Record<string, unknown> = {}
): Record<string, unknown> => ({
  contractVersion: 1,
  operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320040',
  eventType: 'mmoomm.structure-placement.updated',
  aggregateType: 'world',
  aggregateId: '019ccefc-2f7b-7b36-82f4-85cdb1320041',
  occurredAt: '2026-12-07T12:00:00.000Z',
  payload: {
    placement: {
      placementId: '019ccefc-2f7b-7b36-82f4-85cdb1320042',
      blueprintCode: 'orbital-fabricator',
      zoneCode: 'orbital-ring',
      position: { x: 12_000, y: 0, z: -25_000 },
      collisionRadiusMm: 25_000,
      placedAtMs: 1_796_644_800_000,
      ...placementOverrides
    },
    revision: 2,
    ...payloadOverrides
  },
  ...eventOverrides
})

const createGateTransferEvent = (
  status: 'reserved' | 'committed' | 'recovering' | 'arrived' | 'cancelled',
  eventOverrides: Record<string, unknown> = {},
  payloadOverrides: Record<string, unknown> = {}
): Record<string, unknown> => ({
  contractVersion: 1,
  operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320011',
  eventType: `mmoomm.gate-transfer.${status}`,
  aggregateType: 'flight_ship',
  aggregateId: PERSISTED_SHIP_ID,
  occurredAt: '2026-12-05T12:00:00.000Z',
  payload: {
    transferId: GATE_TRANSFER_ID,
    shipId: PERSISTED_SHIP_ID,
    sourceWorldId: SOURCE_WORLD_ID,
    sourceGateId: SOURCE_GATE_ID,
    destinationWorldId: DESTINATION_WORLD_ID,
    destinationGateId: DESTINATION_GATE_ID,
    shipStateVersion: 1,
    transferVersion: 1,
    status,
    shipWorldId: status === 'arrived' ? DESTINATION_WORLD_ID : SOURCE_WORLD_ID,
    positionX: status === 'arrived' ? 400 : 0,
    positionY: status === 'arrived' ? 12 : 0,
    positionZ: status === 'arrived' ? -100 : 0,
    ...(status === 'arrived' ? { controllerLeaseRevocation: { fencingToken: 2 } } : {}),
    ...payloadOverrides
  },
  ...eventOverrides
})

const controlledIntent = <T extends Record<string, unknown>>(intent: T): T & typeof CONTROL_CREDENTIAL => ({
  ...intent,
  ...CONTROL_CREDENTIAL
})

describe('MMOOMM neutral room policy', () => {
  it('rejects a context whose product identity or exact protocol fingerprint differs', () => {
    const runtime = setup()
    const context = createContext()
    expect(() => createMmoommRoomPolicy({ ...context, productId: 'another-product' }, runtime.capabilities)).toThrow(
      'MMOOMM_ROOM_POLICY_CONTEXT_INVALID'
    )
    expect(() => createMmoommRoomPolicy({ ...context, productVersion: '0.2.0' }, runtime.capabilities)).toThrow(
      'MMOOMM_ROOM_POLICY_CONTEXT_INVALID'
    )
    expect(() => createMmoommRoomPolicy({ ...context, protocolVersion: 1 }, runtime.capabilities)).toThrow(
      'MMOOMM_ROOM_POLICY_CONTEXT_INVALID'
    )
    expect(() => createMmoommRoomPolicy({ ...context, schemaFingerprint: 'other-schema' }, runtime.capabilities)).toThrow(
      'MMOOMM_ROOM_POLICY_CONTEXT_INVALID'
    )
    expect(() => createMmoommRoomPolicy({ ...context, scopeId: '' }, runtime.capabilities)).toThrow('MMOOMM_ROOM_POLICY_SCOPE_INVALID')
  })

  it('rejects an empty host scope instead of creating a shared fallback room', () => {
    const runtime = setup()
    const configHint = createContext({ serverRoomOptions: { scopeId: 'untrusted-config-scope' } }, '')
    expect(() => createMmoommRoomPolicy(configHint, runtime.capabilities)).toThrow('MMOOMM_ROOM_POLICY_SCOPE_INVALID')
  })

  it('fails closed when product metadata, generic scene objects, or room options are malformed', () => {
    const runtime = setup()
    expect(() =>
      createMmoommRoomPolicy(createContext({ manifestMetadata: { productId: 'another-product' } }), runtime.capabilities)
    ).toThrow('MMOOMM_ROOM_POLICY_METADATA_INVALID')
    expect(() =>
      createMmoommRoomPolicy({ ...createContext(), scene: { objects: [{ id: 'bad', position: {}, scale: {} }] } }, runtime.capabilities)
    ).toThrow('MMOOMM_ROOM_SCENE_INVALID')
    expect(() =>
      createMmoommRoomPolicy(createContext({ serverRoomOptions: { guardBoxes: [{ center: { x: 0, y: 0, z: 0 } }] } }), runtime.capabilities)
    ).toThrow('MMOOMM_ROOM_POLICY_OPTIONS_INVALID')
  })

  it('owns injected Schema state and preserves exact wire field order and types', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    expect(runtime.state).toBeInstanceOf(TestSchemaBase)
    const definitions = [...runtime.schemaFields.values()]
    expect(definitions).toEqual([
      { x: 'number', y: 'number', z: 'number' },
      {
        shipId: 'string',
        displayName: 'string',
        connected: 'boolean',
        currentCommand: 'string',
        currentCommandObjectId: 'string',
        lastProcessedInputSeq: 'number',
        lastServerTick: 'number',
        position: expect.any(Function),
        velocity: expect.any(Function),
        heading: expect.any(Function),
        target: expect.any(Function),
        hasTarget: 'boolean',
        speed: 'number'
      },
      { ships: { map: expect.any(Function) }, serverTick: 'number' }
    ])
    expect(definitions.map((definition) => Object.keys(definition))).toEqual([
      ['x', 'y', 'z'],
      [
        'shipId',
        'displayName',
        'connected',
        'currentCommand',
        'currentCommandObjectId',
        'lastProcessedInputSeq',
        'lastServerTick',
        'position',
        'velocity',
        'heading',
        'target',
        'hasTarget',
        'speed'
      ],
      ['ships', 'serverTick']
    ])
    expect(runtime.state.serverTick).toBe(0)
  })

  it('waits for a persisted host lease before publishing a shared ship and handles multiple sessions', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const first = runtime.client('session-1')
    const second = runtime.client('session-2', 'user-a', true, 'Second label')
    expect(runtime.policy.onJoin(first)).toBe(true)
    expect(runtime.policy.onJoin(second)).toBe(true)
    expect(runtime.capabilities.createUuidV7).not.toHaveBeenCalled()
    expect(runtime.state.ships.size).toBe(0)
    expect(first.send).not.toHaveBeenCalledWith('local_ship_assigned', expect.anything())
    expect(second.send).not.toHaveBeenCalledWith('local_ship_assigned', expect.anything())

    grantControlLease(runtime)

    expect(runtime.state.ships.size).toBe(1)
    const shipId = [...runtime.state.ships.keys()][0]
    expect(shipId).toBe(PERSISTED_SHIP_ID)
    expect(first.send).toHaveBeenCalledWith('local_ship_assigned', { shipId })
    expect(second.send).toHaveBeenCalledWith('local_ship_assigned', { shipId })
    expect(runtime.state.ships.get(shipId).displayName).toBe('Second label')
    runtime.policy.onLeave(first, true)
    expect(runtime.state.ships.size).toBe(1)
    runtime.policy.onLeave(first, true)
    runtime.policy.onLeave(second, true)
    expect(runtime.state.ships.size).toBe(0)
    runtime.policy.onDispose()
    runtime.policy.onDispose()
  })

  it('binds the owner runtime to the host-verified persistent ship ID and saved position', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-1')
    expect(runtime.policy.onJoin(pilot)).toBe(true)
    expect(runtime.state.ships.size).toBe(0)

    grantControlLease(runtime)

    expect(runtime.state.ships.size).toBe(1)
    const ship = runtime.state.ships.get(PERSISTED_SHIP_ID)
    expect(ship).toMatchObject({
      shipId: PERSISTED_SHIP_ID,
      position: { x: 24, y: 0, z: -12 },
      velocity: { x: 0, y: 0, z: 0 },
      currentCommand: 'stop'
    })
    expect(pilot.send).toHaveBeenCalledWith('local_ship_assigned', { shipId: PERSISTED_SHIP_ID })

    runtime.policy.onMessage(pilot, 'identify_local_ship', {})
    expect(pilot.send).toHaveBeenLastCalledWith('local_ship_assigned', { shipId: PERSISTED_SHIP_ID })
  })

  it('rejects spoofed identities and arbitrary forwarded host messages without changing room state', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-1')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    const spoof = { ...pilot, userId: 'other-user' }
    runtime.policy.onMessage(spoof, 'intent', { type: 'stop', seq: 1, userId: 'user-a', shipId })
    runtime.policy.onMessage(pilot, 'private_host_admin', { action: 'delete_all' })
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(0)
    expect(runtime.capabilities.broadcast).not.toHaveBeenCalled()
    expect(pilot.send).toHaveBeenCalledWith('local_ship_assigned', { shipId })
    runtime.policy.onMessage(pilot, 'identify_local_ship', { ignored: true })
    expect(pilot.send).toHaveBeenLastCalledWith('local_ship_assigned', { shipId })
  })

  it('validates intent shape, monotonic sequence windows, rate limits, and processes queued inputs on ticks', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-1')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', seq: 1, target: { x: 90, y: 0, z: 0 } }))
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'stop', seq: 1 }))
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'stop', seq: 34 }))
    runtime.policy.onMessage(pilot, 'intent', { type: 'stop', seq: 2, extra: true })
    runtime.policy.onTick(100)
    expect(runtime.state.serverTick).toBe(1)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')

    for (let index = 0; index < 30; index += 1) runtime.policy.onMessage(pilot, 'identify_local_ship', null)
    const sentBeforeLimit = (pilot.send as ReturnType<typeof vi.fn>).mock.calls.length
    runtime.policy.onMessage(pilot, 'identify_local_ship', null)
    expect((pilot.send as ReturnType<typeof vi.fn>).mock.calls.length).toBe(sentBeforeLimit)
    runtime.setTime(2000)
    runtime.policy.onMessage(pilot, 'identify_local_ship', null)
    expect((pilot.send as ReturnType<typeof vi.fn>).mock.calls.length).toBe(sentBeforeLimit + 1)
  })

  it('separates newly rehydrated active ships that share a persisted position and keeps them movable', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const ownerA = runtime.client('session-spawn-owner-a', 'user-a')
    const ownerB = runtime.client('session-spawn-owner-b', 'user-b')
    const sharedPosition = { x: -120, y: 0, z: 0 }
    runtime.policy.onHostEvent(createControllerLeaseEvent({ position: sharedPosition }), 'user-a')
    runtime.policy.onJoin(ownerB)

    const secondShipId = '019ccefc-2f7b-7b36-82f4-85cdb1320048'
    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        {
          shipId: secondShipId,
          position: sharedPosition,
          controllerId: 'controller-b',
          shipStateVersion: 1,
          fencingToken: 1
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320049', aggregateId: secondShipId }
      ),
      'user-b'
    )
    runtime.policy.onJoin(ownerA)

    const firstShip = runtime.state.ships.get(PERSISTED_SHIP_ID)
    const secondShip = runtime.state.ships.get(secondShipId)
    expect(firstShip).toBeDefined()
    expect(secondShip).toBeDefined()
    expect(firstShip?.position).toEqual(sharedPosition)
    expect(secondShip?.position).not.toEqual(sharedPosition)
    const separation = Math.hypot(
      firstShip!.position.x - secondShip!.position.x,
      firstShip!.position.y - secondShip!.position.y,
      firstShip!.position.z - secondShip!.position.z
    )
    expect(separation).toBeGreaterThan(20)

    runtime.policy.onMessage(ownerB, 'intent', {
      ...controlledIntent({
        type: 'move_to_point',
        target: { x: secondShip!.position.x + 120, y: 0, z: secondShip!.position.z },
        seq: 1
      }),
      controllerId: 'controller-b',
      fencingToken: 1
    })
    runtime.policy.onTick(100)

    expect(secondShip?.lastProcessedInputSeq).toBe(1)
    expect(secondShip?.position).not.toEqual({ ...sharedPosition })
  })

  it('fails closed without publishing a rehydrated ship when no safe spawn exists', () => {
    const runtime = setup({
      serverRoomOptions: {
        spawnMaxAttempts: 1,
        guardBoxes: [{ center: { x: 24, y: 0, z: -12 }, halfExtents: { x: 10_000, y: 10_000, z: 10_000 } }]
      }
    })
    runtime.policy.onCreate()

    expect(() => grantControlLease(runtime)).toThrow('MMOOMM_ROOM_SPAWN_UNAVAILABLE')
    expect(runtime.state.ships.size).toBe(0)
    expect(runtime.capabilities.broadcast).not.toHaveBeenCalled()
  })

  it('requires the live controller lease and exact fencing token for every movement write', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-lease-required')
    runtime.policy.onJoin(pilot)
    const move = (seq: number, credential: typeof CONTROL_CREDENTIAL) =>
      runtime.policy.onMessage(pilot, 'intent', {
        type: 'move_to_point',
        target: { x: 60, y: 0, z: 0 },
        seq,
        ...credential
      })

    move(1, CONTROL_CREDENTIAL)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    move(1, { controllerId: 'controller-b', fencingToken: 1 })
    move(1, { controllerId: CONTROL_CREDENTIAL.controllerId, fencingToken: 0 })
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(0)

    move(1, CONTROL_CREDENTIAL)
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)

    runtime.setTime(16_000)
    move(2, CONTROL_CREDENTIAL)
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)
  })

  it('confirms an applied active lease only to the owner and replays it for duplicate events and reconnects', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-lease-owner')
    const otherUser = runtime.client('session-lease-other-user', 'user-b')
    runtime.policy.onJoin(owner)
    runtime.policy.onJoin(otherUser)

    const event = createControllerLeaseEvent()
    runtime.policy.onHostEvent(event, 'user-a')
    const acknowledgement = {
      operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320002',
      shipId: PERSISTED_SHIP_ID,
      fencingToken: 1
    }
    expect(owner.send).toHaveBeenCalledWith(MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE, acknowledgement)
    expect(otherUser.send).not.toHaveBeenCalledWith(MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE, acknowledgement)

    runtime.policy.onHostEvent(event, 'user-a')
    const ownerAcknowledgements = (owner.send as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([messageType]) => messageType === MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE
    )
    expect(ownerAcknowledgements).toHaveLength(2)

    const reconnectedOwner = runtime.client('session-lease-owner-reconnected')
    expect(runtime.policy.onJoin(reconnectedOwner)).toBe(true)
    expect(reconnectedOwner.send).toHaveBeenCalledWith(MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE, acknowledgement)
  })

  it('keeps a host lease event applied when acknowledgement delivery fails', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-lease-ack-failure')
    runtime.policy.onJoin(owner)
    vi.spyOn(owner, 'send').mockImplementation((messageType) => {
      if (messageType === MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE) throw new Error('socket closed')
    })

    expect(() => grantControlLease(runtime)).not.toThrow()
    const shipId = [...runtime.state.ships.keys()][0]
    runtime.policy.onMessage(owner, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 60, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)
  })

  it('does not confirm a lease that has already expired before the room applies it', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-lease-expired-before-apply')
    runtime.policy.onJoin(owner)
    const event = createControllerLeaseEvent({ expiresAtMs: 900 }, { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320017' })

    runtime.policy.onHostEvent(event, 'user-a')
    expect(owner.send).not.toHaveBeenCalledWith(
      MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE,
      expect.objectContaining({ operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320017' })
    )
  })

  it('ignores a stale same-token lease renewal after a newer revoke', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-lease-version-order')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipStateVersion: 2, fencingToken: 1, expiresAtMs: 30_000 },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320013' }
      ),
      'user-a'
    )
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 60, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)

    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipStateVersion: 3, controllerId: null, fencingToken: 1, expiresAtMs: null },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320014' }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipStateVersion: 2, controllerId: 'controller-a', fencingToken: 1, expiresAtMs: 30_000 },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320015' }
      ),
      'user-a'
    )

    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 80, y: 0, z: 0 }, seq: 2 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)
    expect(pilot.send).not.toHaveBeenCalledWith(
      MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE,
      expect.objectContaining({ operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320015' })
    )
  })

  it('acknowledges a stale same-token renewal when newer room state already subsumes it', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-lease-renewal-subsumed')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)

    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipStateVersion: 3, fencingToken: 1, expiresAtMs: 45_000 },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320018' }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipStateVersion: 2, fencingToken: 1, expiresAtMs: 30_000 },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320019' }
      ),
      'user-a'
    )

    expect(pilot.send).toHaveBeenCalledWith(MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE, {
      operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320019',
      shipId: PERSISTED_SHIP_ID,
      fencingToken: 1
    })
  })

  it('requires a separate trusted actor for persisted host events and excludes it from the payload', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    runtime.policy.onJoin(runtime.client('session-trusted-host-event-actor'))

    const leaseEvent = createControllerLeaseEvent()
    expect(leaseEvent.payload).not.toHaveProperty('ownerUserId')
    expect(JSON.stringify(leaseEvent)).not.toContain('user-a')
    expect(() => runtime.policy.onHostEvent(leaseEvent)).toThrow('MMOOMM_HOST_EVENT_ACTOR_REQUIRED')
    expect(() => runtime.policy.onHostEvent(leaseEvent, '   ')).toThrow('MMOOMM_HOST_EVENT_ACTOR_REQUIRED')
    runtime.policy.onHostEvent(leaseEvent, 'user-a')
    expect(() => runtime.policy.onHostEvent(leaseEvent, 'user-b')).toThrow('MMOOMM_HOST_EVENT_IDEMPOTENCY_CONFLICT')

    const gateEvent = createGateTransferEvent(
      'reserved',
      { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320016' },
      { shipStateVersion: 2, transferVersion: 1 }
    )
    expect(gateEvent.payload).not.toHaveProperty('ownerUserId')
    expect(JSON.stringify(gateEvent)).not.toContain('user-a')
    expect(() => runtime.policy.onHostEvent(gateEvent)).toThrow('MMOOMM_HOST_EVENT_ACTOR_REQUIRED')
    runtime.policy.onHostEvent(gateEvent, 'user-a')

    const legacyPayloadEvent = createControllerLeaseEvent(
      { ownerUserId: 'user-a' },
      { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320017' }
    )
    expect(() => runtime.policy.onHostEvent(legacyPayloadEvent, 'user-a')).toThrow('MMOOMM_HOST_EVENT_INVALID')
  })

  it('delivers logistics updates only to sessions belonging to the receipt-authorized actor', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-logistics-owner')
    const ownerSecondary = runtime.client('session-logistics-owner-secondary')
    const otherUser = runtime.client('session-logistics-other-user', 'user-b')
    runtime.policy.onJoin(owner)
    runtime.policy.onJoin(ownerSecondary)
    runtime.policy.onJoin(otherUser)

    const event = createLogisticsShipmentUpdatedEvent()
    expect(event.payload).not.toHaveProperty('ownerUserId')
    expect(JSON.stringify(event)).not.toContain('user-a')
    expect(() => runtime.policy.onHostEvent(event)).toThrow('MMOOMM_HOST_EVENT_ACTOR_REQUIRED')
    runtime.policy.onHostEvent(event, 'user-a')

    const eventPayload = event.payload as { shipmentId: string; revision: number; status: string }
    const update = {
      operationId: event.operationId as string,
      shipmentId: eventPayload.shipmentId,
      revision: eventPayload.revision,
      status: eventPayload.status
    }
    expect(owner.send).toHaveBeenCalledWith('mmoomm_logistics_shipment_updated', update)
    expect(ownerSecondary.send).toHaveBeenCalledWith('mmoomm_logistics_shipment_updated', update)
    expect(otherUser.send).not.toHaveBeenCalledWith('mmoomm_logistics_shipment_updated', update)

    const malformed = createLogisticsShipmentUpdatedEvent({
      operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320024',
      payload: { ...eventPayload, actorId: 'user-a' }
    })
    expect(() => runtime.policy.onHostEvent(malformed, 'user-a')).toThrow('MMOOMM_HOST_EVENT_INVALID')
  })

  it('delivers sanitized ship-integrity updates only to active sessions authorized for the actor and ship', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-integrity-owner')
    const ownerSecondary = runtime.client('session-integrity-owner-secondary')
    const sameActorObserver = runtime.client('session-integrity-observer', 'user-a', false)
    const otherOwner = runtime.client('session-integrity-other-owner', 'user-b')
    runtime.policy.onJoin(owner)
    runtime.policy.onJoin(ownerSecondary)
    runtime.policy.onJoin(sameActorObserver)
    runtime.policy.onJoin(otherOwner)
    grantControlLease(runtime)

    const otherShipId = '019ccefc-2f7b-7b36-82f4-85cdb1320031'
    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipId: otherShipId },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320032', aggregateId: otherShipId }
      ),
      'user-b'
    )

    const event = createShipIntegrityUpdatedEvent()
    const message = {
      operationId: event.operationId,
      shipId: PERSISTED_SHIP_ID,
      revision: 2,
      integrity: 75_000,
      maxIntegrity: 100_000,
      disabled: false
    }
    expect(() => runtime.policy.onHostEvent(event)).toThrow('MMOOMM_HOST_EVENT_ACTOR_REQUIRED')
    runtime.policy.onHostEvent(event, 'user-a')

    expect(owner.send).toHaveBeenCalledWith('mmoomm_ship_integrity_updated', message)
    expect(ownerSecondary.send).toHaveBeenCalledWith('mmoomm_ship_integrity_updated', message)
    expect(sameActorObserver.send).not.toHaveBeenCalledWith('mmoomm_ship_integrity_updated', expect.anything())
    expect(otherOwner.send).not.toHaveBeenCalledWith('mmoomm_ship_integrity_updated', expect.anything())
    expect(message).not.toHaveProperty('occurredAt')
    expect(message).not.toHaveProperty('aggregateType')
    expect(() =>
      runtime.policy.onHostEvent(
        createShipIntegrityUpdatedEvent(
          { shipId: otherShipId },
          { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320033', aggregateId: otherShipId }
        ),
        'user-a'
      )
    ).toThrow('MMOOMM_HOST_EVENT_AGGREGATE_CONFLICT')
  })

  it('rehydrates persisted ship integrity before joining and blocks movement until repair', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    runtime.policy.onHostEvent(
      createControllerLeaseEvent({
        shipStateVersion: 2,
        integrityRevision: 4,
        integrity: 0,
        disabled: true
      }),
      'user-a'
    )

    const ship = runtime.state.ships.get(PERSISTED_SHIP_ID)
    expect(ship).toBeDefined()
    const pilot = runtime.client('session-disabled-ship-after-restart')
    expect(runtime.policy.onJoin(pilot)).toBe(true)
    expect(pilot.send).toHaveBeenCalledWith('local_ship_assigned', { shipId: PERSISTED_SHIP_ID })

    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 100, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(1000)
    expect(ship?.lastProcessedInputSeq).toBe(0)

    runtime.policy.onHostEvent(
      createShipIntegrityUpdatedEvent(
        {
          revision: 5,
          integrity: 100_000,
          disabled: false,
          shipStateVersion: 2
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320034' }
      ),
      'user-a'
    )
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 100, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(ship?.lastProcessedInputSeq).toBe(1)
    expect(ship?.position.x).toBeGreaterThan(24)

    const movingPosition = { ...ship!.position }
    runtime.policy.onHostEvent(
      createShipIntegrityUpdatedEvent(
        {
          revision: 6,
          integrity: 0,
          disabled: true,
          shipStateVersion: 2,
          position: movingPosition
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320035' }
      ),
      'user-a'
    )
    expect(ship?.currentCommand).toBe('stop')
    expect(ship?.speed).toBe(0)
    const disabledPosition = { ...ship!.position }
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 150, y: 0, z: 0 }, seq: 2 }))
    runtime.policy.onTick(1000)
    expect(ship?.position).toEqual(disabledPosition)
    expect(ship?.lastProcessedInputSeq).toBe(1)

    runtime.policy.onHostEvent(
      createShipIntegrityUpdatedEvent(
        {
          revision: 7,
          integrity: 50_000,
          disabled: false,
          shipStateVersion: 2,
          position: disabledPosition
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320036' }
      ),
      'user-a'
    )
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 150, y: 0, z: 0 }, seq: 2 }))
    runtime.policy.onTick(100)
    expect(ship?.lastProcessedInputSeq).toBe(2)
  })

  it('materializes the persisted starter ship from a revision-zero integrity snapshot', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-initial-ship-snapshot')
    expect(runtime.policy.onJoin(pilot)).toBe(true)
    expect(runtime.state.ships.size).toBe(0)

    runtime.policy.onHostEvent(
      createShipIntegrityUpdatedEvent({
        revision: 0,
        position: { x: 18, y: 3, z: -9 }
      }),
      'user-a'
    )

    expect(runtime.state.ships.size).toBe(1)
    expect(runtime.state.ships.get(PERSISTED_SHIP_ID)).toMatchObject({
      shipId: PERSISTED_SHIP_ID,
      position: { x: 18, y: 3, z: -9 }
    })
    expect(pilot.send).toHaveBeenCalledWith('local_ship_assigned', { shipId: PERSISTED_SHIP_ID })
  })

  it('rehydrates an arrived ship without restoring the revoked source-room control lease', () => {
    const runtime = setup({}, DESTINATION_SCOPE_ID)
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-destination-snapshot')
    expect(runtime.policy.onJoin(pilot)).toBe(true)

    runtime.policy.onHostEvent(
      createShipIntegrityUpdatedEvent(
        {
          revision: 2,
          integrity: 75_000,
          maxIntegrity: 100_000,
          disabled: false,
          shipStateVersion: 4,
          controllerId: null,
          fencingToken: 2,
          expiresAtMs: null,
          position: { x: 400, y: 12, z: -100 }
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320041' }
      ),
      'user-a'
    )

    expect(pilot.send).toHaveBeenCalledWith('local_ship_assigned', { shipId: PERSISTED_SHIP_ID })
    expect(runtime.state.ships.get(PERSISTED_SHIP_ID)?.position).toEqual({ x: 400, y: 12, z: -100 })
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 500, y: 12, z: -100 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(PERSISTED_SHIP_ID)?.lastProcessedInputSeq).toBe(0)
  })

  it('accepts the first controlled intent after a destination snapshot receives a fresh lease', () => {
    const runtime = setup({}, DESTINATION_SCOPE_ID)
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-destination-fresh-lease')
    expect(runtime.policy.onJoin(pilot)).toBe(true)

    runtime.policy.onHostEvent(
      createShipIntegrityUpdatedEvent(
        {
          revision: 2,
          integrity: 75_000,
          maxIntegrity: 100_000,
          disabled: false,
          shipStateVersion: 4,
          controllerId: null,
          fencingToken: 2,
          expiresAtMs: null,
          position: { x: 400, y: 12, z: -100 }
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320045' }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        {
          shipStateVersion: 5,
          controllerId: 'controller-b',
          fencingToken: 3,
          expiresAtMs: 20_000,
          position: { x: 400, y: 12, z: -100 }
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320046' }
      ),
      'user-a'
    )

    runtime.policy.onMessage(pilot, 'intent', {
      type: 'move_to_point',
      target: { x: 500, y: 12, z: -100 },
      seq: 1,
      controllerId: 'controller-b',
      fencingToken: 3
    })
    runtime.policy.onTick(100)

    expect(runtime.state.ships.get(PERSISTED_SHIP_ID)?.lastProcessedInputSeq).toBe(1)
  })

  it('rejects invalid ship-integrity aggregates, revisions, ranges, and extra payload fields', () => {
    const runtime = setup()
    runtime.policy.onCreate()

    const invalidEvents = [
      createShipIntegrityUpdatedEvent({}, { aggregateId: '019ccefc-2f7b-7b36-82f4-85cdb1320031' }),
      createShipIntegrityUpdatedEvent({ integrity: 100_001 }),
      createShipIntegrityUpdatedEvent({ integrity: 100_001, maxIntegrity: 100_000 }),
      createShipIntegrityUpdatedEvent({ integrity: 0, disabled: false }),
      createShipIntegrityUpdatedEvent({ ownerUserId: 'user-a' }),
      createShipIntegrityUpdatedEvent({}, { operationId: 'not-a-uuid-v7' })
    ]

    for (const event of invalidEvents) {
      expect(() => runtime.policy.onHostEvent(event, 'user-a')).toThrow('MMOOMM_HOST_EVENT_INVALID')
    }
  })

  it('makes duplicate ship-integrity operations idempotent and rejects conflicting reuse', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-integrity-idempotency')
    runtime.policy.onJoin(owner)
    grantControlLease(runtime)
    const event = createShipIntegrityUpdatedEvent()

    runtime.policy.onHostEvent(event, 'user-a')
    runtime.policy.onHostEvent(event, 'user-a')

    const integrityMessages = (owner.send as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([messageType]) => messageType === 'mmoomm_ship_integrity_updated'
    )
    expect(integrityMessages).toHaveLength(1)
    expect(() => runtime.policy.onHostEvent(createShipIntegrityUpdatedEvent({ integrity: 74_000 }), 'user-a')).toThrow(
      'MMOOMM_HOST_EVENT_IDEMPOTENCY_CONFLICT'
    )
    expect(
      (owner.send as ReturnType<typeof vi.fn>).mock.calls.filter(([messageType]) => messageType === 'mmoomm_ship_integrity_updated')
    ).toHaveLength(1)
  })

  it('delivers public structure placements only to active in-scope runtime-ship sessions', () => {
    const runtime = setup({}, SOURCE_SCOPE_ID)
    const otherScope = setup({}, DESTINATION_SCOPE_ID)
    runtime.policy.onCreate()
    otherScope.policy.onCreate()

    const owner = runtime.client('session-placement-owner')
    const peer = runtime.client('session-placement-peer', 'user-b')
    const unassigned = runtime.client('session-placement-unassigned', 'user-c', false)
    const otherScopeOwner = otherScope.client('session-placement-other-scope')
    runtime.policy.onJoin(owner)
    runtime.policy.onJoin(peer)
    runtime.policy.onJoin(unassigned)
    otherScope.policy.onJoin(otherScopeOwner)
    grantControlLease(runtime)
    const peerShipId = '019ccefc-2f7b-7b36-82f4-85cdb1320043'
    runtime.policy.onHostEvent(
      createControllerLeaseEvent({ shipId: peerShipId }, { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320044', aggregateId: peerShipId }),
      'user-b'
    )
    grantControlLease(otherScope)

    const event = createStructurePlacementUpdatedEvent()
    const message = {
      operationId: event.operationId,
      revision: 2,
      placement: {
        placementId: '019ccefc-2f7b-7b36-82f4-85cdb1320042',
        blueprintCode: 'orbital-fabricator',
        zoneCode: 'orbital-ring',
        position: { x: 12_000, y: 0, z: -25_000 },
        collisionRadiusMm: 25_000,
        placedAtMs: 1_796_644_800_000
      }
    }
    expect(JSON.stringify(event)).not.toContain('ownerUserId')
    expect(JSON.stringify(event)).not.toContain('runtimeScopeId')

    runtime.policy.onHostEvent(event)

    expect(owner.send).toHaveBeenCalledWith('mmoomm_structure_placement_updated', message)
    expect(peer.send).toHaveBeenCalledWith('mmoomm_structure_placement_updated', message)
    expect(unassigned.send).not.toHaveBeenCalledWith('mmoomm_structure_placement_updated', expect.anything())
    expect(otherScopeOwner.send).not.toHaveBeenCalledWith('mmoomm_structure_placement_updated', expect.anything())
    expect(message).not.toHaveProperty('ownerUserId')
    expect(message).not.toHaveProperty('trustedActorId')
    expect(message).not.toHaveProperty('runtimeScopeId')
  })

  it('deduplicates structure placement operation IDs and rejects conflicting reuse', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const owner = runtime.client('session-placement-idempotency')
    runtime.policy.onJoin(owner)
    grantControlLease(runtime)
    const event = createStructurePlacementUpdatedEvent()

    runtime.policy.onHostEvent(event)
    runtime.policy.onHostEvent(event)

    const placementMessages = (owner.send as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([messageType]) => messageType === 'mmoomm_structure_placement_updated'
    )
    expect(placementMessages).toHaveLength(1)
    expect(() => runtime.policy.onHostEvent(createStructurePlacementUpdatedEvent({ position: { x: 13_000, y: 0, z: -25_000 } }))).toThrow(
      'MMOOMM_HOST_EVENT_IDEMPOTENCY_CONFLICT'
    )
    expect(
      (owner.send as ReturnType<typeof vi.fn>).mock.calls.filter(([messageType]) => messageType === 'mmoomm_structure_placement_updated')
    ).toHaveLength(1)
  })

  it('rejects malformed or unbounded structure placement host events', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const invalidEvents = [
      createStructurePlacementUpdatedEvent({}, { revision: 0 }),
      createStructurePlacementUpdatedEvent({}, { revision: Number.MAX_SAFE_INTEGER + 1 }),
      createStructurePlacementUpdatedEvent({ placementId: 'not-a-uuid-v7' }),
      createStructurePlacementUpdatedEvent({ blueprintCode: 'Orbital-Fabricator' }),
      createStructurePlacementUpdatedEvent({ position: { x: 1.5, y: 0, z: 0 } }),
      createStructurePlacementUpdatedEvent({ position: { x: 1_000_000_001, y: 0, z: 0 } }),
      createStructurePlacementUpdatedEvent({ collisionRadiusMm: 0 }),
      createStructurePlacementUpdatedEvent({ collisionRadiusMm: 1_000_001 }),
      createStructurePlacementUpdatedEvent({ placedAtMs: -1 }),
      createStructurePlacementUpdatedEvent({ placedAtMs: Number.MAX_SAFE_INTEGER + 1 }),
      createStructurePlacementUpdatedEvent({}, {}, { aggregateId: 'not-a-uuid-v7' }),
      createStructurePlacementUpdatedEvent({}, { runtimeScopeId: SOURCE_SCOPE_ID }),
      createStructurePlacementUpdatedEvent({}, { actorUserId: 'private-actor' }),
      createStructurePlacementUpdatedEvent({ ownerUserId: 'private-owner' }),
      createStructurePlacementUpdatedEvent({}, {}, { operationId: 'not-a-uuid-v7' }),
      createStructurePlacementUpdatedEvent({}, {}, { aggregateType: 'flight_ship' })
    ]

    for (const event of invalidEvents) {
      expect(() => runtime.policy.onHostEvent(event)).toThrow('MMOOMM_HOST_EVENT_INVALID')
    }
  })

  it('ignores gate status events older than the persistent ship state version', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-version-order')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'reserved',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320013' },
        { shipStateVersion: 2, transferVersion: 1 }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'arrived',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320014' },
        { shipStateVersion: 3, transferVersion: 2 }
      ),
      'user-a'
    )
    expect(runtime.state.ships.has(shipId)).toBe(false)
    expect(pilot.send).toHaveBeenCalledWith('gate_transfer_handoff', { transferId: GATE_TRANSFER_ID })

    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'committed',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320015' },
        { shipStateVersion: 2, transferVersion: 3 }
      ),
      'user-a'
    )
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 500, y: 12, z: -100 }, seq: 1 }))
    runtime.policy.onTick(100)

    expect(runtime.state.ships.has(shipId)).toBe(false)
  })

  it('ignores duplicate gate status events with an already applied transfer version', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-duplicate-version')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'reserved',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320013' },
        { shipStateVersion: 2, transferVersion: 1 }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'arrived',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320014' },
        { shipStateVersion: 3, transferVersion: 2 }
      ),
      'user-a'
    )

    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'arrived',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320015' },
        { shipStateVersion: 3, transferVersion: 2, positionX: 999, positionY: 999, positionZ: 999 }
      ),
      'user-a'
    )

    expect(runtime.state.ships.has(shipId)).toBe(false)
    const handoffCalls = () =>
      (pilot.send as ReturnType<typeof vi.fn>).mock.calls.filter(([messageType]) => messageType === 'gate_transfer_handoff')
    expect(handoffCalls()).toHaveLength(2)

    runtime.policy.onMessage(pilot, 'gate_transfer_handoff_ack', { transferId: GATE_TRANSFER_ID })
    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'arrived',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320018' },
        { shipStateVersion: 3, transferVersion: 2, positionX: 999, positionY: 999, positionZ: 999 }
      ),
      'user-a'
    )
    expect(handoffCalls()).toHaveLength(2)
  })

  it('replays the pending handoff to a reconnected source session until acknowledged', async () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-handoff-reconnect')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const dropping = runtime.policy.onDrop(pilot)
    const reserveEvent = createGateTransferEvent(
      'reserved',
      { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320018' },
      { shipStateVersion: 2, transferVersion: 1 }
    )
    const arrivalEvent = createGateTransferEvent(
      'arrived',
      { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320019' },
      { shipStateVersion: 3, transferVersion: 2 }
    )
    runtime.policy.onHostEvent(reserveEvent, 'user-a')
    runtime.policy.onHostEvent(arrivalEvent, 'user-a')

    const reconnectedPilot = runtime.client('session-gate-handoff-reconnect')
    expect(runtime.policy.onReconnect(reconnectedPilot)).toBe(true)
    expect(reconnectedPilot.send).toHaveBeenCalledWith('gate_transfer_handoff', { transferId: GATE_TRANSFER_ID })
    runtime.policy.onMessage(reconnectedPilot, 'gate_transfer_handoff_ack', { transferId: GATE_TRANSFER_ID })
    const handoffsBeforeReplay = (reconnectedPilot.send as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([messageType]) => messageType === 'gate_transfer_handoff'
    ).length
    runtime.policy.onHostEvent(arrivalEvent, 'user-a')
    expect(
      (reconnectedPilot.send as ReturnType<typeof vi.fn>).mock.calls.filter(([messageType]) => messageType === 'gate_transfer_handoff')
    ).toHaveLength(handoffsBeforeReplay)

    runtime.reconnectionWaiters[0]?.resolve()
    await dropping
  })

  it('removes the arrived ship from source state and replays a scoped destination handoff', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-transfer')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const runtimeShipId = [...runtime.state.ships.keys()][0]

    const reserveEvent = createGateTransferEvent('reserved', {}, { shipStateVersion: 2, transferVersion: 1 })
    runtime.policy.onHostEvent(reserveEvent, 'user-a')
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 50, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(runtimeShipId).lastProcessedInputSeq).toBe(0)

    const arrivalEvent = createGateTransferEvent(
      'arrived',
      { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320012' },
      { shipStateVersion: 3, transferVersion: 2 }
    )
    runtime.policy.onHostEvent(arrivalEvent, 'user-a')
    expect(runtime.state.ships.has(runtimeShipId)).toBe(false)
    expect(runtime.state.ships.has(PERSISTED_SHIP_ID)).toBe(false)
    expect(runtime.state.ships.size).toBe(0)
    expect(pilot.send).toHaveBeenCalledWith('gate_transfer_handoff', { transferId: GATE_TRANSFER_ID })

    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 500, y: 12, z: -100 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.size).toBe(0)

    runtime.policy.onHostEvent(
      createControllerLeaseEvent(
        { shipStateVersion: 2, controllerId: 'controller-a', fencingToken: 1, expiresAtMs: 16_000 },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320021' }
      ),
      'user-a'
    )
    expect(() =>
      runtime.policy.onHostEvent(
        createControllerLeaseEvent(
          { shipStateVersion: 4, controllerId: 'controller-b', fencingToken: 2, expiresAtMs: 20_000 },
          { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320022' }
        ),
        'user-a'
      )
    ).toThrow('MMOOMM_HOST_EVENT_SCOPE_MISMATCH')

    runtime.policy.onHostEvent(arrivalEvent, 'user-a')
    expect(runtime.state.ships.size).toBe(0)

    runtime.policy.onMessage(pilot, 'gate_transfer_handoff_ack', { transferId: GATE_TRANSFER_ID })
    const destination = setup({}, DESTINATION_SCOPE_ID)
    destination.policy.onCreate()
    destination.policy.onJoin(destination.client('session-gate-destination'))
    destination.policy.onHostEvent(
      createControllerLeaseEvent(
        {
          shipStateVersion: 4,
          controllerId: 'controller-b',
          fencingToken: 3,
          expiresAtMs: 20_000,
          position: { x: 400, y: 12, z: -100 }
        },
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320023' }
      ),
      'user-a'
    )
    expect(destination.state.ships.has(PERSISTED_SHIP_ID)).toBe(true)
    expect(destination.state.ships.get(PERSISTED_SHIP_ID)?.position).toEqual({ x: 400, y: 12, z: -100 })
  })

  it('retains a gate handoff received after room restart until the owner joins and acknowledges it', () => {
    const restartedSource = setup()
    restartedSource.policy.onCreate()
    const arrivalEvent = createGateTransferEvent(
      'arrived',
      { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320037' },
      { shipStateVersion: 3, transferVersion: 2 }
    )

    restartedSource.policy.onHostEvent(arrivalEvent, 'user-a')
    expect(restartedSource.state.ships.size).toBe(0)

    const latePilot = restartedSource.client('session-gate-restarted-room')
    expect(restartedSource.policy.onJoin(latePilot)).toBe(true)
    expect(latePilot.send).toHaveBeenCalledWith('gate_transfer_handoff', { transferId: GATE_TRANSFER_ID })
    restartedSource.policy.onMessage(latePilot, 'gate_transfer_handoff_ack', { transferId: GATE_TRANSFER_ID })
    restartedSource.policy.onHostEvent(arrivalEvent, 'user-a')

    expect(
      (latePilot.send as ReturnType<typeof vi.fn>).mock.calls.filter(([messageType]) => messageType === 'gate_transfer_handoff')
    ).toHaveLength(1)
  })

  it('ignores stale integrity events after a recovered gate arrival instead of recreating the source ship', () => {
    const source = setup()
    source.policy.onCreate()
    source.policy.onHostEvent(
      createGateTransferEvent(
        'arrived',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320038' },
        { shipStateVersion: 3, transferVersion: 2 }
      ),
      'user-a'
    )

    source.policy.onHostEvent(
      createShipIntegrityUpdatedEvent({ shipStateVersion: 3 }, { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320039' }),
      'user-a'
    )

    expect(source.state.ships.has(PERSISTED_SHIP_ID)).toBe(false)
  })

  it('keeps the newer gate reservation when an older cancellation arrives out of order', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-gate-out-of-order')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const runtimeShipId = [...runtime.state.ships.keys()][0]
    const nextTransferId = '019ccefc-2f7b-7b36-82f4-85cdb1320016'

    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'reserved',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320017' },
        { shipStateVersion: 2, transferVersion: 1 }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'reserved',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320018' },
        { transferId: nextTransferId, shipStateVersion: 4, transferVersion: 1 }
      ),
      'user-a'
    )
    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'cancelled',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320019' },
        { shipStateVersion: 3, transferVersion: 2 }
      ),
      'user-a'
    )

    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 50, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(runtimeShipId).lastProcessedInputSeq).toBe(0)

    runtime.policy.onHostEvent(
      createGateTransferEvent(
        'arrived',
        { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320020' },
        { transferId: nextTransferId, shipStateVersion: 5, transferVersion: 2 }
      ),
      'user-a'
    )
    expect(runtime.state.ships.has(runtimeShipId)).toBe(false)
    expect(() =>
      runtime.policy.onHostEvent(
        createControllerLeaseEvent(
          { shipStateVersion: 6, controllerId: 'controller-b', fencingToken: 2, expiresAtMs: 20_000 },
          { operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320023' }
        ),
        'user-a'
      )
    ).toThrow('MMOOMM_HOST_EVENT_SCOPE_MISMATCH')
  })

  it('applies a validated host navigation-target event from an immutable snapshot without broadcasting it', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 10, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')

    runtime.policy.onHostEvent(createNavigationTargetSetEvent(shipId))

    const ship = runtime.state.ships.get(shipId)
    expect(ship.currentCommand).toBe('move_to_point')
    expect(ship.currentCommandObjectId).toBe('')
    expect(ship.hasTarget).toBe(true)
    expect(ship.target).toEqual({ x: 40, y: 0, z: 0 })
    expect(runtime.capabilities.broadcast).not.toHaveBeenCalled()

    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 40, y: 0, z: 0 })
  })

  it('ignores an older navigation event without overwriting the latest target or clearing queued input', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event-out-of-order')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onHostEvent(
      createNavigationTargetSetEvent(shipId, {
        occurredAt: '2026-12-05T12:00:02.000Z'
      })
    )
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 80, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onHostEvent(
      createNavigationTargetSetEvent(shipId, {
        operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320091',
        occurredAt: '2026-12-05T12:00:01.000Z',
        payload: { target: { x: 20, y: 0, z: 0 } }
      })
    )

    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 40, y: 0, z: 0 })
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(0)

    runtime.policy.onTick(100)

    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 80, y: 0, z: 0 })
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(1)
  })

  it('ignores navigation events with an equal timestamp as ambiguous ordering', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event-equal-time')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onHostEvent(createNavigationTargetSetEvent(shipId))
    runtime.policy.onHostEvent(
      createNavigationTargetSetEvent(shipId, {
        operationId: '019ccefc-2f7b-7b36-82f4-85cdb1320092',
        payload: { target: { x: 20, y: 0, z: 0 } }
      })
    )

    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 40, y: 0, z: 0 })
  })

  it('advances the input watermark when a host event cancels queued client intents', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event-cancel-queue')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    for (let seq = 1; seq <= 30; seq += 1) {
      runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: seq, y: 0, z: 0 }, seq }))
    }
    runtime.policy.onHostEvent(createNavigationTargetSetEvent(shipId))
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(30)
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 40, y: 0, z: 0 })

    runtime.setTime(2000)
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 60, y: 0, z: 0 }, seq: 31 }))
    runtime.policy.onTick(100)

    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(31)
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 60, y: 0, z: 0 })
  })

  it('treats a replayed operation as a no-op and rejects reuse with different event data', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event-replay')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    const event = createNavigationTargetSetEvent(shipId)

    runtime.policy.onHostEvent(event)
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 80, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 80, y: 0, z: 0 })

    runtime.policy.onHostEvent(event)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 80, y: 0, z: 0 })
    expect(() => runtime.policy.onHostEvent({ ...event, occurredAt: '2026-12-05T12:00:01.000Z' })).toThrow(
      'MMOOMM_HOST_EVENT_IDEMPOTENCY_CONFLICT'
    )
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
  })

  it('fails closed for unknown or malformed host events without exposing their payload', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event-invalid')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 70, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)

    expect(() => runtime.policy.onHostEvent(createNavigationTargetSetEvent(shipId, { eventType: 'mmoomm.ship.teleport.v1' }))).toThrow(
      'MMOOMM_HOST_EVENT_INVALID'
    )
    expect(() => runtime.policy.onHostEvent(createNavigationTargetSetEvent(shipId, { actorId: 'user-secret' }))).toThrow(
      'MMOOMM_HOST_EVENT_INVALID'
    )
    expect(() =>
      runtime.policy.onHostEvent(
        createNavigationTargetSetEvent(shipId, { payload: { target: { x: 1, y: 0, z: 0 }, credential: 'secret' } })
      )
    ).toThrow('MMOOMM_HOST_EVENT_INVALID')

    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 70, y: 0, z: 0 })
    expect(runtime.capabilities.broadcast).not.toHaveBeenCalled()
    expect(JSON.stringify(pilot.send.mock.calls)).not.toContain('secret')
  })

  it('does not let client onMessage invoke the server-only host-event path', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-host-event-client-boundary')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    const event = createNavigationTargetSetEvent(shipId)
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 65, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(100)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')

    runtime.policy.onMessage(pilot, 'host_event', event)
    runtime.policy.onMessage(pilot, 'mmoomm.ship.navigation-target-set.v1', event)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 65, y: 0, z: 0 })

    runtime.policy.onHostEvent(event)
    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target).toEqual({ x: 40, y: 0, z: 0 })
  })

  it('keeps product guard objects authoritative without adding guard fields to the shared scene', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-guard')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 120, y: 0, z: 0 }, seq: 1 }))
    for (let tick = 0; tick < 8; tick += 1) runtime.policy.onTick(1000)

    expect(runtime.state.ships.get(shipId).position.x).toBeLessThan(94)
  })

  it('reserves reconnecting ships for 30 seconds, rejects spoofed reconnection, and cleans expiry idempotently', async () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const first = runtime.client('session-1')
    const second = runtime.client('session-2')
    runtime.policy.onJoin(first)
    runtime.policy.onJoin(second)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    void runtime.policy.onDrop(first)
    await Promise.resolve()
    expect(runtime.capabilities.allowReconnection).toHaveBeenCalledWith(first, 30)
    expect(runtime.state.ships.get(shipId).connected).toBe(true)
    runtime.reconnectionWaiters[0].reject()
    await Promise.resolve()
    expect(runtime.state.ships.size).toBe(1)
    void runtime.policy.onDrop(second)
    await Promise.resolve()
    expect(runtime.state.ships.get(shipId).connected).toBe(false)
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(0)
    runtime.setTime(30_999)
    expect(runtime.policy.onReconnect({ ...second, userId: 'attacker' })).toBe(false)
    expect(runtime.policy.onReconnect(second)).toBe(true)
    expect(second.send).toHaveBeenCalledWith('local_ship_assigned', { shipId })
    expect(second.send).toHaveBeenLastCalledWith('runtime.host.controller-lease-applied', expect.objectContaining({ shipId }))
    expect(runtime.state.ships.get(shipId).connected).toBe(true)
    runtime.policy.onLeave(second, false)
    runtime.policy.onLeave(second, false)
    expect(runtime.state.ships.size).toBe(0)
  })

  it('rejects dropped and replaced client objects after reconnect', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const droppedClient = runtime.client('session-stale-message')
    runtime.policy.onJoin(droppedClient)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]

    void runtime.policy.onDrop(droppedClient)
    runtime.policy.onMessage(droppedClient, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 20, y: 0, z: 0 }, seq: 1 }))

    const reconnectedClient = { ...droppedClient, send: vi.fn() }
    expect(runtime.policy.onReconnect(reconnectedClient)).toBe(true)
    runtime.policy.onMessage(droppedClient, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 40, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onMessage(
      reconnectedClient,
      'intent',
      controlledIntent({ type: 'move_to_point', target: { x: 80, y: 0, z: 0 }, seq: 1 })
    )
    runtime.policy.onTick(100)

    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target.x).toBe(80)
  })

  it('expires a reconnect reservation and projects opaque economy participant context', async () => {
    const runtime = setup({ initialPosition: { x: 2, y: 3, z: 4 }, targetObjects: { station: { x: 100, y: 5, z: 0 } } })
    runtime.policy.onCreate()
    const pilot = runtime.client('session-expire')
    runtime.policy.onJoin(pilot)
    runtime.policy.onHostEvent(createControllerLeaseEvent({ position: { x: 2, y: 3, z: 4 } }), 'user-a')
    const shipId = [...runtime.state.ships.keys()][0]
    expect(runtime.policy.resolveParticipantContext('user-a')).toEqual({
      shipId,
      position: { x: 2, y: 3, z: 4 },
      stations: [{ id: 'station', position: { x: 100, y: 5, z: 0 } }]
    })
    void runtime.policy.onDrop(pilot)
    await Promise.resolve()
    runtime.setTime(31_001)
    expect(runtime.policy.onReconnect(pilot)).toBe(false)
    expect(runtime.policy.resolveParticipantContext('user-a')).toBeNull()
    expect(runtime.state.ships.has(shipId)).toBe(false)
    runtime.policy.onLeave(pilot, false)
    runtime.policy.onDispose()
  })

  it('reads flight tuning from product configuration, not the neutral scene projection', () => {
    const runtime = setup({
      serverRoomOptions: {
        cruiseSpeed: 12,
        acceleration: 1000,
        deceleration: 1000
      }
    })
    runtime.policy.onCreate()
    const pilot = runtime.client('session-tuning')
    runtime.policy.onJoin(pilot)
    grantControlLease(runtime)
    const shipId = [...runtime.state.ships.keys()][0]
    runtime.policy.onMessage(pilot, 'intent', controlledIntent({ type: 'move_to_point', target: { x: 500, y: 0, z: 0 }, seq: 1 }))
    runtime.policy.onTick(1000)

    expect(runtime.state.ships.get(shipId).speed).toBe(12)
  })
})
