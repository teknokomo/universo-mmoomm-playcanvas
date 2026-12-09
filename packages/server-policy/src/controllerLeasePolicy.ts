export type MmoommControllerLeaseShipSnapshot = Readonly<{
  shipId: string
  ownerUserId: string
}>

export type MmoommControllerLease = Readonly<{
  controllerId: string
  ownerUserId: string
  fencingToken: number
  acquiredAtMs: number
  expiresAtMs: number
  lastRenewedAtMs?: number
}>

/** A host-provided lease snapshot. Its fencing token must survive host restarts. */
export type MmoommControllerLeaseState = Readonly<{
  shipId: string
  ownerUserId: string
  fencingToken: number
  lease: MmoommControllerLease | null
}>

export type MmoommControllerLeaseCommand =
  | Readonly<{
      type: 'acquire'
      ship: MmoommControllerLeaseShipSnapshot
      actorUserId: string
      controllerId: string
      nowMs: number
      leaseDurationMs: number
    }>
  | Readonly<{
      type: 'renew'
      ship: MmoommControllerLeaseShipSnapshot
      actorUserId: string
      controllerId: string
      fencingToken: number
      nowMs: number
      leaseDurationMs: number
    }>
  | Readonly<{
      type: 'revoke'
      ship: MmoommControllerLeaseShipSnapshot
      actorUserId: string
      controllerId: string
      fencingToken: number
      nowMs: number
    }>
  | Readonly<{
      type: 'expire'
      ship: MmoommControllerLeaseShipSnapshot
      fencingToken: number
      nowMs: number
    }>

/** A compare-and-set intent for the host persistence bridge; this package never executes it. */
export type MmoommControllerLeaseHostCommand = Readonly<{
  type: 'compare_and_set_controller_lease'
  expectedState: MmoommControllerLeaseState
  nextState: MmoommControllerLeaseState
}>

export type MmoommControllerLeaseFailureCode =
  | 'INVALID_STATE'
  | 'INVALID_COMMAND'
  | 'INVALID_SHIP_SNAPSHOT'
  | 'SHIP_SNAPSHOT_MISMATCH'
  | 'SHIP_OWNERSHIP_MISMATCH'
  | 'INVALID_CONTROLLER_ID'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_LEASE_DURATION'
  | 'LEASE_HELD'
  | 'LEASE_NOT_ACTIVE'
  | 'LEASE_EXPIRED'
  | 'LEASE_NOT_EXPIRED'
  | 'CONTROLLER_MISMATCH'
  | 'STALE_FENCING_TOKEN'
  | 'FENCING_TOKEN_EXHAUSTED'
  | 'TIMESTAMP_OUT_OF_ORDER'

export type MmoommControllerLeaseResult =
  | Readonly<{
      ok: true
      state: MmoommControllerLeaseState
      lease: MmoommControllerLease | null
      changed: boolean
      hostCommands: readonly MmoommControllerLeaseHostCommand[]
    }>
  | Readonly<{
      ok: false
      state: MmoommControllerLeaseState
      code: MmoommControllerLeaseFailureCode
      hostCommands: readonly []
    }>

export type MmoommControllerWriteCheck =
  | Readonly<{ ok: true; lease: MmoommControllerLease }>
  | Readonly<{ ok: false; code: MmoommControllerLeaseFailureCode }>

const isIdentifier = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const isTimestamp = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isFencingToken = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const cloneLease = (lease: MmoommControllerLease | null): MmoommControllerLease | null =>
  lease === null ? null : Object.freeze({ ...lease })

const cloneState = (state: MmoommControllerLeaseState): MmoommControllerLeaseState =>
  Object.freeze({ ...state, lease: cloneLease(state.lease) })

/** Creates a detached lease snapshot for new state or host-provided recovery state. */
export const createMmoommControllerLeaseState = (
  snapshot: Readonly<{
    shipId: string
    ownerUserId: string
    fencingToken?: number
    lease?: MmoommControllerLease | null
  }>
): MmoommControllerLeaseState =>
  Object.freeze({
    shipId: snapshot.shipId,
    ownerUserId: snapshot.ownerUserId,
    fencingToken: snapshot.fencingToken ?? 0,
    lease: cloneLease(snapshot.lease ?? null)
  })

const isValidLease = (state: MmoommControllerLeaseState): boolean => {
  const lease = state.lease
  if (lease === null) return true
  if (!lease || typeof lease !== 'object' || Array.isArray(lease)) return false
  return (
    isIdentifier(lease.controllerId) &&
    lease.ownerUserId === state.ownerUserId &&
    lease.fencingToken === state.fencingToken &&
    isTimestamp(lease.acquiredAtMs) &&
    isTimestamp(lease.expiresAtMs) &&
    lease.expiresAtMs > lease.acquiredAtMs &&
    (lease.lastRenewedAtMs === undefined ||
      (isTimestamp(lease.lastRenewedAtMs) && lease.lastRenewedAtMs >= lease.acquiredAtMs && lease.lastRenewedAtMs < lease.expiresAtMs))
  )
}

const isValidState = (state: MmoommControllerLeaseState): boolean =>
  Boolean(
    state && isIdentifier(state.shipId) && isIdentifier(state.ownerUserId) && isFencingToken(state.fencingToken) && isValidLease(state)
  )

const failure = (state: MmoommControllerLeaseState, code: MmoommControllerLeaseFailureCode): MmoommControllerLeaseResult => ({
  ok: false,
  state,
  code,
  hostCommands: []
})

const unchanged = (state: MmoommControllerLeaseState): MmoommControllerLeaseResult => ({
  ok: true,
  state,
  lease: state.lease,
  changed: false,
  hostCommands: []
})

const changed = (state: MmoommControllerLeaseState, nextState: MmoommControllerLeaseState): MmoommControllerLeaseResult => {
  const savedState = cloneState(nextState)
  return {
    ok: true,
    state: savedState,
    lease: savedState.lease,
    changed: true,
    hostCommands: [Object.freeze({ type: 'compare_and_set_controller_lease', expectedState: cloneState(state), nextState: savedState })]
  }
}

const validateShip = (
  state: MmoommControllerLeaseState,
  ship: MmoommControllerLeaseShipSnapshot
): MmoommControllerLeaseFailureCode | null => {
  if (!ship || !isIdentifier(ship.shipId) || !isIdentifier(ship.ownerUserId)) return 'INVALID_SHIP_SNAPSHOT'
  if (ship.shipId !== state.shipId || ship.ownerUserId !== state.ownerUserId) return 'SHIP_SNAPSHOT_MISMATCH'
  return null
}

const validateOwner = (ship: MmoommControllerLeaseShipSnapshot, actorUserId: string): MmoommControllerLeaseFailureCode | null =>
  isIdentifier(actorUserId) && actorUserId === ship.ownerUserId ? null : 'SHIP_OWNERSHIP_MISMATCH'

const validLeaseDuration = (nowMs: number, leaseDurationMs: number): number | null => {
  if (!Number.isFinite(leaseDurationMs) || leaseDurationMs <= 0) return null
  const expiresAtMs = nowMs + leaseDurationMs
  return Number.isFinite(expiresAtMs) && expiresAtMs > nowMs ? expiresAtMs : null
}

const leaseResultIdentityError = (
  state: MmoommControllerLeaseState,
  command: Exclude<MmoommControllerLeaseCommand, { type: 'expire' }>
): MmoommControllerLeaseFailureCode | null => {
  const shipError = validateShip(state, command.ship)
  if (shipError) return shipError
  return validateOwner(command.ship, command.actorUserId)
}

/** Applies one acquire, renew, revoke, or expiry command without storing state. */
export const transitionMmoommControllerLease = (
  state: MmoommControllerLeaseState,
  command: MmoommControllerLeaseCommand
): MmoommControllerLeaseResult => {
  if (!isValidState(state)) return failure(state, 'INVALID_STATE')
  if (!command || typeof command !== 'object' || !isTimestamp(command.nowMs)) return failure(state, 'INVALID_TIMESTAMP')
  if (command.type !== 'acquire' && command.type !== 'renew' && command.type !== 'revoke' && command.type !== 'expire') {
    return failure(state, 'INVALID_COMMAND')
  }
  const shipError = validateShip(state, command.ship)
  if (shipError) return failure(state, shipError)

  if (command.type === 'expire') {
    if (!isFencingToken(command.fencingToken) || command.fencingToken !== state.fencingToken) {
      return failure(state, 'STALE_FENCING_TOKEN')
    }
    if (!state.lease) return unchanged(state)
    if (command.nowMs < state.lease.expiresAtMs) return failure(state, 'LEASE_NOT_EXPIRED')
    return changed(state, { ...state, lease: null })
  }

  const identityError = leaseResultIdentityError(state, command)
  if (identityError) return failure(state, identityError)
  if (!isIdentifier(command.controllerId)) return failure(state, 'INVALID_CONTROLLER_ID')

  if (command.type === 'acquire') {
    const expiresAtMs = validLeaseDuration(command.nowMs, command.leaseDurationMs)
    if (expiresAtMs === null) return failure(state, 'INVALID_LEASE_DURATION')
    if (state.lease && command.nowMs < state.lease.expiresAtMs) {
      return state.lease.controllerId === command.controllerId ? unchanged(state) : failure(state, 'LEASE_HELD')
    }
    if (state.fencingToken >= Number.MAX_SAFE_INTEGER) return failure(state, 'FENCING_TOKEN_EXHAUSTED')
    const fencingToken = state.fencingToken + 1
    const lease: MmoommControllerLease = {
      controllerId: command.controllerId,
      ownerUserId: state.ownerUserId,
      fencingToken,
      acquiredAtMs: command.nowMs,
      expiresAtMs
    }
    return changed(state, { ...state, fencingToken, lease })
  }

  if (!isFencingToken(command.fencingToken) || command.fencingToken !== state.fencingToken) {
    return failure(state, 'STALE_FENCING_TOKEN')
  }
  const lease = state.lease
  if (!lease) return failure(state, 'LEASE_NOT_ACTIVE')
  if (lease.controllerId !== command.controllerId) return failure(state, 'CONTROLLER_MISMATCH')

  if (command.type === 'renew') {
    const expiresAtMs = validLeaseDuration(command.nowMs, command.leaseDurationMs)
    if (expiresAtMs === null) return failure(state, 'INVALID_LEASE_DURATION')
    if (command.nowMs >= lease.expiresAtMs) return failure(state, 'LEASE_EXPIRED')
    if (command.nowMs < (lease.lastRenewedAtMs ?? lease.acquiredAtMs)) return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
    return changed(state, {
      ...state,
      lease: {
        ...lease,
        expiresAtMs: Math.max(lease.expiresAtMs, expiresAtMs),
        lastRenewedAtMs: command.nowMs
      }
    })
  }

  if (command.nowMs < (lease.lastRenewedAtMs ?? lease.acquiredAtMs)) return failure(state, 'TIMESTAMP_OUT_OF_ORDER')
  return changed(state, { ...state, lease: null })
}

/** Rejects a write unless its owner, controller, lease lifetime, and fencing token are current. */
export const authorizeMmoommControllerWrite = (
  state: MmoommControllerLeaseState,
  input: Readonly<{
    ship: MmoommControllerLeaseShipSnapshot
    actorUserId: string
    controllerId: string
    fencingToken: number
    nowMs: number
  }>
): MmoommControllerWriteCheck => {
  if (!isValidState(state)) return { ok: false, code: 'INVALID_STATE' }
  if (!input || typeof input !== 'object' || !isTimestamp(input.nowMs)) return { ok: false, code: 'INVALID_TIMESTAMP' }
  const shipError = validateShip(state, input.ship)
  if (shipError) return { ok: false, code: shipError }
  const ownerError = validateOwner(input.ship, input.actorUserId)
  if (ownerError) return { ok: false, code: ownerError }
  if (!isIdentifier(input.controllerId)) return { ok: false, code: 'INVALID_CONTROLLER_ID' }
  if (!isFencingToken(input.fencingToken) || input.fencingToken !== state.fencingToken) {
    return { ok: false, code: 'STALE_FENCING_TOKEN' }
  }
  const lease = state.lease
  if (!lease) return { ok: false, code: 'LEASE_NOT_ACTIVE' }
  if (lease.controllerId !== input.controllerId) return { ok: false, code: 'CONTROLLER_MISMATCH' }
  if (input.nowMs >= lease.expiresAtMs) return { ok: false, code: 'LEASE_EXPIRED' }
  return { ok: true, lease }
}
