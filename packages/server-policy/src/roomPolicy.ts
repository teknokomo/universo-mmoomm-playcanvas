import {
  createMmoommRoomSimulation,
  type MmoommMovementIntent,
  type MmoommRoomMovementPrimitives,
  type MmoommRoomSimulationOptions,
  type MmoommRoomSimulationShipRuntime,
  type MmoommRoomSimulationTick,
  type MmoommVector3
} from './roomSimulation'

export type {
  MmoommAabbBox,
  MmoommFixedTickMovementOptions,
  MmoommFixedTickMovementResult,
  MmoommMovementIntent,
  MmoommMovementState,
  MmoommOccupiedEntity,
  MmoommOccupiedSphere,
  MmoommRoomMovementPrimitives,
  MmoommRoomSimulationOptions,
  MmoommRoomSimulationShipRuntime,
  MmoommRoomSimulationShipState,
  MmoommRoomSimulationState,
  MmoommRoomSimulationTick,
  MmoommSpawnSearchOptions,
  MmoommSweptBodyContact,
  MmoommSweptBodyContactOptions,
  MmoommVector3
} from './roomSimulation'

/** Product-owned lifecycle and simulation policy with no Platformo or database dependencies. */
export interface MmoommServerRoomPolicyOptions extends MmoommRoomSimulationOptions {
  readonly roomConfigHash: string | null
  readonly productVersion: string
  readonly protocolVersion: number
  readonly schemaFingerprint: string
}

export interface MmoommRoomJoinEvent {
  readonly userId: string | null
  readonly canControl: boolean
  readonly shipId: string | null
}

export interface MmoommRoomShipEvent {
  readonly userId: string
  readonly shipId: string
}

export interface MmoommRoomLeaveEvent extends MmoommRoomShipEvent {
  readonly removed: boolean
}

export interface MmoommRoomMessageEvent extends MmoommRoomShipEvent {
  readonly message: 'intent'
  readonly intent: MmoommMovementIntent
}

export interface MmoommServerRoomPolicy {
  readonly policyVersion: 2
  onCreate(): void
  onJoin(event: MmoommRoomJoinEvent): boolean
  onShipCreated(event: MmoommRoomShipEvent): void
  onDrop(event: MmoommRoomShipEvent): void
  onReconnect(event: MmoommRoomShipEvent): boolean
  onLeave(event: MmoommRoomLeaveEvent): void
  onMessage(event: MmoommRoomMessageEvent): boolean
  resolveSpawnPosition(ships: ReadonlyMap<string, MmoommRoomSimulationShipRuntime>): MmoommVector3 | null
  simulateTick(tick: MmoommRoomSimulationTick): void
  onDispose(): void
}

const MAX_INPUT_SEQUENCE_WINDOW = 32
const MAX_SCENE_COORDINATE_ABS = 100000

const isValidIntent = (intent: MmoommMovementIntent): boolean => {
  if (!intent || typeof intent !== 'object') return false
  const keys = Object.keys(intent).sort()
  const allowedKeys =
    intent.type === 'stop'
      ? ['seq', 'type']
      : intent.type === 'move_to_point'
      ? ['seq', 'target', 'type']
      : intent.type === 'move_to_object'
      ? ['objectId', 'seq', 'type']
      : []
  if (keys.join(',') !== allowedKeys.join(',')) return false
  if (intent.type === 'stop') return true
  if (intent.type === 'move_to_object') return Boolean(intent.objectId && intent.objectId.length <= 128)
  if (intent.type !== 'move_to_point') return false
  if (!intent.target || typeof intent.target !== 'object') return false
  const coordinates = [intent.target.x, intent.target.y, intent.target.z]
  return (
    Object.keys(intent.target).length === 3 &&
    coordinates.every((coordinate) => Number.isFinite(coordinate) && Math.abs(coordinate) <= MAX_SCENE_COORDINATE_ABS)
  )
}

/**
 * Creates a policy scoped to exactly one authoritative MMOOMM room.
 * Platformo performs authentication, transport and access rechecks; this policy
 * owns seat semantics, intent ordering and the authoritative MMOOMM simulation.
 */
export const createMmoommServerRoomPolicy = (
  options: MmoommServerRoomPolicyOptions,
  movementPrimitives: MmoommRoomMovementPrimitives
): MmoommServerRoomPolicy => {
  if (!options.productVersion || !Number.isInteger(options.protocolVersion) || options.protocolVersion <= 0 || !options.schemaFingerprint) {
    throw new Error('MMOOMM_ROOM_POLICY_OPTIONS_INVALID')
  }

  const simulation = createMmoommRoomSimulation(options, movementPrimitives)
  const usersByShip = new Map<string, string>()
  const shipsByUser = new Map<string, string>()
  const lastSequenceByShip = new Map<string, number>()
  let disposed = false

  const releaseShip = (shipId: string): void => {
    const userId = usersByShip.get(shipId)
    usersByShip.delete(shipId)
    lastSequenceByShip.delete(shipId)
    if (userId && shipsByUser.get(userId) === shipId) shipsByUser.delete(userId)
  }

  return {
    policyVersion: 2,
    onCreate() {
      if (disposed) throw new Error('MMOOMM_ROOM_POLICY_DISPOSED')
    },
    onJoin(event) {
      if (disposed) return false
      if (!event.canControl) return true
      if (!event.userId) return false
      const existingShipId = shipsByUser.get(event.userId)
      return !existingShipId || existingShipId === event.shipId
    },
    onShipCreated(event) {
      if (disposed) throw new Error('MMOOMM_ROOM_POLICY_DISPOSED')
      const existingShipId = shipsByUser.get(event.userId)
      if (existingShipId && existingShipId !== event.shipId) {
        throw new Error('MMOOMM_ROOM_ONE_SHIP_PER_USER')
      }
      if (existingShipId === event.shipId) return
      shipsByUser.set(event.userId, event.shipId)
      usersByShip.set(event.shipId, event.userId)
      lastSequenceByShip.set(event.shipId, 0)
    },
    onDrop() {
      // A dropped seat stays reserved until Platformo finalizes onLeave.
    },
    onReconnect(event) {
      return !disposed && shipsByUser.get(event.userId) === event.shipId
    },
    onLeave(event) {
      if (event.removed) releaseShip(event.shipId)
    },
    onMessage(event) {
      if (disposed || shipsByUser.get(event.userId) !== event.shipId || !isValidIntent(event.intent)) return false
      if (!Number.isInteger(event.intent.seq) || event.intent.seq <= 0 || event.intent.seq > 2147483647) return false
      const previousSequence = lastSequenceByShip.get(event.shipId) ?? 0
      if (event.intent.seq <= previousSequence || event.intent.seq > previousSequence + MAX_INPUT_SEQUENCE_WINDOW) {
        return false
      }
      lastSequenceByShip.set(event.shipId, event.intent.seq)
      return true
    },
    resolveSpawnPosition(ships) {
      return disposed ? null : simulation.resolveSpawnPosition(ships)
    },
    simulateTick(tick) {
      if (!disposed) simulation.simulateTick(tick)
    },
    onDispose() {
      if (disposed) return
      disposed = true
      for (const shipId of usersByShip.keys()) releaseShip(shipId)
      usersByShip.clear()
      shipsByUser.clear()
      lastSequenceByShip.clear()
    }
  }
}
