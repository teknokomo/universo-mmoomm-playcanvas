import { describe, expect, it, vi } from 'vitest'
import {
  createMmoommServerRoomPolicy,
  type MmoommMovementIntent,
  type MmoommMovementState,
  type MmoommRoomMovementPrimitives,
  type MmoommRoomSimulationShipRuntime,
  type MmoommRoomSimulationShipState,
  type MmoommServerRoomPolicyOptions,
  type MmoommVector3
} from '../roomPolicy'

const options: MmoommServerRoomPolicyOptions = {
  roomConfigHash: 'room-hash',
  productVersion: '0.1.0',
  protocolVersion: 1,
  schemaFingerprint: 'mmoomm:schema-v1',
  initialPosition: { x: 0, y: 0, z: 0 },
  targetObjects: { station: { x: 100, y: 0, z: 0 } },
  guardBoxes: [{ center: { x: 50, y: 0, z: 0 }, halfExtents: { x: 10, y: 10, z: 10 } }],
  occupiedSpheres: [{ code: 'AST-01', position: { x: 30, y: 0, z: 0 }, radius: 4 }],
  controlledHalfExtents: { x: 6, y: 2, z: 2 },
  spawnSafetyMargin: 8,
  spawnMaxAttempts: 64,
  spawnRingSpacing: 24,
  cruiseSpeed: 36,
  acceleration: 48,
  deceleration: 48,
  arrivalRadius: 0.5
}

const createMovementPrimitives = (overrides: Partial<MmoommRoomMovementPrimitives> = {}): MmoommRoomMovementPrimitives => ({
  applyMoveToPointIntent: vi.fn((state, target) => ({ ...state, target: { ...target } })),
  applyStopIntent: vi.fn((state) => ({ ...state, target: null })),
  createStoppedMovementState: vi.fn((position) => ({
    position: { ...position },
    velocity: { x: 0, y: 0, z: 0 },
    target: null,
    speed: 0
  })),
  findFreeSpawnPosition: vi.fn(({ origin }) => origin),
  resolveSafeTargetOutsideGuards: vi.fn((_from, target) => target),
  resolveSafeTargetOutsideOccupiedEntities: vi.fn((_from, target) => target),
  stepFixedTickMovement: vi.fn((state) => ({ state, arrived: false, blocked: false })),
  orientedBodyBoxesOverlap: vi.fn(() => false),
  resolveSweptOrientedBodyContact: vi.fn(() => null),
  ...overrides
})

const createRuntime = (
  shipId: string,
  x: number,
  inputQueue: MmoommMovementIntent[] = [],
  reconnectingUntil: number | null = null
): MmoommRoomSimulationShipRuntime => ({
  shipId,
  movement: {
    position: { x, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    target: null,
    speed: 0
  },
  heading: { x: 1, y: 0, z: 0 },
  currentCommand: { type: 'stop', objectId: '' },
  inputQueue,
  reconnectingUntil
})

const createShipState = (shipId: string, x: number): MmoommRoomSimulationShipState => ({
  shipId,
  currentCommand: 'stop',
  currentCommandObjectId: '',
  lastProcessedInputSeq: 0,
  lastServerTick: 0,
  position: { x, y: 0, z: 0 },
  velocity: { x: 0, y: 0, z: 0 },
  heading: { x: 1, y: 0, z: 0 },
  target: { x: 0, y: 0, z: 0 },
  hasTarget: false,
  speed: 0
})

const createState = (runtimes: readonly MmoommRoomSimulationShipRuntime[]) => ({
  serverTick: 0,
  ships: new Map(runtimes.map((runtime) => [runtime.shipId, createShipState(runtime.shipId, runtime.movement.position.x)]))
})

const makePolicy = (
  config: Partial<MmoommServerRoomPolicyOptions> = {},
  primitiveOverrides: Partial<MmoommRoomMovementPrimitives> = {}
) => {
  const policyOptions = { ...options, ...config }
  const primitives = createMovementPrimitives(primitiveOverrides)
  const policy = createMmoommServerRoomPolicy(policyOptions, primitives)
  policy.onCreate()
  return { policy, primitives, options: policyOptions }
}

describe('MMOOMM authoritative room simulation policy', () => {
  it('resolves intent targets against configured guards, asteroids and active ships', () => {
    const { policy, primitives, options: policyOptions } = makePolicy()
    policy.onShipCreated({ userId: 'user-a', shipId: 'ship-a' })
    const intent: MmoommMovementIntent = { type: 'move_to_object', objectId: 'station', seq: 1 }
    expect(policy.onMessage({ userId: 'user-a', shipId: 'ship-a', message: 'intent', intent })).toBe(true)

    const mover = createRuntime('ship-a', 0, [intent])
    const blocker = createRuntime('ship-b', 12)
    const reconnecting = createRuntime('ship-c', 24, [], Date.now() + 30_000)
    const ships = new Map([
      [mover.shipId, mover],
      [blocker.shipId, blocker],
      [reconnecting.shipId, reconnecting]
    ])
    const state = createState([mover, blocker, reconnecting])

    policy.simulateTick({ ships, state, deltaMs: 50 })

    const bodyRadius = 6
    expect(primitives.resolveSafeTargetOutsideGuards).toHaveBeenCalledWith(
      mover.movement.position,
      policyOptions.targetObjects.station,
      policyOptions.guardBoxes,
      policyOptions.controlledHalfExtents,
      bodyRadius
    )
    expect(primitives.resolveSafeTargetOutsideOccupiedEntities).toHaveBeenCalledWith(
      mover.movement.position,
      policyOptions.targetObjects.station,
      [
        {
          position: blocker.movement.position,
          radius: bodyRadius,
          halfExtents: policyOptions.controlledHalfExtents,
          heading: blocker.heading
        },
        ...policyOptions.occupiedSpheres
      ],
      policyOptions.controlledHalfExtents,
      bodyRadius
    )
    expect(primitives.stepFixedTickMovement).toHaveBeenCalledWith(
      mover.movement,
      0.05,
      expect.objectContaining({
        guards: policyOptions.guardBoxes,
        occupiedEntities: policyOptions.occupiedSpheres,
        controlledHalfExtents: policyOptions.controlledHalfExtents,
        bodyRadius
      })
    )
    expect(state.serverTick).toBe(1)
    expect(state.ships.get('ship-a')?.currentCommandObjectId).toBe('station')
  })

  it('sorts queued input by sequence and preserves stop, target and arrival transitions', () => {
    const { policy, primitives } = makePolicy(
      {},
      {
        stepFixedTickMovement: vi.fn((state) => ({
          state: { ...state, target: null, velocity: { x: 0, y: 0, z: 0 }, speed: 0 },
          arrived: true,
          blocked: false
        }))
      }
    )
    policy.onShipCreated({ userId: 'user-a', shipId: 'ship-a' })
    const seq1: MmoommMovementIntent = { type: 'move_to_object', objectId: 'station', seq: 1 }
    const seq2: MmoommMovementIntent = { type: 'move_to_point', target: { x: 20, y: 0, z: 0 }, seq: 2 }
    const seq3: MmoommMovementIntent = { type: 'stop', seq: 3 }
    for (const intent of [seq1, seq2, seq3]) {
      expect(policy.onMessage({ userId: 'user-a', shipId: 'ship-a', message: 'intent', intent })).toBe(true)
    }

    const runtime = createRuntime('ship-a', 0, [seq2, seq1, seq3])
    const state = createState([runtime])
    policy.simulateTick({ ships: new Map([[runtime.shipId, runtime]]), state, deltaMs: 50 })

    expect(primitives.applyMoveToPointIntent).toHaveBeenNthCalledWith(1, expect.any(Object), options.targetObjects.station)
    expect(primitives.applyMoveToPointIntent).toHaveBeenNthCalledWith(2, expect.any(Object), seq2.target)
    expect(primitives.applyStopIntent).toHaveBeenCalledTimes(1)
    expect(runtime.currentCommand).toEqual({ type: 'stop', objectId: '' })
    expect(state.ships.get('ship-a')).toMatchObject({
      currentCommand: 'stop',
      currentCommandObjectId: '',
      lastProcessedInputSeq: 3,
      lastServerTick: 1,
      hasTarget: false
    })
  })

  it('keeps only the earliest swept ship contact and ignores reconnect reservations as obstacles', () => {
    const stepMovement = vi.fn((state: MmoommMovementState) => ({
      state: {
        ...state,
        position: { x: state.position.x + 100, y: 0, z: 0 },
        velocity: { x: 10, y: 0, z: 0 },
        target: { x: 200, y: 0, z: 0 },
        speed: 10
      },
      arrived: false,
      blocked: false
    }))
    const sweptContact = vi.fn(({ leftFrom, rightFrom }: { leftFrom: MmoommVector3; rightFrom: MmoommVector3 }) => {
      if (leftFrom.x === 0 && rightFrom.x === 10) {
        return { left: { x: 7, y: 0, z: 0 }, right: { x: 13, y: 0, z: 0 }, contactTime: 0.7 }
      }
      if (leftFrom.x === 0 && rightFrom.x === 20) {
        return { left: { x: 2, y: 0, z: 0 }, right: { x: 18, y: 0, z: 0 }, contactTime: 0.2 }
      }
      return null
    })
    const { policy, primitives } = makePolicy(
      {},
      {
        stepFixedTickMovement: stepMovement,
        resolveSweptOrientedBodyContact: sweptContact
      }
    )
    const left = createRuntime('ship-a', 0)
    const middle = createRuntime('ship-b', 10)
    const right = createRuntime('ship-c', 20)
    const ghost = createRuntime('ship-d', 30, [], Date.now() + 30_000)
    const runtimes = [left, middle, right, ghost]
    const state = createState(runtimes)
    policy.simulateTick({ ships: new Map(runtimes.map((runtime) => [runtime.shipId, runtime])), state, deltaMs: 1000 })

    expect(sweptContact).toHaveBeenCalledTimes(3)
    expect(sweptContact.mock.calls.flatMap(([contact]) => [contact.leftFrom.x, contact.rightFrom.x])).not.toContain(30)
    expect(state.ships.get('ship-a')).toMatchObject({ currentCommand: 'stop', position: { x: 2 }, speed: 0 })
    expect(state.ships.get('ship-b')).toMatchObject({ currentCommand: 'stop', position: { x: 13 }, speed: 0 })
    expect(state.ships.get('ship-c')).toMatchObject({ currentCommand: 'stop', position: { x: 18 }, speed: 0 })
    expect(primitives.orientedBodyBoxesOverlap).toHaveBeenCalledTimes(3)
    expect(state.ships.get('ship-d')?.lastServerTick).toBe(1)
  })

  it('uses Product spawn blockers and excludes ships reserved for reconnect', () => {
    const findSpawn = vi.fn(({ origin }: { origin: MmoommVector3 }) => ({ x: origin.x + 1, y: origin.y, z: origin.z }))
    const { policy, primitives, options: policyOptions } = makePolicy({}, { findFreeSpawnPosition: findSpawn })
    const active = createRuntime('ship-a', 12)
    const reconnecting = createRuntime('ship-b', 24, [], Date.now() + 30_000)

    expect(
      policy.resolveSpawnPosition(
        new Map([
          [active.shipId, active],
          [reconnecting.shipId, reconnecting]
        ])
      )
    ).toEqual({ x: 1, y: 0, z: 0 })
    expect(findSpawn).toHaveBeenCalledWith({
      origin: policyOptions.initialPosition,
      blockers: policyOptions.guardBoxes,
      occupiedEntities: [
        {
          position: active.movement.position,
          radius: 6,
          halfExtents: policyOptions.controlledHalfExtents,
          heading: active.heading
        }
      ],
      bodyRadius: 6,
      safetyMargin: policyOptions.spawnSafetyMargin,
      maxAttempts: policyOptions.spawnMaxAttempts,
      ringSpacing: policyOptions.spawnRingSpacing
    })
    expect(primitives.createStoppedMovementState).not.toHaveBeenCalled()
  })
})
