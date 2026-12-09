import { describe, expect, it } from 'vitest'
import {
  createMmoommGateTransferState,
  transitionMmoommGateTransfer,
  type MmoommGateTransferCommand,
  type MmoommGateTransferState
} from '../index'

const ship = (worldId = 'world-a') => ({ shipId: 'ship-1', ownerUserId: 'user-1', worldId })
const reserveCommand = (overrides: Partial<Extract<MmoommGateTransferCommand, { type: 'reserve' }>> = {}) => ({
  type: 'reserve' as const,
  transferId: 'transfer-1',
  actorUserId: 'user-1',
  ship: ship(),
  sourceWorldId: 'world-a',
  sourceGate: { gateId: 'gate-a', worldId: 'world-a' },
  destinationWorldId: 'world-b',
  destinationGate: { gateId: 'gate-b', worldId: 'world-b' },
  nowMs: 10,
  ...overrides
})

const step = (
  state: MmoommGateTransferState,
  type: 'commit' | 'arrive' | 'cancel' | 'recover',
  worldId: string,
  nowMs: number,
  overrides: Partial<Extract<MmoommGateTransferCommand, { transferId: string }>> = {}
) =>
  transitionMmoommGateTransfer(state, {
    type,
    transferId: 'transfer-1',
    actorUserId: 'user-1',
    ship: ship(worldId),
    nowMs,
    ...overrides
  })

const reserved = () => transitionMmoommGateTransfer(createMmoommGateTransferState(), reserveCommand())

describe('MMOOMM gate transfer policy', () => {
  it('reserves immutably and returns a host compare-and-set intent', () => {
    const initial = createMmoommGateTransferState()
    const result = transitionMmoommGateTransfer(initial, reserveCommand())

    expect(result).toMatchObject({ ok: true, changed: true, transfer: { status: 'reserved', reservedAtMs: 10 } })
    expect(result.hostCommands).toMatchObject([{ type: 'compare_and_set_transfer', expectedStatus: null }])
    expect(initial.transfers).toEqual([])
    expect(result.state.transfers).toHaveLength(1)
    expect(Object.isFrozen(result.state.transfers)).toBe(true)
  })

  it('treats an identical transfer ID as idempotent and rejects reuse for different data', () => {
    const first = reserved()
    expect(first.ok).toBe(true)
    if (!first.ok) return

    const retry = transitionMmoommGateTransfer(first.state, reserveCommand({ nowMs: 99 }))
    expect(retry).toMatchObject({ ok: true, changed: false, transfer: { status: 'reserved' }, hostCommands: [] })

    const conflict = transitionMmoommGateTransfer(
      first.state,
      reserveCommand({ destinationGate: { gateId: 'other-gate', worldId: 'world-b' } })
    )
    expect(conflict).toMatchObject({ ok: false, code: 'TRANSFER_ID_CONFLICT' })
  })

  it.each([
    ['SHIP_OWNERSHIP_MISMATCH', { actorUserId: 'intruder' }],
    ['SOURCE_WORLD_MISMATCH', { ship: ship('world-x') }],
    ['SOURCE_WORLD_MISMATCH', { sourceGate: { gateId: 'gate-a', worldId: 'world-x' } }],
    ['DESTINATION_WORLD_MISMATCH', { destinationGate: { gateId: 'gate-b', worldId: 'world-x' } }],
    ['CROSS_WORLD_REQUIRED', { destinationWorldId: 'world-a', destinationGate: { gateId: 'gate-b', worldId: 'world-a' } }],
    ['INVALID_TRANSFER_ID', { transferId: '   ' }],
    ['INVALID_TIMESTAMP', { nowMs: Number.NaN }]
  ] as const)('rejects invalid reservation input (%s)', (code, overrides) => {
    expect(transitionMmoommGateTransfer(createMmoommGateTransferState(), reserveCommand(overrides))).toMatchObject({ ok: false, code })
  })

  it('commits and arrives once, validating ownership and the destination world', () => {
    const reservation = reserved()
    if (!reservation.ok) throw new Error('reservation failed')

    const committed = step(reservation.state, 'commit', 'world-a', 20)
    expect(committed).toMatchObject({ ok: true, changed: true, transfer: { status: 'committed', committedAtMs: 20 } })
    expect(committed.hostCommands).toMatchObject([{ expectedStatus: 'reserved' }])
    if (!committed.ok) return

    const commitRetry = step(committed.state, 'commit', 'world-a', 21)
    expect(commitRetry).toMatchObject({ ok: true, changed: false, hostCommands: [] })

    const wrongOwner = step(committed.state, 'arrive', 'world-b', 25, { actorUserId: 'intruder' })
    expect(wrongOwner).toMatchObject({ ok: false, code: 'SHIP_OWNERSHIP_MISMATCH' })
    const wrongShip = step(committed.state, 'arrive', 'world-b', 25, {
      ship: { shipId: 'ship-2', ownerUserId: 'user-1', worldId: 'world-b' }
    })
    expect(wrongShip).toMatchObject({ ok: false, code: 'TRANSFER_SHIP_MISMATCH' })
    expect(step(committed.state, 'arrive', 'world-a', 25)).toMatchObject({ ok: false, code: 'SHIP_WORLD_MISMATCH' })

    const arrived = step(committed.state, 'arrive', 'world-b', 30)
    expect(arrived).toMatchObject({ ok: true, changed: true, transfer: { status: 'arrived', arrivedAtMs: 30 } })
    if (!arrived.ok) return
    expect(step(arrived.state, 'arrive', 'world-b', 31)).toMatchObject({ ok: true, changed: false })
    expect(step(arrived.state, 'commit', 'world-b', 32)).toMatchObject({ ok: true, changed: false })
  })

  it('cancels only a source-world reservation and keeps terminal retries idempotent', () => {
    const reservation = reserved()
    if (!reservation.ok) throw new Error('reservation failed')

    expect(step(reservation.state, 'cancel', 'world-b', 20)).toMatchObject({ ok: false, code: 'SHIP_WORLD_MISMATCH' })
    const cancelled = step(reservation.state, 'cancel', 'world-a', 20)
    expect(cancelled).toMatchObject({ ok: true, changed: true, transfer: { status: 'cancelled', cancelledAtMs: 20 } })
    if (!cancelled.ok) return
    expect(step(cancelled.state, 'cancel', 'world-a', 21)).toMatchObject({ ok: true, changed: false })
    expect(step(cancelled.state, 'commit', 'world-a', 22)).toMatchObject({ ok: false, code: 'INVALID_TRANSITION' })

    const committed = step(reservation.state, 'commit', 'world-a', 20)
    if (!committed.ok) throw new Error('commit failed')
    expect(step(committed.state, 'cancel', 'world-a', 21)).toMatchObject({ ok: false, code: 'INVALID_TRANSITION' })
  })

  it('recovers an uncommitted reservation by cancelling it and resumes committed transfers', () => {
    const reservation = reserved()
    if (!reservation.ok) throw new Error('reservation failed')
    const released = step(reservation.state, 'recover', 'world-a', 20)
    expect(released).toMatchObject({ ok: true, changed: true, transfer: { status: 'cancelled', cancelledAtMs: 20 } })

    const committed = step(reservation.state, 'commit', 'world-a', 20)
    if (!committed.ok) throw new Error('commit failed')
    const recovering = step(committed.state, 'recover', 'world-a', 30)
    expect(recovering).toMatchObject({ ok: true, changed: true, transfer: { status: 'recovering', recoveringAtMs: 30 } })
    if (!recovering.ok) return
    expect(step(recovering.state, 'recover', 'world-b', 31)).toMatchObject({ ok: true, changed: false })
    expect(step(recovering.state, 'arrive', 'world-b', 32)).toMatchObject({ ok: true, changed: true, transfer: { status: 'arrived' } })
  })

  it('fails closed for unknown IDs, invalid state, illegal transitions, and out-of-order timestamps', () => {
    const empty = createMmoommGateTransferState()
    expect(step(empty, 'commit', 'world-a', 10)).toMatchObject({ ok: false, code: 'TRANSFER_NOT_FOUND' })

    const invalidState = { transfers: [{ ...reserveCommand(), status: 'reserved' }] } as unknown as MmoommGateTransferState
    expect(transitionMmoommGateTransfer(invalidState, reserveCommand())).toMatchObject({ ok: false, code: 'INVALID_STATE' })
    expect(transitionMmoommGateTransfer({ transfers: [null] } as unknown as MmoommGateTransferState, reserveCommand())).toMatchObject({
      ok: false,
      code: 'INVALID_STATE'
    })
    expect(
      transitionMmoommGateTransfer(reserved().state, { ...reserveCommand(), ship: null } as unknown as MmoommGateTransferCommand)
    ).toMatchObject({ ok: false, code: 'INVALID_SHIP_SNAPSHOT' })
    expect(
      transitionMmoommGateTransfer(empty, { ...reserveCommand(), type: 'unsupported' } as unknown as MmoommGateTransferCommand)
    ).toMatchObject({ ok: false, code: 'INVALID_COMMAND' })

    const reservation = reserved()
    if (!reservation.ok) throw new Error('reservation failed')
    expect(step(reservation.state, 'commit', 'world-a', 9)).toMatchObject({ ok: false, code: 'TIMESTAMP_OUT_OF_ORDER' })
    expect(step(reservation.state, 'arrive', 'world-b', 20)).toMatchObject({ ok: false, code: 'INVALID_TRANSITION' })
    expect(step(reservation.state, 'recover', 'world-b', 20)).toMatchObject({ ok: false, code: 'SHIP_WORLD_MISMATCH' })
  })
})
