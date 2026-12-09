import { describe, expect, it } from 'vitest'
import {
  MAX_REMOTE_FACTORY_OPERATIONS,
  advanceRemoteFactory,
  applyRemoteFactoryOperation,
  createRemoteFactoryState,
  remoteFactoryStateSchema,
  type RemoteFactoryConfig,
  type RemoteFactoryOperation,
  type RemoteFactoryState
} from '../index'

const uuidV7 = (suffix: number): string => `019f47f2-5c42-7c9a-8f11-${suffix.toString(16).padStart(12, '0')}`

const factoryId = uuidV7(1)
const ownerUserId = '550e8400-e29b-41d4-a716-44665544000c'
let operationSequence = 100

const config = (overrides: Partial<RemoteFactoryConfig['limits']> = {}): RemoteFactoryConfig => ({
  recipe: {
    inputPerCycle: { ore: 2 },
    outputResourceId: 'alloy',
    outputUnitsPerCycle: 1,
    powerPerCycle: 1,
    fuelPerCycle: 1,
    productionCyclesPerHour: 3_600
  },
  limits: {
    inputBufferCapacityUnits: 100,
    powerCapacityUnits: 100,
    fuelCapacityUnits: 100,
    outputBufferCapacityUnits: 10,
    maxQueuedCycles: 100,
    maxOfflineProgressMs: 2_000,
    ...overrides
  }
})

const createState = (
  selectedConfig: RemoteFactoryConfig = config(),
  initialResources: Readonly<Record<string, number>> = { ore: 20 },
  initialPowerUnits = 20,
  initialFuelUnits = 20
): RemoteFactoryState => {
  const result = createRemoteFactoryState({
    factoryId,
    ownerUserId,
    location: { worldCode: 'SOL', planetCode: 'MARS', mode: 'orbital' },
    config: selectedConfig,
    initialResources,
    initialPowerUnits,
    initialFuelUnits,
    nowMs: 0
  })
  if (!result.ok) throw new Error(`Factory creation failed: ${result.code}`)
  return result.state
}

const authorization = (role: 'owner' | 'operator' | 'denied' = 'owner', authorizedFactoryId = factoryId) => ({
  factoryId: authorizedFactoryId,
  role
})

const operation = <T extends RemoteFactoryOperation['type']>(
  state: RemoteFactoryState,
  type: T,
  fields: Record<string, unknown> = {},
  operationId = uuidV7(operationSequence++)
): RemoteFactoryOperation =>
  ({
    type,
    operationId,
    factoryId: state.factoryId,
    expectedRevision: state.revision,
    nowMs: state.lastAdvancedAtMs,
    ...fields
  } as RemoteFactoryOperation)

const apply = (
  state: RemoteFactoryState,
  type: RemoteFactoryOperation['type'],
  fields: Record<string, unknown> = {},
  role: 'owner' | 'operator' | 'denied' = 'owner',
  operationId?: string
) =>
  applyRemoteFactoryOperation(state, {
    operation: operation(state, type, fields, operationId),
    authorization: authorization(role)
  })

const succeed = (result: ReturnType<typeof applyRemoteFactoryOperation>) => {
  if (!result.ok) throw new Error(`Expected success, received ${result.code}`)
  return result
}

describe('remote factory policy', () => {
  it('creates a portable orbital state with bounded resources and no scene representation', () => {
    const state = createState()

    expect(state).toMatchObject({
      location: { worldCode: 'SOL', planetCode: 'MARS', mode: 'orbital' },
      status: 'configured',
      revision: 0,
      queuedCycles: 0,
      resources: { ore: 20 }
    })
    expect(remoteFactoryStateSchema.safeParse({ ...state, landingModelId: 'robot-mesh' }).success).toBe(false)
    expect(Object.isFrozen(state)).toBe(true)
  })

  it('queues and starts explicitly, advances bounded offline work, and pauses when the queue is exhausted', () => {
    const queued = succeed(apply(createState(), 'enqueue', { cycles: 3 }))
    const started = succeed(apply(queued.state, 'start'))
    const advanced = advanceRemoteFactory(started.state, { expectedRevision: started.state.revision, nowMs: 2_000 })

    expect(advanced).toMatchObject({
      ok: true,
      code: 'ADVANCED',
      state: {
        status: 'running',
        queuedCycles: 1,
        outputBufferUnits: 2,
        resources: { ore: 16 },
        powerUnits: 18,
        fuelUnits: 18,
        lastAdvancedAtMs: 2_000
      }
    })
    if (!advanced.ok) return

    const finished = advanceRemoteFactory(advanced.state, { expectedRevision: advanced.state.revision, nowMs: 3_000 })
    expect(finished).toMatchObject({ ok: true, state: { status: 'paused', queuedCycles: 0, outputBufferUnits: 3 } })
  })

  it('requires explicit pause and resume and does not accrue production while paused', () => {
    const queued = succeed(apply(createState(), 'enqueue', { cycles: 3 }))
    const started = succeed(apply(queued.state, 'start'))
    const paused = succeed(apply(started.state, 'pause'))

    expect(paused.state.status).toBe('paused')
    expect(advanceRemoteFactory(paused.state, { expectedRevision: paused.state.revision, nowMs: 10_000 })).toMatchObject({
      ok: true,
      code: 'NO_CHANGE',
      changed: false,
      state: { status: 'paused', outputBufferUnits: 0 }
    })

    const resumed = succeed(apply(paused.state, 'resume', { nowMs: 10_000 }))
    expect(resumed.state).toMatchObject({ status: 'running', lastAdvancedAtMs: 10_000 })
    const advanced = advanceRemoteFactory(resumed.state, { expectedRevision: resumed.state.revision, nowMs: 11_000 })
    expect(advanced).toMatchObject({ ok: true, state: { status: 'running', outputBufferUnits: 1 } })
  })

  it('caps offline progress and uses the timestamp watermark to make duplicate advances harmless', () => {
    const queued = succeed(apply(createState(), 'enqueue', { cycles: 10 }))
    const started = succeed(apply(queued.state, 'start'))
    const advanced = advanceRemoteFactory(started.state, { expectedRevision: started.state.revision, nowMs: 100_000 })

    expect(advanced).toMatchObject({
      ok: true,
      state: { status: 'running', queuedCycles: 8, outputBufferUnits: 2, lastAdvancedAtMs: 100_000 }
    })
    if (!advanced.ok) return

    expect(advanceRemoteFactory(advanced.state, { expectedRevision: advanced.state.revision, nowMs: 100_000 })).toMatchObject({
      ok: true,
      code: 'NO_CHANGE',
      changed: false,
      hostCommands: []
    })
  })

  it('keeps a full factory stopped after collection until an explicit restart', () => {
    const state = createState(config({ outputBufferCapacityUnits: 2 }))
    const queued = succeed(apply(state, 'enqueue', { cycles: 5 }))
    const started = succeed(apply(queued.state, 'start'))
    const full = advanceRemoteFactory(started.state, { expectedRevision: started.state.revision, nowMs: 5_000 })
    expect(full).toMatchObject({ ok: true, state: { status: 'full', outputBufferUnits: 2, queuedCycles: 3 } })
    if (!full.ok) return

    const collectOperation = operation(full.state, 'collect', { units: 1 }, uuidV7(800))
    const collected = succeed(
      applyRemoteFactoryOperation(full.state, {
        operation: collectOperation,
        authorization: authorization()
      })
    )
    expect(collected.state).toMatchObject({ status: 'full', outputBufferUnits: 1 })
    expect(collected.hostCommands).toMatchObject([
      {
        type: 'credit_owner_factory_output',
        factoryId,
        ownerUserId,
        resourceId: 'alloy',
        units: 1
      },
      { type: 'compare_and_set_remote_factory_state' }
    ])
    expect(
      applyRemoteFactoryOperation(collected.state, {
        operation: collectOperation,
        authorization: authorization()
      })
    ).toMatchObject({ ok: true, code: 'OPERATION_REPLAYED', hostCommands: [] })
    const restarted = succeed(apply(collected.state, 'restart'))
    expect(restarted.state).toMatchObject({ status: 'running', outputBufferUnits: 1, queuedCycles: 3 })
  })

  it('enters exhausted state when inputs run out and requires explicit recovery supplies', () => {
    const queued = succeed(apply(createState(config(), { ore: 2 }, 10, 10), 'enqueue', { cycles: 2 }))
    const started = succeed(apply(queued.state, 'start'))
    const exhausted = advanceRemoteFactory(started.state, { expectedRevision: started.state.revision, nowMs: 2_000 })
    expect(exhausted).toMatchObject({ ok: true, state: { status: 'exhausted', queuedCycles: 1, resources: { ore: 0 } } })
    if (!exhausted.ok) return

    expect(apply(exhausted.state, 'recover')).toMatchObject({ ok: false, code: 'INSUFFICIENT_INPUT' })
    const recovered = apply(exhausted.state, 'recover', {
      supply: { resources: { ore: 2 }, powerUnits: 1, fuelUnits: 1 }
    })
    expect(recovered).toMatchObject({ ok: true, state: { status: 'running', resources: { ore: 2 } } })
    if (!recovered.ok) return
    expect(recovered.hostCommands).toMatchObject([
      {
        type: 'debit_owner_factory_supplies',
        factoryId,
        ownerUserId,
        resources: { ore: 2 },
        powerUnits: 1,
        fuelUnits: 1
      },
      { type: 'compare_and_set_remote_factory_state' }
    ])
  })

  it('authorizes only host-resolved owner/operator roles bound to the selected factory', () => {
    const state = createState()
    expect(apply(state, 'enqueue', { cycles: 1 }, 'operator').ok).toBe(true)
    expect(apply(state, 'enqueue', { cycles: 1 }, 'denied')).toMatchObject({ ok: false, code: 'UNAUTHORIZED' })
    expect(
      applyRemoteFactoryOperation(state, {
        operation: operation(state, 'enqueue', { cycles: 1 }),
        authorization: authorization('owner', uuidV7(999))
      })
    ).toMatchObject({ ok: false, code: 'FACTORY_SCOPE_MISMATCH' })
  })

  it('replays the exact UUIDv7 operation once, rejects key reuse, and checks revisions', () => {
    const state = createState()
    const command = operation(state, 'enqueue', { cycles: 2 }, uuidV7(700))
    const first = applyRemoteFactoryOperation(state, { operation: command, authorization: authorization() })
    expect(first).toMatchObject({ ok: true, changed: true, replayed: false })
    if (!first.ok) return

    expect(applyRemoteFactoryOperation(first.state, { operation: command, authorization: authorization() })).toMatchObject({
      ok: true,
      code: 'OPERATION_REPLAYED',
      changed: false,
      replayed: true,
      hostCommands: []
    })
    expect(
      applyRemoteFactoryOperation(first.state, {
        operation: { ...command, cycles: 3 },
        authorization: authorization()
      })
    ).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT' })
    expect(
      applyRemoteFactoryOperation(first.state, {
        operation: { ...command, operationId: uuidV7(701) },
        authorization: authorization()
      })
    ).toMatchObject({ ok: false, code: 'REVISION_CONFLICT' })
  })

  it('fails closed on malformed UUIDs, unknown object keys, queue limits, and a full operation journal', () => {
    const state = createState(config({ maxQueuedCycles: 2 }))
    expect(apply(state, 'enqueue', { cycles: 3 })).toMatchObject({ ok: false, code: 'QUEUE_LIMIT_REACHED' })
    expect(
      applyRemoteFactoryOperation(state, {
        operation: { ...operation(state, 'enqueue', { cycles: 1 }), operationId: 'not-a-v7-uuid' } as RemoteFactoryOperation,
        authorization: authorization()
      })
    ).toMatchObject({ ok: false, code: 'INVALID_OPERATION' })
    expect(remoteFactoryStateSchema.safeParse({ ...state, unexpected: true }).success).toBe(false)

    const fullJournal = {
      ...state,
      revision: MAX_REMOTE_FACTORY_OPERATIONS,
      operations: Array.from({ length: MAX_REMOTE_FACTORY_OPERATIONS }, (_, index) => ({
        operationId: uuidV7(10_000 + index),
        requestFingerprint: `fingerprint-${index}`,
        revision: index + 1
      }))
    } as RemoteFactoryState
    expect(apply(fullJournal, 'enqueue', { cycles: 1 })).toMatchObject({ ok: false, code: 'OPERATION_LOG_FULL' })
  })

  it('rejects stale time and revision inputs and guards revision overflow', () => {
    const state = createState()
    expect(advanceRemoteFactory(state, { expectedRevision: 1, nowMs: 1 })).toMatchObject({
      ok: false,
      code: 'REVISION_CONFLICT'
    })
    expect(advanceRemoteFactory(state, { expectedRevision: 0, nowMs: -1 })).toMatchObject({
      ok: false,
      code: 'INVALID_TIMESTAMP'
    })

    const queued = succeed(apply(state, 'enqueue', { cycles: 1 }))
    const started = succeed(apply(queued.state, 'start'))
    const exhaustedRevision = { ...started.state, revision: Number.MAX_SAFE_INTEGER } as RemoteFactoryState
    expect(
      advanceRemoteFactory(exhaustedRevision, {
        expectedRevision: Number.MAX_SAFE_INTEGER,
        nowMs: exhaustedRevision.lastAdvancedAtMs + 1
      })
    ).toMatchObject({ ok: false, code: 'REVISION_EXHAUSTED' })
  })
})
