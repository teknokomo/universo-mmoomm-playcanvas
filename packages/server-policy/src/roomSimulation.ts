export interface MmoommVector3 {
  x: number
  y: number
  z: number
}

export interface MmoommAabbBox {
  center: MmoommVector3
  halfExtents: MmoommVector3
}

export interface MmoommOccupiedEntity {
  position: MmoommVector3
  radius: number
  halfExtents?: MmoommVector3
  heading?: MmoommVector3
}

export interface MmoommOccupiedSphere extends MmoommOccupiedEntity {
  code: string
}

export interface MmoommMovementIntent {
  readonly type: 'move_to_point' | 'move_to_object' | 'stop'
  readonly seq: number
  readonly target?: MmoommVector3
  readonly objectId?: string
}

export interface MmoommMovementState {
  position: MmoommVector3
  velocity: MmoommVector3
  target: MmoommVector3 | null
  speed: number
}

export interface MmoommMovementCommandState {
  type: MmoommMovementIntent['type']
  objectId: string
}

export interface MmoommRoomSimulationOptions {
  initialPosition: MmoommVector3
  targetObjects: Readonly<Record<string, MmoommVector3>>
  guardBoxes: readonly MmoommAabbBox[]
  occupiedSpheres: readonly MmoommOccupiedSphere[]
  controlledHalfExtents: MmoommVector3
  spawnSafetyMargin: number
  spawnMaxAttempts: number
  spawnRingSpacing: number
  cruiseSpeed: number
  acceleration: number
  deceleration: number
  arrivalRadius: number
}

export interface MmoommSpawnSearchOptions {
  origin: MmoommVector3
  blockers?: readonly MmoommAabbBox[]
  occupiedEntities?: readonly MmoommOccupiedEntity[]
  bodyRadius: number
  safetyMargin: number
  maxAttempts: number
  ringSpacing: number
}

export interface MmoommFixedTickMovementOptions {
  cruiseSpeed: number
  acceleration: number
  deceleration: number
  arrivalRadius: number
  guards: readonly MmoommAabbBox[]
  occupiedEntities: readonly MmoommOccupiedEntity[]
  bodyRadius: number
  controlledHalfExtents: MmoommVector3
}

export interface MmoommFixedTickMovementResult {
  state: MmoommMovementState
  arrived: boolean
  blocked: boolean
}

export interface MmoommSweptBodyContactOptions {
  leftFrom: MmoommVector3
  leftTo: MmoommVector3
  leftHalfExtents: MmoommVector3
  leftHeading: MmoommVector3
  rightFrom: MmoommVector3
  rightTo: MmoommVector3
  rightHalfExtents: MmoommVector3
  rightHeading: MmoommVector3
}

export interface MmoommSweptBodyContact {
  left: MmoommVector3
  right: MmoommVector3
  contactTime: number
}

/** Generic movement operations supplied by the trusted host adapter boundary. */
export interface MmoommRoomMovementPrimitives {
  applyMoveToPointIntent(state: MmoommMovementState, target: MmoommVector3): MmoommMovementState
  applyStopIntent(state: MmoommMovementState): MmoommMovementState
  createStoppedMovementState(position: MmoommVector3): MmoommMovementState
  findFreeSpawnPosition(options: MmoommSpawnSearchOptions): MmoommVector3 | null
  resolveSafeTargetOutsideGuards(
    from: MmoommVector3,
    target: MmoommVector3,
    guards: readonly MmoommAabbBox[],
    controlledHalfExtents: MmoommVector3,
    clearance: number
  ): MmoommVector3
  resolveSafeTargetOutsideOccupiedEntities(
    from: MmoommVector3,
    target: MmoommVector3,
    occupiedEntities: readonly MmoommOccupiedEntity[],
    controlledHalfExtents: MmoommVector3,
    bodyRadius: number
  ): MmoommVector3
  stepFixedTickMovement(
    state: MmoommMovementState,
    deltaSeconds: number,
    options: MmoommFixedTickMovementOptions
  ): MmoommFixedTickMovementResult
  orientedBodyBoxesOverlap(
    leftPosition: MmoommVector3,
    leftHalfExtents: MmoommVector3,
    leftHeading: MmoommVector3,
    rightPosition: MmoommVector3,
    rightHalfExtents: MmoommVector3,
    rightHeading: MmoommVector3
  ): boolean
  resolveSweptOrientedBodyContact(options: MmoommSweptBodyContactOptions): MmoommSweptBodyContact | null
}

export interface MmoommRoomSimulationShipRuntime {
  shipId: string
  movement: MmoommMovementState
  heading: MmoommVector3
  currentCommand: MmoommMovementCommandState
  inputQueue: MmoommMovementIntent[]
  reconnectingUntil: number | null
}

export interface MmoommRoomSimulationShipState {
  shipId: string
  currentCommand: string
  currentCommandObjectId: string
  lastProcessedInputSeq: number
  lastServerTick: number
  position: MmoommVector3
  velocity: MmoommVector3
  heading: MmoommVector3
  target: MmoommVector3
  hasTarget: boolean
  speed: number
}

export interface MmoommRoomSimulationState {
  ships: {
    get(shipId: string): MmoommRoomSimulationShipState | undefined
  }
  serverTick: number
}

export interface MmoommRoomSimulationTick {
  ships: Map<string, MmoommRoomSimulationShipRuntime>
  state: MmoommRoomSimulationState
  deltaMs: number
}

export interface MmoommRoomSimulation {
  resolveSpawnPosition(ships: ReadonlyMap<string, MmoommRoomSimulationShipRuntime>): MmoommVector3 | null
  simulateTick(tick: MmoommRoomSimulationTick): void
}

const MAX_FORWARD_INPUT_SEQ_WINDOW = 32
const cloneVector = (value: MmoommVector3): MmoommVector3 => ({ x: value.x, y: value.y, z: value.z })

const cloneMovementState = (source: MmoommMovementState): MmoommMovementState => ({
  position: cloneVector(source.position),
  velocity: cloneVector(source.velocity),
  target: source.target ? cloneVector(source.target) : null,
  speed: source.speed
})

const resolveBodyRadius = (halfExtents: MmoommVector3): number => Math.max(Math.abs(halfExtents.x), Math.abs(halfExtents.z))

const resolveMovementHeading = (movement: MmoommMovementState, fallback: MmoommVector3): MmoommVector3 => {
  if (movement.velocity.x !== 0 || movement.velocity.y !== 0 || movement.velocity.z !== 0) {
    return cloneVector(movement.velocity)
  }
  if (movement.target) {
    return {
      x: movement.target.x - movement.position.x,
      y: movement.target.y - movement.position.y,
      z: movement.target.z - movement.position.z
    }
  }
  return cloneVector(fallback)
}

const stopMovementAt = (position: MmoommVector3): MmoommMovementState => ({
  position: cloneVector(position),
  velocity: { x: 0, y: 0, z: 0 },
  target: null,
  speed: 0
})

const createStoppedCommandState = (): MmoommMovementCommandState => ({ type: 'stop', objectId: '' })

const assignVector = (target: MmoommVector3, source: MmoommVector3): void => {
  target.x = source.x
  target.y = source.y
  target.z = source.z
}

const assignShipMovementState = (target: MmoommRoomSimulationShipState, source: MmoommMovementState): void => {
  assignVector(target.position, source.position)
  assignVector(target.velocity, source.velocity)
  if (source.velocity.x !== 0 || source.velocity.y !== 0 || source.velocity.z !== 0) {
    assignVector(target.heading, source.velocity)
  }
  if (source.target) {
    assignVector(target.target, source.target)
    target.hasTarget = true
  } else {
    assignVector(target.target, { x: 0, y: 0, z: 0 })
    target.hasTarget = false
  }
  target.speed = source.speed
}

const assignShipCommand = (target: MmoommRoomSimulationShipState, source: MmoommMovementCommandState): void => {
  target.currentCommand = source.type
  target.currentCommandObjectId = source.objectId
}

export const createMmoommRoomSimulation = (
  options: MmoommRoomSimulationOptions,
  primitives: MmoommRoomMovementPrimitives
): MmoommRoomSimulation => {
  const bodyRadius = resolveBodyRadius(options.controlledHalfExtents)

  const resolveIntentTarget = (
    runtime: MmoommRoomSimulationShipRuntime,
    target: MmoommVector3,
    ships: ReadonlyMap<string, MmoommRoomSimulationShipRuntime>
  ): MmoommVector3 => {
    const occupiedShips = Array.from(ships.values())
      .filter((candidate) => candidate.shipId !== runtime.shipId && !candidate.reconnectingUntil)
      .map((candidate) => ({
        position: candidate.movement.position,
        radius: bodyRadius,
        halfExtents: options.controlledHalfExtents,
        heading: candidate.heading
      }))
    const occupiedEntities = [...occupiedShips, ...options.occupiedSpheres]
    const targetOutsideGuards = primitives.resolveSafeTargetOutsideGuards(
      runtime.movement.position,
      target,
      options.guardBoxes,
      options.controlledHalfExtents,
      bodyRadius
    )
    return primitives.resolveSafeTargetOutsideOccupiedEntities(
      runtime.movement.position,
      targetOutsideGuards,
      occupiedEntities,
      options.controlledHalfExtents,
      bodyRadius
    )
  }

  const applyIntent = (
    runtime: MmoommRoomSimulationShipRuntime,
    intent: MmoommMovementIntent,
    ships: ReadonlyMap<string, MmoommRoomSimulationShipRuntime>
  ): void => {
    if (intent.type === 'stop') {
      runtime.movement = primitives.applyStopIntent(runtime.movement)
      runtime.currentCommand = createStoppedCommandState()
      return
    }
    if (intent.type === 'move_to_point' && intent.target) {
      runtime.movement = primitives.applyMoveToPointIntent(runtime.movement, resolveIntentTarget(runtime, intent.target, ships))
      runtime.currentCommand = { type: 'move_to_point', objectId: '' }
      return
    }
    if (intent.type === 'move_to_object') {
      const objectId = intent.objectId ?? ''
      const objectTarget = Object.prototype.hasOwnProperty.call(options.targetObjects, objectId)
        ? options.targetObjects[objectId]
        : undefined
      if (objectTarget) {
        runtime.movement = primitives.applyMoveToPointIntent(runtime.movement, resolveIntentTarget(runtime, objectTarget, ships))
        runtime.currentCommand = { type: 'move_to_object', objectId }
      }
    }
  }

  return {
    resolveSpawnPosition(ships) {
      const occupiedShips = Array.from(ships.values())
        .filter((runtime) => !runtime.reconnectingUntil)
        .map((runtime) => ({
          position: runtime.movement.position,
          radius: bodyRadius,
          halfExtents: options.controlledHalfExtents,
          heading: runtime.heading
        }))
      return primitives.findFreeSpawnPosition({
        origin: options.initialPosition,
        blockers: options.guardBoxes,
        occupiedEntities: occupiedShips,
        bodyRadius,
        safetyMargin: options.spawnSafetyMargin,
        maxAttempts: options.spawnMaxAttempts,
        ringSpacing: options.spawnRingSpacing
      })
    },
    simulateTick({ ships, state, deltaMs }) {
      state.serverTick += 1
      const activeRuntimes = Array.from(ships.values())
      const lastProcessedInputSeqByShip = new Map<string, number>()
      for (const runtime of activeRuntimes) {
        let lastProcessedInputSeq = state.ships.get(runtime.shipId)?.lastProcessedInputSeq ?? 0
        const queued = runtime.inputQueue.splice(0).sort((left, right) => left.seq - right.seq)
        for (const intent of queued) {
          if (intent.seq <= lastProcessedInputSeq) continue
          if (intent.seq > lastProcessedInputSeq + MAX_FORWARD_INPUT_SEQ_WINDOW) {
            runtime.inputQueue = []
            break
          }
          applyIntent(runtime, intent, ships)
          lastProcessedInputSeq = intent.seq
        }
        lastProcessedInputSeqByShip.set(runtime.shipId, lastProcessedInputSeq)
      }

      const movementSnapshot = new Map(activeRuntimes.map((runtime) => [runtime.shipId, cloneMovementState(runtime.movement)] as const))
      const movementResults = new Map<string, MmoommFixedTickMovementResult>()
      for (const runtime of activeRuntimes) {
        movementResults.set(
          runtime.shipId,
          primitives.stepFixedTickMovement(runtime.movement, deltaMs / 1000, {
            cruiseSpeed: options.cruiseSpeed,
            acceleration: options.acceleration,
            deceleration: options.deceleration,
            arrivalRadius: options.arrivalRadius,
            guards: options.guardBoxes,
            occupiedEntities: options.occupiedSpheres,
            bodyRadius,
            controlledHalfExtents: options.controlledHalfExtents
          })
        )
      }

      // A reconnect reservation preserves state but does not block active ships.
      const collidableRuntimes = activeRuntimes.filter((runtime) => !runtime.reconnectingUntil)
      const collisionContactStates = new Map<string, { state: MmoommMovementState; contactTime: number }>()
      const registerCollisionContact = (shipId: string, nextState: MmoommMovementState, contactTime: number): void => {
        const current = collisionContactStates.get(shipId)
        if (!current || contactTime < current.contactTime) {
          collisionContactStates.set(shipId, { state: nextState, contactTime })
        }
      }

      for (let leftIndex = 0; leftIndex < collidableRuntimes.length; leftIndex += 1) {
        for (let rightIndex = leftIndex + 1; rightIndex < collidableRuntimes.length; rightIndex += 1) {
          const left = collidableRuntimes[leftIndex]
          const right = collidableRuntimes[rightIndex]
          if (!left || !right) continue
          const leftResult = movementResults.get(left.shipId)
          const rightResult = movementResults.get(right.shipId)
          const leftBefore = movementSnapshot.get(left.shipId)
          const rightBefore = movementSnapshot.get(right.shipId)
          if (!leftResult || !rightResult) continue

          const leftHeading = resolveMovementHeading(leftResult.state, left.heading)
          const rightHeading = resolveMovementHeading(rightResult.state, right.heading)
          const contact =
            leftBefore && rightBefore
              ? primitives.resolveSweptOrientedBodyContact({
                  leftFrom: leftBefore.position,
                  leftTo: leftResult.state.position,
                  leftHalfExtents: options.controlledHalfExtents,
                  leftHeading,
                  rightFrom: rightBefore.position,
                  rightTo: rightResult.state.position,
                  rightHalfExtents: options.controlledHalfExtents,
                  rightHeading
                })
              : null
          const finalOverlap = primitives.orientedBodyBoxesOverlap(
            leftResult.state.position,
            options.controlledHalfExtents,
            leftHeading,
            rightResult.state.position,
            options.controlledHalfExtents,
            rightHeading
          )
          if (contact || finalOverlap) {
            registerCollisionContact(
              left.shipId,
              stopMovementAt(contact?.left ?? leftBefore?.position ?? left.movement.position),
              contact?.contactTime ?? 0
            )
            registerCollisionContact(
              right.shipId,
              stopMovementAt(contact?.right ?? rightBefore?.position ?? right.movement.position),
              contact?.contactTime ?? 0
            )
          }
        }
      }

      for (const runtime of activeRuntimes) {
        const result = movementResults.get(runtime.shipId)
        if (!result) continue
        const collisionState = collisionContactStates.get(runtime.shipId)?.state
        const resolvedResult = collisionState ? { state: collisionState, arrived: false, blocked: true } : result
        runtime.movement = resolvedResult.state
        runtime.heading = resolveMovementHeading(runtime.movement, runtime.heading)

        if (resolvedResult.arrived || resolvedResult.blocked || !runtime.movement.target) {
          runtime.currentCommand = createStoppedCommandState()
        }

        const shipState = state.ships.get(runtime.shipId)
        if (shipState) {
          assignShipMovementState(shipState, runtime.movement)
          assignVector(shipState.heading, runtime.heading)
          assignShipCommand(shipState, runtime.currentCommand)
          shipState.lastProcessedInputSeq = lastProcessedInputSeqByShip.get(runtime.shipId) ?? shipState.lastProcessedInputSeq
          shipState.lastServerTick = state.serverTick
        }
      }
    }
  }
}
