export type MmoommGateTransferStatus = 'reserved' | 'committed' | 'recovering' | 'arrived' | 'cancelled'

export type MmoommGateTransferShipSnapshot = Readonly<{
  shipId: string
  ownerUserId: string
  worldId: string
}>

export type MmoommGateTransferGateSnapshot = Readonly<{
  gateId: string
  worldId: string
}>

/** A host-resolved transfer record accepted by the pure gate policy. */
export type MmoommGateTransfer = Readonly<{
  transferId: string
  shipId: string
  ownerUserId: string
  sourceWorldId: string
  sourceGateId: string
  destinationWorldId: string
  destinationGateId: string
  status: MmoommGateTransferStatus
  reservedAtMs: number
  committedAtMs?: number
  recoveringAtMs?: number
  arrivedAtMs?: number
  cancelledAtMs?: number
}>

/** The transfer records visible to one pure state-machine invocation. */
export type MmoommGateTransferState = Readonly<{
  transfers: readonly MmoommGateTransfer[]
}>

export type MmoommGateTransferCommand =
  | Readonly<{
      type: 'reserve'
      transferId: string
      actorUserId: string
      ship: MmoommGateTransferShipSnapshot
      sourceWorldId: string
      sourceGate: MmoommGateTransferGateSnapshot
      destinationWorldId: string
      destinationGate: MmoommGateTransferGateSnapshot
      nowMs: number
    }>
  | Readonly<{
      type: 'commit' | 'arrive' | 'cancel' | 'recover'
      transferId: string
      actorUserId: string
      ship: MmoommGateTransferShipSnapshot
      nowMs: number
    }>

/** A compare-and-set intent for the host persistence bridge; this package never executes it. */
export type MmoommGateTransferHostCommand = Readonly<{
  type: 'compare_and_set_transfer'
  expectedStatus: MmoommGateTransferStatus | null
  transfer: MmoommGateTransfer
}>

export type MmoommGateTransferFailureCode =
  | 'INVALID_STATE'
  | 'INVALID_COMMAND'
  | 'INVALID_TRANSFER_ID'
  | 'INVALID_SHIP_SNAPSHOT'
  | 'INVALID_GATE_SNAPSHOT'
  | 'INVALID_TIMESTAMP'
  | 'SHIP_OWNERSHIP_MISMATCH'
  | 'SOURCE_WORLD_MISMATCH'
  | 'DESTINATION_WORLD_MISMATCH'
  | 'CROSS_WORLD_REQUIRED'
  | 'TRANSFER_ID_CONFLICT'
  | 'TRANSFER_NOT_FOUND'
  | 'TRANSFER_SHIP_MISMATCH'
  | 'SHIP_WORLD_MISMATCH'
  | 'INVALID_TRANSITION'
  | 'TIMESTAMP_OUT_OF_ORDER'

export type MmoommGateTransferResult =
  | Readonly<{
      ok: true
      state: MmoommGateTransferState
      transfer: MmoommGateTransfer
      changed: boolean
      hostCommands: readonly MmoommGateTransferHostCommand[]
    }>
  | Readonly<{
      ok: false
      state: MmoommGateTransferState
      code: MmoommGateTransferFailureCode
      hostCommands: readonly []
    }>

const isIdentifier = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const isTimestamp = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isStatus = (value: unknown): value is MmoommGateTransferStatus =>
  value === 'reserved' || value === 'committed' || value === 'recovering' || value === 'arrived' || value === 'cancelled'

const isValidTransfer = (transfer: MmoommGateTransfer): boolean => {
  if (!transfer || typeof transfer !== 'object' || Array.isArray(transfer)) return false
  if (
    !isIdentifier(transfer.transferId) ||
    !isIdentifier(transfer.shipId) ||
    !isIdentifier(transfer.ownerUserId) ||
    !isIdentifier(transfer.sourceWorldId) ||
    !isIdentifier(transfer.sourceGateId) ||
    !isIdentifier(transfer.destinationWorldId) ||
    !isIdentifier(transfer.destinationGateId) ||
    !isTimestamp(transfer.reservedAtMs) ||
    !isStatus(transfer.status) ||
    transfer.sourceWorldId === transfer.destinationWorldId
  ) {
    return false
  }
  if (transfer.committedAtMs !== undefined && (!isTimestamp(transfer.committedAtMs) || transfer.committedAtMs < transfer.reservedAtMs)) {
    return false
  }
  if (
    transfer.recoveringAtMs !== undefined &&
    (!isTimestamp(transfer.recoveringAtMs) || transfer.committedAtMs === undefined || transfer.recoveringAtMs < transfer.committedAtMs)
  ) {
    return false
  }
  if (
    transfer.arrivedAtMs !== undefined &&
    (!isTimestamp(transfer.arrivedAtMs) ||
      transfer.committedAtMs === undefined ||
      transfer.arrivedAtMs < transfer.committedAtMs ||
      (transfer.recoveringAtMs !== undefined && transfer.arrivedAtMs < transfer.recoveringAtMs))
  ) {
    return false
  }
  if (transfer.cancelledAtMs !== undefined && (!isTimestamp(transfer.cancelledAtMs) || transfer.cancelledAtMs < transfer.reservedAtMs)) {
    return false
  }
  if (
    (transfer.status === 'committed' || transfer.status === 'recovering' || transfer.status === 'arrived') &&
    transfer.committedAtMs === undefined
  ) {
    return false
  }
  if (transfer.status === 'recovering' && transfer.recoveringAtMs === undefined) return false
  if (transfer.status === 'arrived' && transfer.arrivedAtMs === undefined) return false
  if (transfer.status === 'cancelled' && transfer.cancelledAtMs === undefined) return false
  if (transfer.status === 'reserved' && transfer.committedAtMs !== undefined) return false
  if (transfer.status === 'committed' && (transfer.recoveringAtMs !== undefined || transfer.arrivedAtMs !== undefined)) return false
  if (transfer.status === 'recovering' && transfer.arrivedAtMs !== undefined) return false
  if (transfer.status === 'cancelled' && transfer.committedAtMs !== undefined) return false
  if (transfer.status !== 'cancelled' && transfer.cancelledAtMs !== undefined) return false
  return true
}

const isValidState = (state: MmoommGateTransferState): boolean => {
  if (!state || !Array.isArray(state.transfers)) return false
  const ids = new Set<string>()
  for (const transfer of state.transfers) {
    if (!isValidTransfer(transfer) || ids.has(transfer.transferId)) return false
    ids.add(transfer.transferId)
  }
  return true
}

const freezeTransfer = (transfer: MmoommGateTransfer): MmoommGateTransfer => Object.freeze({ ...transfer })

/** Creates an empty, immutable transfer snapshot. */
export const createMmoommGateTransferState = (): MmoommGateTransferState => Object.freeze({ transfers: Object.freeze([]) })

const failure = (state: MmoommGateTransferState, code: MmoommGateTransferFailureCode): MmoommGateTransferResult => ({
  ok: false,
  state,
  code,
  hostCommands: []
})

const unchanged = (state: MmoommGateTransferState, transfer: MmoommGateTransfer): MmoommGateTransferResult => ({
  ok: true,
  state,
  transfer,
  changed: false,
  hostCommands: []
})

const changed = (
  state: MmoommGateTransferState,
  transfer: MmoommGateTransfer,
  expectedStatus: MmoommGateTransferStatus | null
): MmoommGateTransferResult => {
  const savedTransfer = freezeTransfer(transfer)
  const currentIndex = state.transfers.findIndex((item) => item.transferId === transfer.transferId)
  const transfers = [...state.transfers]
  if (currentIndex < 0) transfers.push(savedTransfer)
  else transfers[currentIndex] = savedTransfer
  const nextState = Object.freeze({ transfers: Object.freeze(transfers) })
  return {
    ok: true,
    state: nextState,
    transfer: savedTransfer,
    changed: true,
    hostCommands: [Object.freeze({ type: 'compare_and_set_transfer', expectedStatus, transfer: savedTransfer })]
  }
}

const validateActorAndShip = (
  transfer: MmoommGateTransfer,
  command: Extract<MmoommGateTransferCommand, { transferId: string; actorUserId: string; ship: MmoommGateTransferShipSnapshot }>
): MmoommGateTransferFailureCode | null => {
  if (
    !command.ship ||
    !isIdentifier(command.actorUserId) ||
    !isIdentifier(command.ship.shipId) ||
    !isIdentifier(command.ship.ownerUserId) ||
    !isIdentifier(command.ship.worldId)
  ) {
    return 'INVALID_SHIP_SNAPSHOT'
  }
  if (command.actorUserId !== command.ship.ownerUserId || command.actorUserId !== transfer.ownerUserId) {
    return 'SHIP_OWNERSHIP_MISMATCH'
  }
  if (command.ship.shipId !== transfer.shipId) return 'TRANSFER_SHIP_MISMATCH'
  return null
}

const sameReservation = (transfer: MmoommGateTransfer, command: Extract<MmoommGateTransferCommand, { type: 'reserve' }>): boolean =>
  transfer.shipId === command.ship.shipId &&
  transfer.ownerUserId === command.ship.ownerUserId &&
  transfer.sourceWorldId === command.sourceWorldId &&
  transfer.sourceGateId === command.sourceGate.gateId &&
  transfer.destinationWorldId === command.destinationWorldId &&
  transfer.destinationGateId === command.destinationGate.gateId

/** Applies one reserve, commit, arrival, cancellation, or recovery command without side effects. */
export const transitionMmoommGateTransfer = (
  state: MmoommGateTransferState,
  command: MmoommGateTransferCommand
): MmoommGateTransferResult => {
  if (!isValidState(state)) return failure(state, 'INVALID_STATE')
  if (!command || typeof command !== 'object' || !isTimestamp(command.nowMs)) return failure(state, 'INVALID_TIMESTAMP')

  if (command.type === 'reserve') {
    if (!isIdentifier(command.transferId)) return failure(state, 'INVALID_TRANSFER_ID')
    if (
      !command.ship ||
      !isIdentifier(command.ship.shipId) ||
      !isIdentifier(command.ship.ownerUserId) ||
      !isIdentifier(command.ship.worldId)
    ) {
      return failure(state, 'INVALID_SHIP_SNAPSHOT')
    }
    if (command.actorUserId !== command.ship.ownerUserId) return failure(state, 'SHIP_OWNERSHIP_MISMATCH')
    if (
      !command.sourceGate ||
      !isIdentifier(command.sourceGate.gateId) ||
      !isIdentifier(command.sourceGate.worldId) ||
      !command.destinationGate ||
      !isIdentifier(command.destinationGate.gateId) ||
      !isIdentifier(command.destinationGate.worldId)
    ) {
      return failure(state, 'INVALID_GATE_SNAPSHOT')
    }
    if (!isIdentifier(command.sourceWorldId) || command.sourceWorldId !== command.sourceGate.worldId) {
      return failure(state, 'SOURCE_WORLD_MISMATCH')
    }
    if (!isIdentifier(command.destinationWorldId) || command.destinationWorldId !== command.destinationGate.worldId) {
      return failure(state, 'DESTINATION_WORLD_MISMATCH')
    }
    if (command.sourceWorldId === command.destinationWorldId) return failure(state, 'CROSS_WORLD_REQUIRED')

    const existing = state.transfers.find((transfer) => transfer.transferId === command.transferId)
    if (existing) return sameReservation(existing, command) ? unchanged(state, existing) : failure(state, 'TRANSFER_ID_CONFLICT')
    if (command.ship.worldId !== command.sourceWorldId) return failure(state, 'SOURCE_WORLD_MISMATCH')

    const transfer: MmoommGateTransfer = {
      transferId: command.transferId,
      shipId: command.ship.shipId,
      ownerUserId: command.ship.ownerUserId,
      sourceWorldId: command.sourceWorldId,
      sourceGateId: command.sourceGate.gateId,
      destinationWorldId: command.destinationWorldId,
      destinationGateId: command.destinationGate.gateId,
      status: 'reserved',
      reservedAtMs: command.nowMs
    }
    return changed(state, transfer, null)
  }

  if (command.type !== 'commit' && command.type !== 'arrive' && command.type !== 'cancel' && command.type !== 'recover') {
    return failure(state, 'INVALID_COMMAND')
  }
  if (!isIdentifier(command.transferId)) return failure(state, 'INVALID_TRANSFER_ID')
  const transfer = state.transfers.find((item) => item.transferId === command.transferId)
  if (!transfer) return failure(state, 'TRANSFER_NOT_FOUND')
  const identityError = validateActorAndShip(transfer, command)
  if (identityError) return failure(state, identityError)

  if (command.type === 'commit') {
    if (transfer.status === 'reserved') {
      if (command.ship.worldId !== transfer.sourceWorldId) return failure(state, 'SHIP_WORLD_MISMATCH')
      if (command.nowMs < transfer.reservedAtMs) return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
      return changed(state, { ...transfer, status: 'committed', committedAtMs: command.nowMs }, 'reserved')
    }
    if (transfer.status === 'arrived' && command.ship.worldId === transfer.destinationWorldId) {
      return unchanged(state, transfer)
    }
    if (
      (transfer.status === 'committed' || transfer.status === 'recovering') &&
      [transfer.sourceWorldId, transfer.destinationWorldId].includes(command.ship.worldId)
    ) {
      return unchanged(state, transfer)
    }
    return failure(state, transfer.status === 'cancelled' ? 'INVALID_TRANSITION' : 'SHIP_WORLD_MISMATCH')
  }

  if (command.type === 'arrive') {
    if (command.ship.worldId !== transfer.destinationWorldId) return failure(state, 'SHIP_WORLD_MISMATCH')
    if (transfer.status === 'arrived') return unchanged(state, transfer)
    if (transfer.status !== 'committed' && transfer.status !== 'recovering') return failure(state, 'INVALID_TRANSITION')
    const previousTime = transfer.recoveringAtMs ?? transfer.committedAtMs
    if (previousTime === undefined || command.nowMs < previousTime) return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
    return changed(state, { ...transfer, status: 'arrived', arrivedAtMs: command.nowMs }, transfer.status)
  }

  if (command.type === 'cancel') {
    if (command.ship.worldId !== transfer.sourceWorldId) return failure(state, 'SHIP_WORLD_MISMATCH')
    if (transfer.status === 'cancelled') return unchanged(state, transfer)
    if (transfer.status !== 'reserved') return failure(state, 'INVALID_TRANSITION')
    if (command.nowMs < transfer.reservedAtMs) return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
    return changed(state, { ...transfer, status: 'cancelled', cancelledAtMs: command.nowMs }, 'reserved')
  }

  if (transfer.status === 'arrived') {
    return command.ship.worldId === transfer.destinationWorldId ? unchanged(state, transfer) : failure(state, 'SHIP_WORLD_MISMATCH')
  }
  if (transfer.status === 'cancelled') {
    return command.ship.worldId === transfer.sourceWorldId ? unchanged(state, transfer) : failure(state, 'SHIP_WORLD_MISMATCH')
  }
  if (transfer.status === 'reserved') {
    if (command.ship.worldId !== transfer.sourceWorldId) return failure(state, 'SHIP_WORLD_MISMATCH')
    if (command.nowMs < transfer.reservedAtMs) return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
    return changed(state, { ...transfer, status: 'cancelled', cancelledAtMs: command.nowMs }, 'reserved')
  }
  if (![transfer.sourceWorldId, transfer.destinationWorldId].includes(command.ship.worldId)) {
    return failure(state, 'SHIP_WORLD_MISMATCH')
  }
  if (transfer.status === 'recovering') return unchanged(state, transfer)
  if (transfer.committedAtMs === undefined || command.nowMs < transfer.committedAtMs) {
    return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
  }
  return changed(state, { ...transfer, status: 'recovering', recoveringAtMs: command.nowMs }, 'committed')
}
