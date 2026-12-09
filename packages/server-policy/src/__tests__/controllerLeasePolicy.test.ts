import { describe, expect, it } from 'vitest'
import {
  authorizeMmoommControllerWrite,
  createMmoommControllerLeaseState,
  transitionMmoommControllerLease,
  type MmoommControllerLeaseCommand,
  type MmoommControllerLeaseState
} from '../index'

const ship = { shipId: 'ship-1', ownerUserId: 'user-1' }
const acquireCommand = (overrides: Partial<Extract<MmoommControllerLeaseCommand, { type: 'acquire' }>> = {}) => ({
  type: 'acquire' as const,
  ship,
  actorUserId: 'user-1',
  controllerId: 'controller-a',
  nowMs: 100,
  leaseDurationMs: 50,
  ...overrides
})

const stateWithLease = () => {
  const result = transitionMmoommControllerLease(createMmoommControllerLeaseState(ship), acquireCommand())
  if (!result.ok) throw new Error(`lease acquire failed: ${result.code}`)
  return result.state
}

const leaseCommand = (
  type: 'renew' | 'revoke' | 'expire',
  overrides: Partial<Extract<MmoommControllerLeaseCommand, { fencingToken: number }>> = {}
) => ({
  type,
  ship,
  actorUserId: 'user-1',
  controllerId: 'controller-a',
  fencingToken: 1,
  nowMs: 110,
  ...(type === 'renew' ? { leaseDurationMs: 100 } : {}),
  ...overrides
})

describe('MMOOMM controller lease policy', () => {
  it('acquires a single controller with fencing token 1 and emits only a compare-and-set intent', () => {
    const initial = createMmoommControllerLeaseState(ship)
    const acquired = transitionMmoommControllerLease(initial, acquireCommand())

    expect(acquired).toMatchObject({
      ok: true,
      changed: true,
      state: { fencingToken: 1, lease: { controllerId: 'controller-a', expiresAtMs: 150, fencingToken: 1 } }
    })
    expect(acquired.hostCommands).toMatchObject([{ type: 'compare_and_set_controller_lease', expectedState: initial }])
    expect(initial).toMatchObject({ fencingToken: 0, lease: null })
    if (!acquired.ok) return

    expect(transitionMmoommControllerLease(acquired.state, acquireCommand({ nowMs: 120 }))).toMatchObject({
      ok: true,
      changed: false,
      state: { fencingToken: 1 }
    })
    expect(transitionMmoommControllerLease(acquired.state, acquireCommand({ controllerId: 'controller-b', nowMs: 120 }))).toMatchObject({
      ok: false,
      code: 'LEASE_HELD'
    })
  })

  it('validates the current ship snapshot and exact owner before granting control', () => {
    const state = createMmoommControllerLeaseState(ship)
    expect(transitionMmoommControllerLease(state, acquireCommand({ actorUserId: 'user-2' }))).toMatchObject({
      ok: false,
      code: 'SHIP_OWNERSHIP_MISMATCH'
    })
    expect(transitionMmoommControllerLease(state, acquireCommand({ ship: { shipId: 'ship-2', ownerUserId: 'user-1' } }))).toMatchObject({
      ok: false,
      code: 'SHIP_SNAPSHOT_MISMATCH'
    })
    expect(transitionMmoommControllerLease(state, acquireCommand({ ship: { shipId: 'ship-1', ownerUserId: 'user-2' } }))).toMatchObject({
      ok: false,
      code: 'SHIP_SNAPSHOT_MISMATCH'
    })
  })

  it('renews without changing the token and rejects stale, expired, and out-of-order renewals', () => {
    const state = stateWithLease()
    const renewed = transitionMmoommControllerLease(state, leaseCommand('renew', { nowMs: 120, leaseDurationMs: 100 }))
    expect(renewed).toMatchObject({
      ok: true,
      changed: true,
      state: { fencingToken: 1, lease: { expiresAtMs: 220, lastRenewedAtMs: 120 } }
    })
    if (!renewed.ok) return

    expect(transitionMmoommControllerLease(renewed.state, leaseCommand('renew', { fencingToken: 0, nowMs: 130 }))).toMatchObject({
      ok: false,
      code: 'STALE_FENCING_TOKEN'
    })
    expect(
      transitionMmoommControllerLease(renewed.state, leaseCommand('renew', { controllerId: 'controller-b', nowMs: 130 }))
    ).toMatchObject({ ok: false, code: 'CONTROLLER_MISMATCH' })
    expect(transitionMmoommControllerLease(renewed.state, leaseCommand('renew', { nowMs: 119 }))).toMatchObject({
      ok: false,
      code: 'TIMESTAMP_OUT_OF_ORDER'
    })
    expect(transitionMmoommControllerLease(state, leaseCommand('renew', { nowMs: 150 }))).toMatchObject({
      ok: false,
      code: 'LEASE_EXPIRED'
    })
    expect(transitionMmoommControllerLease(state, leaseCommand('renew', { leaseDurationMs: 0 }))).toMatchObject({
      ok: false,
      code: 'INVALID_LEASE_DURATION'
    })
  })

  it('revokes then increments the token on reacquire, fencing the previous writer', () => {
    const active = stateWithLease()
    const revoked = transitionMmoommControllerLease(active, leaseCommand('revoke', { nowMs: 120 }))
    expect(revoked).toMatchObject({ ok: true, changed: true, state: { fencingToken: 1, lease: null } })
    if (!revoked.ok) return

    const reacquired = transitionMmoommControllerLease(revoked.state, acquireCommand({ controllerId: 'controller-b', nowMs: 130 }))
    expect(reacquired).toMatchObject({ ok: true, state: { fencingToken: 2, lease: { controllerId: 'controller-b' } } })
    if (!reacquired.ok) return

    expect(
      authorizeMmoommControllerWrite(reacquired.state, {
        ship,
        actorUserId: 'user-1',
        controllerId: 'controller-a',
        fencingToken: 1,
        nowMs: 131
      })
    ).toEqual({ ok: false, code: 'STALE_FENCING_TOKEN' })
    expect(transitionMmoommControllerLease(reacquired.state, leaseCommand('revoke', { nowMs: 140 }))).toMatchObject({
      ok: false,
      code: 'STALE_FENCING_TOKEN'
    })
  })

  it('expires at the boundary and permits an expired lease to be replaced atomically', () => {
    const active = stateWithLease()
    expect(transitionMmoommControllerLease(active, leaseCommand('expire', { nowMs: 149 }))).toMatchObject({
      ok: false,
      code: 'LEASE_NOT_EXPIRED'
    })

    const expired = transitionMmoommControllerLease(active, leaseCommand('expire', { nowMs: 150 }))
    expect(expired).toMatchObject({ ok: true, changed: true, state: { fencingToken: 1, lease: null } })
    if (!expired.ok) return
    expect(transitionMmoommControllerLease(expired.state, leaseCommand('expire', { nowMs: 151 }))).toMatchObject({
      ok: true,
      changed: false
    })

    const replaced = transitionMmoommControllerLease(active, acquireCommand({ controllerId: 'controller-b', nowMs: 150 }))
    expect(replaced).toMatchObject({ ok: true, state: { fencingToken: 2, lease: { controllerId: 'controller-b' } } })
    expect(transitionMmoommControllerLease(active, leaseCommand('expire', { fencingToken: 0, nowMs: 150 }))).toMatchObject({
      ok: false,
      code: 'STALE_FENCING_TOKEN'
    })
  })

  it('authorizes only the current owner, controller, live lease, and fencing token', () => {
    const state = stateWithLease()
    const validInput = { ship, actorUserId: 'user-1', controllerId: 'controller-a', fencingToken: 1, nowMs: 149 }
    expect(authorizeMmoommControllerWrite(state, validInput)).toMatchObject({ ok: true, lease: { fencingToken: 1 } })
    expect(authorizeMmoommControllerWrite(state, { ...validInput, fencingToken: 0 })).toEqual({
      ok: false,
      code: 'STALE_FENCING_TOKEN'
    })
    expect(authorizeMmoommControllerWrite(state, { ...validInput, controllerId: 'controller-b' })).toEqual({
      ok: false,
      code: 'CONTROLLER_MISMATCH'
    })
    expect(authorizeMmoommControllerWrite(state, { ...validInput, actorUserId: 'user-2' })).toEqual({
      ok: false,
      code: 'SHIP_OWNERSHIP_MISMATCH'
    })
    expect(authorizeMmoommControllerWrite(state, { ...validInput, nowMs: 150 })).toEqual({
      ok: false,
      code: 'LEASE_EXPIRED'
    })
    expect(authorizeMmoommControllerWrite(createMmoommControllerLeaseState(ship), { ...validInput, fencingToken: 0 })).toEqual({
      ok: false,
      code: 'LEASE_NOT_ACTIVE'
    })
  })

  it('rejects malformed inputs and prevents fencing-token overflow', () => {
    const state = createMmoommControllerLeaseState(ship)
    expect(transitionMmoommControllerLease(state, acquireCommand({ nowMs: Number.NaN }))).toMatchObject({
      ok: false,
      code: 'INVALID_TIMESTAMP'
    })
    expect(transitionMmoommControllerLease(state, acquireCommand({ controllerId: '  ' }))).toMatchObject({
      ok: false,
      code: 'INVALID_CONTROLLER_ID'
    })
    expect(transitionMmoommControllerLease(state, acquireCommand({ leaseDurationMs: Number.POSITIVE_INFINITY }))).toMatchObject({
      ok: false,
      code: 'INVALID_LEASE_DURATION'
    })
    expect(
      transitionMmoommControllerLease(
        createMmoommControllerLeaseState({ ...ship, fencingToken: Number.MAX_SAFE_INTEGER }),
        acquireCommand()
      )
    ).toMatchObject({ ok: false, code: 'FENCING_TOKEN_EXHAUSTED' })
    expect(transitionMmoommControllerLease({ ...state, fencingToken: -1 } as MmoommControllerLeaseState, acquireCommand())).toMatchObject({
      ok: false,
      code: 'INVALID_STATE'
    })
    expect(transitionMmoommControllerLease({ ...state, lease: {} } as MmoommControllerLeaseState, acquireCommand())).toMatchObject({
      ok: false,
      code: 'INVALID_STATE'
    })
    expect(
      transitionMmoommControllerLease(state, { ...acquireCommand(), type: 'unsupported' } as unknown as MmoommControllerLeaseCommand)
    ).toMatchObject({ ok: false, code: 'INVALID_COMMAND' })
  })
})
