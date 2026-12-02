import { describe, expect, it } from 'vitest'
import { createMmoommServerRoomPolicy, type MmoommMovementIntent, type MmoommRoomMovementPrimitives } from '../roomPolicy'

const options = {
  roomConfigHash: 'room-hash',
  productVersion: '0.1.0',
  protocolVersion: 1,
  schemaFingerprint: 'mmoomm:schema-v1',
  initialPosition: { x: 0, y: 0, z: 0 },
  targetObjects: { target: { x: 72, y: 0, z: -48 } },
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

const intent = (seq: number): MmoommMovementIntent => ({ type: 'stop', seq })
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

describe('MMOOMM authoritative room policy', () => {
  it('reserves one controlling ship per user and releases it exactly once', () => {
    const policy = createMmoommServerRoomPolicy(options, movementPrimitives)
    policy.onCreate()
    expect(policy.onJoin({ userId: 'user-a', canControl: true, shipId: null })).toBe(true)
    policy.onShipCreated({ userId: 'user-a', shipId: 'ship-a' })
    expect(policy.onJoin({ userId: 'user-a', canControl: true, shipId: 'ship-b' })).toBe(false)
    expect(() => policy.onShipCreated({ userId: 'user-a', shipId: 'ship-b' })).toThrow('MMOOMM_ROOM_ONE_SHIP_PER_USER')
    policy.onLeave({ userId: 'user-a', shipId: 'ship-a', removed: false })
    expect(policy.onMessage({ userId: 'user-a', shipId: 'ship-a', message: 'intent', intent: intent(1) })).toBe(true)
    policy.onLeave({ userId: 'user-a', shipId: 'ship-a', removed: true })
    expect(policy.onMessage({ userId: 'user-a', shipId: 'ship-a', message: 'intent', intent: intent(2) })).toBe(false)
    policy.onDispose()
    policy.onDispose()
  })

  it('keeps a dropped seat for reconnect and rejects an unrelated reconnect', () => {
    const policy = createMmoommServerRoomPolicy(options, movementPrimitives)
    policy.onCreate()
    policy.onShipCreated({ userId: 'user-a', shipId: 'ship-a' })
    policy.onDrop({ userId: 'user-a', shipId: 'ship-a' })
    expect(policy.onReconnect({ userId: 'user-a', shipId: 'ship-a' })).toBe(true)
    expect(policy.onReconnect({ userId: 'user-b', shipId: 'ship-a' })).toBe(false)
    expect(policy.onJoin({ userId: 'observer', canControl: false, shipId: null })).toBe(true)
  })

  it('accepts only ordered bounded intents and never advances a rejected sequence', () => {
    const policy = createMmoommServerRoomPolicy(options, movementPrimitives)
    policy.onCreate()
    policy.onShipCreated({ userId: 'user-a', shipId: 'ship-a' })
    const send = (value: MmoommMovementIntent) => policy.onMessage({ userId: 'user-a', shipId: 'ship-a', message: 'intent', intent: value })
    expect(send(intent(2))).toBe(true)
    expect(send(intent(2))).toBe(false)
    expect(send(intent(35))).toBe(false)
    expect(send({ type: 'move_to_point', seq: 3, target: { x: 100001, y: 0, z: 0 } })).toBe(false)
    expect(send({ type: 'move_to_point', seq: 3 } as never)).toBe(false)
    expect(send(null as never)).toBe(false)
    expect(send({ type: 'move_to_point', seq: 3, target: { x: 1, y: 2, z: 3 }, position: { x: 9, y: 9, z: 9 } } as never)).toBe(false)
    expect(send(intent(3))).toBe(true)
    policy.onShipCreated({ userId: 'user-a', shipId: 'ship-a' })
    expect(send(intent(4))).toBe(true)
  })

  it('fails closed after disposal', () => {
    const policy = createMmoommServerRoomPolicy(options, movementPrimitives)
    policy.onCreate()
    policy.onDispose()
    expect(policy.onJoin({ userId: 'user-a', canControl: true, shipId: null })).toBe(false)
    expect(() => policy.onCreate()).toThrow('MMOOMM_ROOM_POLICY_DISPOSED')
  })
})
