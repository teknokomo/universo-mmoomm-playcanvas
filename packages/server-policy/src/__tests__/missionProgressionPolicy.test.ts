import { describe, expect, it } from 'vitest'
import {
  MAX_MMOOMM_MISSION_EVENTS,
  MAX_MMOOMM_MISSION_OBJECTIVES,
  MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS,
  MAX_MMOOMM_MISSION_OPERATIONS,
  mmoommMissionDefinitionSchema,
  mmoommMissionProgressionStateSchema,
  type MmoommMissionProgressionResult,
  createMmoommMissionProgressionState,
  transitionMmoommMissionProgression
} from '../missionProgressionPolicy'

const uuid = (suffix: number): string => '019ccefc-2f7b-7b36-82f4-85cdb132' + String(suffix).padStart(4, '0')
const missionId = uuid(1)
const organizationId = uuid(2)
const subjectUserId = '550e8400-e29b-41d4-a716-44665544000b'
const npcDefinitionId = uuid(4)
const itemDefinitionId = uuid(5)
const prerequisiteMissionId = uuid(6)
const locationId = uuid(7)
let nextIdentifier = 1_000

const nextUuid = (): string => uuid(nextIdentifier++)

const ownerScope = { type: 'organization' as const, organizationId }
const eligible = { characterLevel: 5, completedMissionIds: [] as string[] }

const defaultDefinition = (overrides: Record<string, unknown> = {}) => ({
  missionId,
  version: 1,
  ownerScope,
  eligibility: {
    minimumCharacterLevel: 1,
    requiredCompletedMissionIds: []
  },
  objectives: [
    {
      objectiveId: uuid(10),
      type: 'npc_defeated',
      npcDefinitionId,
      targetCount: 2
    },
    {
      objectiveId: uuid(11),
      type: 'item_delivered',
      itemDefinitionId,
      targetCount: 3
    }
  ],
  deadlineMs: 10_000,
  repeatability: {
    mode: 'repeatable',
    cooldownMs: 100,
    reofferAfter: ['declined', 'abandoned', 'expired', 'reward_claimed']
  },
  reward: {
    experience: 50,
    currencies: [{ currencyCode: 'CREDITS', amount: 100 }],
    items: [{ itemDefinitionId: uuid(12), quantity: 2 }]
  },
  ...overrides
})

const expectCreated = (input: unknown) => {
  const result = createMmoommMissionProgressionState(input)
  if (!result.ok) throw new Error('Mission initialization failed: ' + result.code)
  return result
}

const expectSuccess = (result: MmoommMissionProgressionResult) => {
  if (!result.ok) throw new Error('Mission transition failed: ' + result.code)
  return result
}

const createState = (definition: unknown = defaultDefinition(), completedMissionIds: string[] = []) =>
  expectCreated({
    operationId: nextUuid(),
    definition,
    ownerScope,
    subjectUserId,
    nowMs: 1_000,
    eligibility: { ...eligible, completedMissionIds }
  })

const makeCommand = (
  state: ReturnType<typeof createState>['state'],
  type: string,
  nowMs: number,
  fields: Record<string, unknown> = {}
) => ({
  type,
  operationId: nextUuid(),
  missionId: state.missionId,
  missionVersion: state.missionVersion,
  ownerScope: state.ownerScope,
  subjectUserId: state.subjectUserId,
  expectedRevision: state.revision,
  nowMs,
  ...fields
})

const acceptState = (definition: unknown = defaultDefinition()) => {
  const initial = createState(definition).state
  const accepted = expectSuccess(
    transitionMmoommMissionProgression(definition, initial, makeCommand(initial, 'accept', 1_000, { eligibility: eligible }))
  )
  return accepted.state
}

const hostEvent = (
  state: ReturnType<typeof acceptState>,
  type: string,
  fields: Record<string, unknown>,
  overrides: Record<string, unknown> = {}
) => {
  const occurredAtMs = state.acceptedAtMs === null ? 1_001 : state.acceptedAtMs + 1
  return {
    eventId: nextUuid(),
    missionId: state.missionId,
    missionVersion: state.missionVersion,
    ownerScope: state.ownerScope,
    subjectUserId: state.subjectUserId,
    attempt: state.attempt,
    occurredAtMs,
    verification: {
      status: 'verified',
      source: 'authoritative_host',
      verifiedAtMs: occurredAtMs
    },
    type,
    ...fields,
    ...overrides
  }
}

describe('MMOOMM mission progression policy', () => {
  it('creates an eligible available offer and replays operation and event IDs idempotently', () => {
    const definition = defaultDefinition()
    const created = createState(definition)
    expect(created.state).toMatchObject({ status: 'available', revision: 0, attempt: 1 })
    expect(created.hostIntents).toMatchObject([
      { type: 'create_mission_progression', operationId: created.state.operations[0].operationId }
    ])

    const acceptCommand = makeCommand(created.state, 'accept', 1_000, { eligibility: eligible })
    const accepted = expectSuccess(transitionMmoommMissionProgression(definition, created.state, acceptCommand))
    expect(accepted.state.status).toBe('accepted')

    const operationReplay = expectSuccess(transitionMmoommMissionProgression(definition, accepted.state, acceptCommand))
    expect(operationReplay).toMatchObject({ changed: false, replayed: true, hostIntents: [] })
    expect(operationReplay.state).toEqual(accepted.state)

    const event = hostEvent(accepted.state, 'npc_defeated', { npcDefinitionId, quantity: 1 })
    const progressCommand = makeCommand(accepted.state, 'progress', 1_001, { event })
    const progressed = expectSuccess(transitionMmoommMissionProgression(definition, accepted.state, progressCommand))
    expect(progressed.state.counters.find((counter) => counter.objectiveId === uuid(10))?.count).toBe(1)

    const progressReplay = expectSuccess(transitionMmoommMissionProgression(definition, progressed.state, progressCommand))
    expect(progressReplay).toMatchObject({ changed: false, replayed: true, hostIntents: [] })

    const sameEventNewOperation = expectSuccess(
      transitionMmoommMissionProgression(definition, progressed.state, makeCommand(progressed.state, 'progress', 1_002, { event }))
    )
    expect(sameEventNewOperation.state.counters.find((counter) => counter.objectiveId === uuid(10))?.count).toBe(1)

    const conflictingEvent = { ...event, quantity: 2 }
    expect(
      transitionMmoommMissionProgression(
        definition,
        sameEventNewOperation.state,
        makeCommand(sameEventNewOperation.state, 'progress', 1_003, { event: conflictingEvent })
      )
    ).toMatchObject({ ok: false, code: 'EVENT_ID_CONFLICT', hostIntents: [] })

    expect(transitionMmoommMissionProgression(definition, accepted.state, { ...acceptCommand, nowMs: 1_001 })).toMatchObject({
      ok: false,
      code: 'OPERATION_ID_CONFLICT',
      hostIntents: []
    })
  })

  it('rejects unverified or client claimed progress events at the strict host boundary', () => {
    const definition = defaultDefinition()
    const accepted = acceptState(definition)
    const spoofedEvent = hostEvent(
      accepted,
      'npc_defeated',
      { npcDefinitionId, quantity: 1 },
      {
        verification: {
          status: 'client_claimed',
          source: 'client',
          verifiedAtMs: 1_002
        }
      }
    )
    const before = structuredClone(accepted)

    const result = transitionMmoommMissionProgression(
      definition,
      accepted,
      makeCommand(accepted, 'progress', 1_002, { event: spoofedEvent })
    )
    expect(result).toMatchObject({ ok: false, code: 'INVALID_VERIFIED_HOST_EVENT', hostIntents: [] })
    expect(accepted).toEqual(before)

    const invalidEventId = hostEvent(
      accepted,
      'npc_defeated',
      { npcDefinitionId, quantity: 1 },
      { eventId: '00000000-0000-4000-8000-000000000000' }
    )
    expect(
      transitionMmoommMissionProgression(definition, accepted, makeCommand(accepted, 'progress', 1_002, { event: invalidEventId }))
    ).toMatchObject({ ok: false, code: 'INVALID_VERIFIED_HOST_EVENT' })
  })

  it('accumulates multiple typed objectives and completes only when every counter reaches its target', () => {
    const definition = defaultDefinition()
    const accepted = acceptState(definition)
    const npcEvent = hostEvent(accepted, 'npc_defeated', { npcDefinitionId, quantity: 2 })
    const afterNpc = expectSuccess(
      transitionMmoommMissionProgression(definition, accepted, makeCommand(accepted, 'progress', 1_002, { event: npcEvent }))
    )
    expect(afterNpc.state.status).toBe('accepted')
    expect(afterNpc.state.counters).toEqual([
      { objectiveId: uuid(10), count: 2 },
      { objectiveId: uuid(11), count: 0 }
    ])

    const itemEvent = hostEvent(
      afterNpc.state,
      'item_delivered',
      { itemDefinitionId, quantity: 3 },
      { occurredAtMs: 1_003, verification: { status: 'verified', source: 'authoritative_host', verifiedAtMs: 1_003 } }
    )
    const completed = expectSuccess(
      transitionMmoommMissionProgression(definition, afterNpc.state, makeCommand(afterNpc.state, 'progress', 1_003, { event: itemEvent }))
    )
    expect(completed.state.status).toBe('completed')
    expect(completed.state.counters).toEqual([
      { objectiveId: uuid(10), count: 2 },
      { objectiveId: uuid(11), count: 3 }
    ])
  })

  it('enforces the acceptance deadline, accepts an event at the boundary, and expires after it', () => {
    const definition = defaultDefinition({ deadlineMs: 100 })
    const accepted = acceptState(definition)
    expect(accepted.deadlineAtMs).toBe(1_100)

    const boundaryEvent = hostEvent(
      accepted,
      'npc_defeated',
      { npcDefinitionId, quantity: 2 },
      { occurredAtMs: 1_100, verification: { status: 'verified', source: 'authoritative_host', verifiedAtMs: 1_100 } }
    )
    const boundaryProgress = expectSuccess(
      transitionMmoommMissionProgression(definition, accepted, makeCommand(accepted, 'progress', 1_100, { event: boundaryEvent }))
    )
    expect(boundaryProgress.state.status).toBe('accepted')

    const lateEvent = hostEvent(
      boundaryProgress.state,
      'item_delivered',
      { itemDefinitionId, quantity: 3 },
      { occurredAtMs: 1_101, verification: { status: 'verified', source: 'authoritative_host', verifiedAtMs: 1_101 } }
    )
    expect(
      transitionMmoommMissionProgression(
        definition,
        boundaryProgress.state,
        makeCommand(boundaryProgress.state, 'progress', 1_101, { event: lateEvent })
      )
    ).toMatchObject({ ok: false, code: 'MISSION_DEADLINE_EXCEEDED' })

    const expired = expectSuccess(
      transitionMmoommMissionProgression(definition, boundaryProgress.state, makeCommand(boundaryProgress.state, 'expire', 1_101))
    )
    expect(expired.state.status).toBe('expired')
    expect(expired.state.reofferAtMs).toBe(1_201)
  })

  it('declines and re-offers only after configured cooldown and current eligibility', () => {
    const definition = defaultDefinition({
      eligibility: {
        minimumCharacterLevel: 3,
        requiredCompletedMissionIds: [prerequisiteMissionId]
      }
    })
    const initial = createState(definition, [prerequisiteMissionId]).state
    const declined = expectSuccess(transitionMmoommMissionProgression(definition, initial, makeCommand(initial, 'decline', 1_005)))
    expect(declined.state).toMatchObject({ status: 'declined', reofferAtMs: 1_105 })

    expect(
      transitionMmoommMissionProgression(
        definition,
        declined.state,
        makeCommand(declined.state, 'reoffer', 1_104, {
          eligibility: { characterLevel: 5, completedMissionIds: [prerequisiteMissionId] }
        })
      )
    ).toMatchObject({ ok: false, code: 'COOLDOWN_ACTIVE' })

    expect(
      transitionMmoommMissionProgression(
        definition,
        declined.state,
        makeCommand(declined.state, 'reoffer', 1_105, { eligibility: eligible })
      )
    ).toMatchObject({ ok: false, code: 'MISSION_NOT_ELIGIBLE' })

    const reoffered = expectSuccess(
      transitionMmoommMissionProgression(
        definition,
        declined.state,
        makeCommand(declined.state, 'reoffer', 1_105, {
          eligibility: { characterLevel: 5, completedMissionIds: [prerequisiteMissionId] }
        })
      )
    )
    expect(reoffered.state.operations.at(-1)?.attempt).toBe(2)
    expect(reoffered.state).toMatchObject({
      status: 'available',
      attempt: 2,
      offeredAtMs: 1_105,
      acceptedAtMs: null,
      terminalAtMs: null,
      counters: [
        { objectiveId: uuid(10), count: 0 },
        { objectiveId: uuid(11), count: 0 }
      ]
    })
  })

  it('claims the bounded reward once and returns a host grant intent keyed by the operation ID', () => {
    const definition = defaultDefinition({
      deadlineMs: 100,
      objectives: [{ objectiveId: uuid(20), type: 'location_discovered', locationId, targetCount: 1 }]
    })
    const accepted = acceptState(definition)
    const event = hostEvent(accepted, 'location_discovered', { locationId })
    const completed = expectSuccess(
      transitionMmoommMissionProgression(definition, accepted, makeCommand(accepted, 'progress', 1_002, { event }))
    )
    const claimCommand = makeCommand(completed.state, 'claim_reward', 1_200)
    const claimed = expectSuccess(transitionMmoommMissionProgression(definition, completed.state, claimCommand))
    expect(claimed.state.status).toBe('reward_claimed')
    expect(claimed.hostIntents).toHaveLength(2)
    expect(claimed.hostIntents[1]).toMatchObject({
      type: 'grant_mission_reward',
      idempotencyKey: claimCommand.operationId,
      missionId,
      missionVersion: 1,
      subjectUserId
    })

    expect(transitionMmoommMissionProgression(definition, claimed.state, makeCommand(claimed.state, 'claim_reward', 1_201))).toMatchObject({
      ok: false,
      code: 'REWARD_ALREADY_CLAIMED',
      hostIntents: []
    })

    expect(transitionMmoommMissionProgression(definition, claimed.state, claimCommand)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      hostIntents: []
    })
  })

  it('rejects mission, version, subject, and owner-scope mismatches in commands and host events', () => {
    const definition = defaultDefinition()
    const accepted = acceptState(definition)

    expect(
      transitionMmoommMissionProgression(definition, accepted, { ...makeCommand(accepted, 'abandon', 1_001), missionId: uuid(30) })
    ).toMatchObject({ ok: false, code: 'MISSION_ID_MISMATCH' })
    expect(
      transitionMmoommMissionProgression(definition, accepted, { ...makeCommand(accepted, 'abandon', 1_001), missionVersion: 2 })
    ).toMatchObject({ ok: false, code: 'MISSION_VERSION_MISMATCH' })
    expect(
      transitionMmoommMissionProgression(definition, accepted, { ...makeCommand(accepted, 'abandon', 1_001), subjectUserId: uuid(31) })
    ).toMatchObject({ ok: false, code: 'SUBJECT_MISMATCH' })
    expect(
      transitionMmoommMissionProgression(definition, accepted, {
        ...makeCommand(accepted, 'abandon', 1_001),
        ownerScope: { type: 'organization', organizationId: uuid(32) }
      })
    ).toMatchObject({ ok: false, code: 'OWNER_SCOPE_MISMATCH' })

    const eventWithWrongVersion = hostEvent(accepted, 'npc_defeated', { npcDefinitionId, quantity: 1 }, { missionVersion: 2 })
    expect(
      transitionMmoommMissionProgression(definition, accepted, makeCommand(accepted, 'progress', 1_002, { event: eventWithWrongVersion }))
    ).toMatchObject({ ok: false, code: 'MISSION_VERSION_MISMATCH' })

    const eventWithWrongScope = hostEvent(accepted, 'npc_defeated', { npcDefinitionId, quantity: 1 }, { ownerScope: { type: 'system' } })
    expect(
      transitionMmoommMissionProgression(definition, accepted, makeCommand(accepted, 'progress', 1_002, { event: eventWithWrongScope }))
    ).toMatchObject({ ok: false, code: 'OWNER_SCOPE_MISMATCH' })

    expect(
      transitionMmoommMissionProgression(defaultDefinition({ version: 2 }), accepted, {
        ...makeCommand(accepted, 'abandon', 1_001),
        missionVersion: 2
      })
    ).toMatchObject({ ok: false, code: 'MISSION_VERSION_MISMATCH' })

    expect(
      createMmoommMissionProgressionState({
        operationId: nextUuid(),
        definition,
        ownerScope: { type: 'system' },
        subjectUserId,
        nowMs: 1_000,
        eligibility: eligible
      })
    ).toMatchObject({ ok: false, code: 'OWNER_SCOPE_MISMATCH' })
  })

  it('supports system-owned missions and the accepted to abandoned to re-offered path', () => {
    const definition = defaultDefinition({ ownerScope: { type: 'system' } })
    const initial = expectCreated({
      operationId: nextUuid(),
      definition,
      ownerScope: { type: 'system' },
      subjectUserId,
      nowMs: 1_000,
      eligibility: eligible
    }).state
    const accepted = expectSuccess(
      transitionMmoommMissionProgression(definition, initial, makeCommand(initial, 'accept', 1_000, { eligibility: eligible }))
    )
    const abandoned = expectSuccess(
      transitionMmoommMissionProgression(definition, accepted.state, makeCommand(accepted.state, 'abandon', 1_001))
    )
    expect(abandoned.state).toMatchObject({ status: 'abandoned', reofferAtMs: 1_101 })

    const reoffered = expectSuccess(
      transitionMmoommMissionProgression(
        definition,
        abandoned.state,
        makeCommand(abandoned.state, 'reoffer', 1_101, { eligibility: eligible })
      )
    )
    expect(reoffered.state).toMatchObject({ status: 'available', attempt: 2, ownerScope: { type: 'system' } })
  })

  it('rejects invalid definition, state, counter, JSON, and ledger bounds', () => {
    const tooManyObjectives = defaultDefinition({
      objectives: Array.from({ length: MAX_MMOOMM_MISSION_OBJECTIVES + 1 }, (_, index) => ({
        objectiveId: uuid(100 + index),
        type: 'npc_defeated',
        npcDefinitionId,
        targetCount: 1
      }))
    })
    expect(mmoommMissionDefinitionSchema.safeParse(tooManyObjectives).success).toBe(false)
    expect(mmoommMissionDefinitionSchema.safeParse({ ...defaultDefinition(), extra: 'rejected' }).success).toBe(false)

    expect(
      mmoommMissionDefinitionSchema.safeParse({ ...defaultDefinition(), missionId: '00000000-0000-4000-8000-000000000000' }).success
    ).toBe(false)
    expect(
      createMmoommMissionProgressionState({
        operationId: '00000000-0000-4000-8000-000000000000',
        definition: defaultDefinition(),
        ownerScope,
        subjectUserId,
        nowMs: 1_000,
        eligibility: eligible
      })
    ).toMatchObject({ ok: false, code: 'INVALID_COMMAND' })

    const tooLargeReward = defaultDefinition({
      reward: {
        experience: 0,
        currencies: [],
        items: Array.from({ length: 17 }, (_, index) => ({
          itemDefinitionId: uuid(200 + index),
          quantity: 1
        }))
      }
    })
    expect(mmoommMissionDefinitionSchema.safeParse(tooLargeReward).success).toBe(false)

    const initial = createState().state
    const invalidCounters = {
      ...initial,
      counters: Array.from({ length: MAX_MMOOMM_MISSION_OBJECTIVES + 1 }, (_, index) => ({
        objectiveId: uuid(300 + index),
        count: 0
      }))
    }
    expect(mmoommMissionProgressionStateSchema.safeParse(invalidCounters).success).toBe(false)

    const accepted = acceptState()
    const overTarget = {
      ...accepted,
      counters: accepted.counters.map((counter) => (counter.objectiveId === uuid(10) ? { ...counter, count: 3 } : counter))
    }
    expect(transitionMmoommMissionProgression(defaultDefinition(), overTarget, makeCommand(accepted, 'abandon', 1_001))).toMatchObject({
      ok: false,
      code: 'INVALID_STATE'
    })

    const oversizedState = {
      ...initial,
      revision: MAX_MMOOMM_MISSION_OPERATIONS - 1,
      operations: Array.from({ length: MAX_MMOOMM_MISSION_OPERATIONS }, (_, index) => ({
        operationId: uuid(1_000 + index),
        requestFingerprint: 'x'.repeat(MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS),
        revision: index,
        attempt: 1
      })),
      events: Array.from({ length: MAX_MMOOMM_MISSION_EVENTS }, (_, index) => ({
        eventId: uuid(2_000 + index),
        fingerprint: 'y'.repeat(4_096),
        attempt: 1,
        occurredAtMs: 1_000
      }))
    }
    expect(mmoommMissionProgressionStateSchema.safeParse(oversizedState).success).toBe(false)

    const fullOperationLedger = {
      ...initial,
      revision: MAX_MMOOMM_MISSION_OPERATIONS - 1,
      operations: Array.from({ length: MAX_MMOOMM_MISSION_OPERATIONS }, (_, index) => ({
        operationId: uuid(3_000 + index),
        requestFingerprint: 'valid-bounded-record',
        revision: index,
        attempt: 1
      }))
    }
    expect(
      transitionMmoommMissionProgression(
        defaultDefinition(),
        fullOperationLedger,
        makeCommand(
          { ...initial, revision: MAX_MMOOMM_MISSION_OPERATIONS - 1, operations: fullOperationLedger.operations },
          'decline',
          1_001
        )
      )
    ).toMatchObject({ ok: false, code: 'OPERATION_LEDGER_FULL' })

    const acceptedWithFullEventLedger = {
      ...accepted,
      lastProgressEventAtMs: 1_001,
      lastTransitionAtMs: 1_001,
      events: Array.from({ length: MAX_MMOOMM_MISSION_EVENTS }, (_, index) => ({
        eventId: uuid(4_000 + index),
        fingerprint: 'bounded-event',
        attempt: 1,
        occurredAtMs: 1_001
      }))
    }
    const newEvent = hostEvent(
      acceptedWithFullEventLedger,
      'npc_defeated',
      { npcDefinitionId, quantity: 1 },
      { occurredAtMs: 1_002, verification: { status: 'verified', source: 'authoritative_host', verifiedAtMs: 1_002 } }
    )
    expect(
      transitionMmoommMissionProgression(
        defaultDefinition(),
        acceptedWithFullEventLedger,
        makeCommand(acceptedWithFullEventLedger, 'progress', 1_002, { event: newEvent })
      )
    ).toMatchObject({ ok: false, code: 'EVENT_LEDGER_FULL' })
  })

  it('rejects missing prerequisites and once-only re-offers', () => {
    const gatedDefinition = defaultDefinition({
      eligibility: {
        minimumCharacterLevel: 10,
        requiredCompletedMissionIds: [prerequisiteMissionId]
      }
    })
    expect(
      createMmoommMissionProgressionState({
        operationId: nextUuid(),
        definition: gatedDefinition,
        ownerScope,
        subjectUserId,
        nowMs: 1_000,
        eligibility: eligible
      })
    ).toMatchObject({ ok: false, code: 'MISSION_NOT_ELIGIBLE' })

    const onceDefinition = defaultDefinition({ repeatability: { mode: 'once' } })
    const initial = createState(onceDefinition).state
    const declined = expectSuccess(transitionMmoommMissionProgression(onceDefinition, initial, makeCommand(initial, 'decline', 1_001)))
    expect(
      transitionMmoommMissionProgression(
        onceDefinition,
        declined.state,
        makeCommand(declined.state, 'reoffer', 1_002, { eligibility: eligible })
      )
    ).toMatchObject({ ok: false, code: 'REOFFER_NOT_ALLOWED' })
  })
})
