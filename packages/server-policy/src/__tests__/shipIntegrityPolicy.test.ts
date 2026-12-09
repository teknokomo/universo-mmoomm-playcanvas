import { describe, expect, it } from 'vitest'
import {
  createMmoommShipIntegrityState,
  MAX_MMOOMM_SHIP_INTEGRITY_HISTORY,
  MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_TYPES,
  MMOOMM_SHIP_ASSET_LOSS_POLICY,
  transitionMmoommShipIntegrity,
  type MmoommShipIntegrityCommand,
  type MmoommShipIntegrityResolvedAuthorization,
  type MmoommShipIntegrityResolvedRepairContext,
  type MmoommShipIntegritySnapshot,
  type MmoommShipIntegrityState
} from '../shipIntegrityPolicy.js'

const shipId = '019b1c2d-3456-7abc-8def-1234567890a1'
const ownerUserId = '550e8400-e29b-41d4-a716-446655440009'
const hazardId = '019b1c2d-3456-7abc-8def-1234567890a3'
const stationId = '019b1c2d-3456-7abc-8def-1234567890a4'
const otherShipId = '019b1c2d-3456-7abc-8def-1234567890a5'
const otherUserId = '550e8400-e29b-41d4-a716-44665544000a'

const snapshot: MmoommShipIntegritySnapshot = {
  shipId,
  ownerUserId,
  maxIntegrity: 100,
  defenseRating: 8,
  testHazard: { hazardId, damagePerActivation: 30, cooldownMs: 1_000 },
  repairPolicy: { resourceCostPerIntegrity: { alloy: 2, credits: 3 } }
}

const authorization: MmoommShipIntegrityResolvedAuthorization = {
  actorUserId: ownerUserId,
  shipId,
  shipOwnerUserId: ownerUserId
}

const repairContext: MmoommShipIntegrityResolvedRepairContext = {
  stationId,
  dockedShipId: shipId,
  repairServiceEnabled: true,
  actorAuthorized: true,
  payerBalances: { alloy: 100, credits: 100, spareParts: 4 }
}

const createState = (overrides: Partial<MmoommShipIntegritySnapshot> = {}): MmoommShipIntegrityState => {
  const result = createMmoommShipIntegrityState({ ...snapshot, ...overrides })
  if (!result.ok) throw new Error(`Unexpected state fixture failure: ${result.code}`)
  return result.state
}

const hazardCommand = (operationId: string, expectedRevision: number, nowMs: number): MmoommShipIntegrityCommand => ({
  type: 'trigger_test_hazard',
  operationId,
  expectedRevision,
  nowMs
})

const repairCommand = (
  operationId: string,
  expectedRevision: number,
  nowMs: number,
  integrityPoints: number
): MmoommShipIntegrityCommand => ({
  type: 'repair_at_station',
  operationId,
  expectedRevision,
  nowMs,
  stationId,
  integrityPoints
})

const requireSuccess = (result: ReturnType<typeof transitionMmoommShipIntegrity>) => {
  if (!result.ok) throw new Error(`Unexpected transition failure: ${result.code}`)
  return result
}

describe('MMOOMM ship-integrity policy', () => {
  it('applies only configured hazard damage, mitigates it with defense, and returns a revision CAS', () => {
    const initial = createState()
    const result = requireSuccess(
      transitionMmoommShipIntegrity(initial, hazardCommand('019b1c2d-3456-7abc-8def-1234567890b1', 0, 100), authorization)
    )

    expect(result.state.integrity).toBe(78)
    expect(result.event).toMatchObject({
      type: 'test_hazard_damage',
      hazardId,
      rawDamage: 30,
      damageAfterDefense: 22,
      damageApplied: 22,
      integrityBefore: 100,
      integrityAfter: 78
    })
    expect(result.hostCommands).toEqual([{ type: 'compare_and_set_ship_integrity', expectedRevision: 0, nextState: result.state }])
    expect(result.state.assetLossPolicy).toBe(MMOOMM_SHIP_ASSET_LOSS_POLICY)
    expect(initial.integrity).toBe(100)
    expect(initial.events).toHaveLength(0)
    expect(result.event).toBe(result.state.events[0])
    expect(Object.isFrozen(result.state.events[0])).toBe(true)
  })

  it('allows repeat hits only after cooldown and retains a disabled zero-integrity ship', () => {
    const initial = createState({
      defenseRating: 10,
      testHazard: { hazardId, damagePerActivation: 60, cooldownMs: 1_000 }
    })
    const first = requireSuccess(
      transitionMmoommShipIntegrity(initial, hazardCommand('019b1c2d-3456-7abc-8def-1234567890b2', 0, 100), authorization)
    )
    const early = transitionMmoommShipIntegrity(first.state, hazardCommand('019b1c2d-3456-7abc-8def-1234567890b3', 1, 1_099), authorization)
    const second = requireSuccess(
      transitionMmoommShipIntegrity(first.state, hazardCommand('019b1c2d-3456-7abc-8def-1234567890b4', 1, 1_100), authorization)
    )
    const afterDisabled = transitionMmoommShipIntegrity(
      second.state,
      hazardCommand('019b1c2d-3456-7abc-8def-1234567890b5', 2, 2_100),
      authorization
    )

    expect(early).toEqual({ ok: false, code: 'HAZARD_COOLDOWN', hostCommands: [] })
    expect(second.state.integrity).toBe(0)
    expect(second.state.assetLossPolicy).toBe('retain-disabled')
    expect(second.state.events).toHaveLength(2)
    expect(afterDisabled).toEqual({ ok: false, code: 'SHIP_DISABLED', hostCommands: [] })
  })

  it('replays the same operation without another CAS and rejects conflicting reuse of its UUID v7', () => {
    const initial = createState()
    const command = hazardCommand('019b1c2d-3456-7abc-8def-1234567890b6', 0, 100)
    const first = requireSuccess(transitionMmoommShipIntegrity(initial, command, authorization))
    const replay = requireSuccess(transitionMmoommShipIntegrity(first.state, { ...command, nowMs: 500 }, authorization))
    const conflict = transitionMmoommShipIntegrity(first.state, hazardCommand(command.operationId, 1, 101), authorization)

    expect(replay.changed).toBe(false)
    expect(replay.replayed).toBe(true)
    expect(replay.state).toEqual(first.state)
    expect(replay.event).toEqual(first.event)
    expect(replay.hostCommands).toEqual([])
    expect(conflict).toEqual({ ok: false, code: 'OPERATION_ID_CONFLICT', hostCommands: [] })
  })

  it('repairs only with resolved station facts and emits one atomic resource-plus-state intent', () => {
    const damaged = requireSuccess(
      transitionMmoommShipIntegrity(createState(), hazardCommand('019b1c2d-3456-7abc-8def-1234567890b7', 0, 100), authorization)
    )
    const command = repairCommand('019b1c2d-3456-7abc-8def-1234567890b8', 1, 200, 20)
    const result = requireSuccess(transitionMmoommShipIntegrity(damaged.state, command, authorization, repairContext))

    expect(result.state.integrity).toBe(98)
    expect(result.event).toMatchObject({
      type: 'station_repair',
      stationId,
      integrityRestored: 20,
      integrityBefore: 78,
      integrityAfter: 98,
      resourceCosts: { alloy: 40, credits: 60 }
    })
    expect(result.hostCommands).toEqual([
      {
        type: 'compare_and_set_ship_integrity_and_repair_resources',
        expectedRevision: 1,
        actorUserId: ownerUserId,
        stationId,
        expectedPayerBalances: { alloy: 100, credits: 100, spareParts: 4 },
        nextPayerBalances: { alloy: 60, credits: 40, spareParts: 4 },
        nextState: result.state
      }
    ])
    expect(repairContext.payerBalances).toEqual({ alloy: 100, credits: 100, spareParts: 4 })
  })

  it('replays a committed repair without requiring fresh wallet balances or station commands', () => {
    const damaged = requireSuccess(
      transitionMmoommShipIntegrity(createState(), hazardCommand('019b1c2d-3456-7abc-8def-1234567890b9', 0, 100), authorization)
    )
    const command = repairCommand('019b1c2d-3456-7abc-8def-1234567890ba', 1, 200, 20)
    const first = requireSuccess(transitionMmoommShipIntegrity(damaged.state, command, authorization, repairContext))
    const replay = requireSuccess(transitionMmoommShipIntegrity(first.state, command, authorization))

    expect(replay.replayed).toBe(true)
    expect(replay.event).toEqual(first.event)
    expect(replay.hostCommands).toEqual([])
  })

  it('does not treat inherited object properties as payer resources', () => {
    const state = createState({
      initialIntegrity: 0,
      repairPolicy: { resourceCostPerIntegrity: { constructor: 1 } }
    })
    const result = transitionMmoommShipIntegrity(state, repairCommand('019b1c2d-3456-7abc-8def-1234567890c3', 0, 100, 1), authorization, {
      stationId,
      dockedShipId: shipId,
      repairServiceEnabled: true,
      actorAuthorized: true,
      payerBalances: {}
    })

    expect(result).toEqual({ ok: false, code: 'INSUFFICIENT_REPAIR_RESOURCES', hostCommands: [] })
    expect(state.integrity).toBe(0)
    expect(state.operations).toHaveLength(0)
  })

  it('fails closed for unauthorized owners, undocked ships, disabled station service, and insufficient resources', () => {
    const damaged = requireSuccess(
      transitionMmoommShipIntegrity(createState(), hazardCommand('019b1c2d-3456-7abc-8def-1234567890bb', 0, 100), authorization)
    )
    const repair = repairCommand('019b1c2d-3456-7abc-8def-1234567890bc', 1, 200, 20)
    const unauthorized = transitionMmoommShipIntegrity(
      damaged.state,
      repair,
      {
        ...authorization,
        actorUserId: otherUserId
      },
      repairContext
    )
    const wrongDock = transitionMmoommShipIntegrity(damaged.state, repair, authorization, {
      ...repairContext,
      dockedShipId: otherShipId
    })
    const disabledStation = transitionMmoommShipIntegrity(damaged.state, repair, authorization, {
      ...repairContext,
      repairServiceEnabled: false
    })
    const deniedStationAccess = transitionMmoommShipIntegrity(damaged.state, repair, authorization, {
      ...repairContext,
      actorAuthorized: false
    })
    const insufficient = transitionMmoommShipIntegrity(damaged.state, repair, authorization, {
      ...repairContext,
      payerBalances: { alloy: 39, credits: 100 }
    })

    expect(unauthorized).toEqual({ ok: false, code: 'SHIP_OWNERSHIP_MISMATCH', hostCommands: [] })
    expect(wrongDock).toEqual({ ok: false, code: 'STATION_REPAIR_NOT_AUTHORIZED', hostCommands: [] })
    expect(disabledStation).toEqual({ ok: false, code: 'STATION_REPAIR_NOT_AUTHORIZED', hostCommands: [] })
    expect(deniedStationAccess).toEqual({ ok: false, code: 'STATION_REPAIR_NOT_AUTHORIZED', hostCommands: [] })
    expect(insufficient).toEqual({ ok: false, code: 'INSUFFICIENT_REPAIR_RESOURCES', hostCommands: [] })
    expect(damaged.state.integrity).toBe(78)
    expect(damaged.state.revision).toBe(1)
  })

  it('rejects stale revisions, over-repair, malformed resource quantities, and client-supplied authority or damage', () => {
    const damaged = requireSuccess(
      transitionMmoommShipIntegrity(createState(), hazardCommand('019b1c2d-3456-7abc-8def-1234567890bd', 0, 100), authorization)
    )
    const stale = transitionMmoommShipIntegrity(
      damaged.state,
      repairCommand('019b1c2d-3456-7abc-8def-1234567890be', 0, 200, 20),
      authorization,
      repairContext
    )
    const overRepair = transitionMmoommShipIntegrity(
      damaged.state,
      repairCommand('019b1c2d-3456-7abc-8def-1234567890bf', 1, 200, 23),
      authorization,
      repairContext
    )
    const malformedResources = transitionMmoommShipIntegrity(
      damaged.state,
      repairCommand('019b1c2d-3456-7abc-8def-1234567890c1', 1, 200, 20),
      authorization,
      { ...repairContext, payerBalances: { alloy: 1.5, credits: 100 } } as unknown as MmoommShipIntegrityResolvedRepairContext
    )
    const clientDamage = {
      ...hazardCommand('019b1c2d-3456-7abc-8def-1234567890c2', 1, 200),
      damage: 1,
      actorUserId: ownerUserId
    } as unknown as MmoommShipIntegrityCommand

    expect(stale).toEqual({ ok: false, code: 'STALE_REVISION', hostCommands: [] })
    expect(overRepair).toEqual({ ok: false, code: 'REPAIR_EXCEEDS_MISSING_INTEGRITY', hostCommands: [] })
    expect(malformedResources).toEqual({ ok: false, code: 'INVALID_RESOURCE_BALANCES', hostCommands: [] })
    expect(transitionMmoommShipIntegrity(damaged.state, clientDamage, authorization)).toEqual({
      ok: false,
      code: 'INVALID_COMMAND',
      hostCommands: []
    })
  })

  it('bounds repair resource categories and requires UUID v7 ship identities', () => {
    const tooManyResources = Object.fromEntries(
      Array.from({ length: MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_TYPES + 1 }, (_, index) => [`part${index}`, 1])
    )
    const invalidResourceSnapshot = createMmoommShipIntegrityState({
      ...snapshot,
      repairPolicy: { resourceCostPerIntegrity: tooManyResources }
    } as unknown as MmoommShipIntegritySnapshot)
    const invalidShipIdentity = createMmoommShipIntegrityState({ ...snapshot, shipId: '018f0f86-5000-4000-8000-000000000001' })
    const invalidOperation = transitionMmoommShipIntegrity(
      createState(),
      hazardCommand('018f0f86-5000-4000-8000-000000000001', 0, 1),
      authorization
    )
    const nonCanonicalOperation = transitionMmoommShipIntegrity(
      createState(),
      hazardCommand('019b1c2d-3456-7abc-8def-1234567890B1', 0, 1),
      authorization
    )

    expect(invalidResourceSnapshot).toEqual({ ok: false, code: 'INVALID_SNAPSHOT' })
    expect(invalidShipIdentity).toEqual({ ok: false, code: 'INVALID_SNAPSHOT' })
    expect(invalidOperation).toEqual({ ok: false, code: 'INVALID_COMMAND', hostCommands: [] })
    expect(nonCanonicalOperation).toEqual({ ok: false, code: 'INVALID_COMMAND', hostCommands: [] })
  })

  it('caps damage events and receipts without evicting accepted operation IDs', () => {
    let state = createState({
      defenseRating: 1,
      testHazard: { hazardId, damagePerActivation: 1, cooldownMs: 1 }
    })
    for (let index = 0; index < MAX_MMOOMM_SHIP_INTEGRITY_HISTORY; index += 1) {
      const suffix = String(index + 1).padStart(12, '0')
      const operationId = `019b1c2d-3456-7abc-8def-${suffix}`
      state = requireSuccess(transitionMmoommShipIntegrity(state, hazardCommand(operationId, state.revision, index), authorization)).state
    }
    const full = transitionMmoommShipIntegrity(
      state,
      hazardCommand('019b1c2d-3456-7abc-8def-000000000129', state.revision, MAX_MMOOMM_SHIP_INTEGRITY_HISTORY),
      authorization
    )
    const replay = requireSuccess(
      transitionMmoommShipIntegrity(state, hazardCommand('019b1c2d-3456-7abc-8def-000000000001', 0, 500), authorization)
    )

    expect(state.events).toHaveLength(MAX_MMOOMM_SHIP_INTEGRITY_HISTORY)
    expect(state.operations).toHaveLength(MAX_MMOOMM_SHIP_INTEGRITY_HISTORY)
    expect(full).toEqual({ ok: false, code: 'INTEGRITY_HISTORY_FULL', hostCommands: [] })
    expect(replay.replayed).toBe(true)
    expect(replay.hostCommands).toEqual([])
  })
})
