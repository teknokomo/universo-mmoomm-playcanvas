import { describe, expect, it, vi } from 'vitest'
import {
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

const createContext = (productConfiguration: unknown = {}): PlayCanvasRuntimeRoomContext => ({
  applicationId: 'app-1',
  scopeId: 'scope-1',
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

const setup = (configuration: unknown = {}) => {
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
  const policy = createMmoommRoomPolicy(createContext(configuration), capabilities)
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
    expect(() => createMmoommRoomPolicy({ ...context, protocolVersion: 2 }, runtime.capabilities)).toThrow(
      'MMOOMM_ROOM_POLICY_CONTEXT_INVALID'
    )
    expect(() => createMmoommRoomPolicy({ ...context, schemaFingerprint: 'other-schema' }, runtime.capabilities)).toThrow(
      'MMOOMM_ROOM_POLICY_CONTEXT_INVALID'
    )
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

  it('spawns one UUIDv7 ship per user, handles multiple sessions, and keeps exact assignment messages', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const first = runtime.client('session-1')
    const second = runtime.client('session-2', 'user-a', true, 'Second label')
    expect(runtime.policy.onJoin(first)).toBe(true)
    expect(runtime.policy.onJoin(second)).toBe(true)
    expect(runtime.capabilities.createUuidV7).toHaveBeenCalledTimes(1)
    expect(runtime.state.ships.size).toBe(1)
    const shipId = [...runtime.state.ships.keys()][0]
    expect(shipId).toMatch(/^ship:019ccefc-2f7b-7b36-82f4-85cdb1312201$/u)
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

  it('rejects spoofed identities and arbitrary forwarded host messages without changing room state', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-1')
    runtime.policy.onJoin(pilot)
    const shipId = [...runtime.state.ships.keys()][0]
    const spoof = { ...pilot, userId: 'other-user' }
    runtime.policy.onMessage(spoof, 'intent', { type: 'stop', seq: 1, userId: 'user-a', shipId })
    runtime.policy.onMessage(pilot, 'private_host_admin', { action: 'delete_all' })
    expect(runtime.state.ships.get(shipId).lastProcessedInputSeq).toBe(0)
    expect(runtime.capabilities.broadcast).not.toHaveBeenCalled()
    expect(pilot.send).toHaveBeenCalledTimes(1)
    runtime.policy.onMessage(pilot, 'identify_local_ship', { ignored: true })
    expect(pilot.send).toHaveBeenLastCalledWith('local_ship_assigned', { shipId })
  })

  it('validates intent shape, monotonic sequence windows, rate limits, and processes queued inputs on ticks', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-1')
    runtime.policy.onJoin(pilot)
    const shipId = [...runtime.state.ships.keys()][0]
    runtime.policy.onMessage(pilot, 'intent', { type: 'move_to_point', seq: 1, target: { x: 90, y: 0, z: 0 } })
    runtime.policy.onMessage(pilot, 'intent', { type: 'stop', seq: 1 })
    runtime.policy.onMessage(pilot, 'intent', { type: 'stop', seq: 34 })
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

  it('keeps product guard objects authoritative without adding guard fields to the shared scene', () => {
    const runtime = setup()
    runtime.policy.onCreate()
    const pilot = runtime.client('session-guard')
    runtime.policy.onJoin(pilot)
    const shipId = [...runtime.state.ships.keys()][0]

    runtime.policy.onMessage(pilot, 'intent', { type: 'move_to_point', target: { x: 120, y: 0, z: 0 }, seq: 1 })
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
    expect(second.send).toHaveBeenLastCalledWith('local_ship_assigned', { shipId })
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
    const shipId = [...runtime.state.ships.keys()][0]

    void runtime.policy.onDrop(droppedClient)
    runtime.policy.onMessage(droppedClient, 'intent', { type: 'move_to_point', target: { x: 20, y: 0, z: 0 }, seq: 1 })

    const reconnectedClient = { ...droppedClient, send: vi.fn() }
    expect(runtime.policy.onReconnect(reconnectedClient)).toBe(true)
    runtime.policy.onMessage(droppedClient, 'intent', { type: 'move_to_point', target: { x: 40, y: 0, z: 0 }, seq: 1 })
    runtime.policy.onMessage(reconnectedClient, 'intent', { type: 'move_to_point', target: { x: 80, y: 0, z: 0 }, seq: 1 })
    runtime.policy.onTick(100)

    expect(runtime.state.ships.get(shipId).currentCommand).toBe('move_to_point')
    expect(runtime.state.ships.get(shipId).target.x).toBe(80)
  })

  it('expires a reconnect reservation and projects opaque economy participant context', async () => {
    const runtime = setup({ initialPosition: { x: 2, y: 3, z: 4 }, targetObjects: { station: { x: 100, y: 5, z: 0 } } })
    runtime.policy.onCreate()
    const pilot = runtime.client('session-expire')
    runtime.policy.onJoin(pilot)
    const shipId = [...runtime.state.ships.keys()][0]
    expect(runtime.policy.resolveParticipantContext('user-a')).toEqual({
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
    const shipId = [...runtime.state.ships.keys()][0]
    runtime.policy.onMessage(pilot, 'intent', { type: 'move_to_point', target: { x: 500, y: 0, z: 0 }, seq: 1 })
    runtime.policy.onTick(1000)

    expect(runtime.state.ships.get(shipId).speed).toBe(12)
  })
})
