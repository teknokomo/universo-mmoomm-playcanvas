import * as z from 'zod'

export const MAX_MMOOMM_SHIP_INTEGRITY = 100_000
export const MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE = 10_000
export const MAX_MMOOMM_SHIP_INTEGRITY_HISTORY = 128
export const MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_TYPES = 16
export const MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_QUANTITY = 1_000_000_000
export const MAX_MMOOMM_SHIP_INTEGRITY_COOLDOWN_MS = 24 * 60 * 60 * 1_000
export const MAX_MMOOMM_SHIP_INTEGRITY_STATE_CHARACTERS = 131_072
export const MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS = 4_096
/** Zero integrity disables a ship but never deletes its asset; station repair can restore it. */
export const MMOOMM_SHIP_ASSET_LOSS_POLICY = 'retain-disabled' as const

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER
const timestampSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER)
const uuidV7Schema = z.uuidv7().refine((id) => id === id.toLowerCase())
const userIdSchema = z.uuid()
const integritySchema = z.number().int().min(0).max(MAX_MMOOMM_SHIP_INTEGRITY)
const positiveIntegritySchema = z.number().int().min(1).max(MAX_MMOOMM_SHIP_INTEGRITY)
const resourceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z][A-Za-z0-9._:-]{0,63}$/u)
const resourceQuantitySchema = z.number().int().min(0).max(MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_QUANTITY)
const positiveResourceCostSchema = z.number().int().min(1).max(MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_QUANTITY)

const resourceBalancesSchema = z
  .record(resourceIdSchema, resourceQuantitySchema)
  .refine((balances) => Object.keys(balances).length <= MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_TYPES)

const resourceCostsSchema = z
  .record(resourceIdSchema, positiveResourceCostSchema)
  .refine((costs) => Object.keys(costs).length > 0 && Object.keys(costs).length <= MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_TYPES)

const testHazardSchema = z.strictObject({
  hazardId: uuidV7Schema,
  damagePerActivation: z.number().int().min(1).max(MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE),
  cooldownMs: z.number().int().min(1).max(MAX_MMOOMM_SHIP_INTEGRITY_COOLDOWN_MS)
})

const repairPolicySchema = z.strictObject({
  resourceCostPerIntegrity: resourceCostsSchema
})

const operationReceiptSchema = z.strictObject({
  operationId: uuidV7Schema,
  requestFingerprint: z.string().min(1).max(MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS),
  revision: timestampSchema.min(1)
})

const testHazardDamageEventSchema = z.strictObject({
  type: z.literal('test_hazard_damage'),
  operationId: uuidV7Schema,
  revision: timestampSchema.min(1),
  actorUserId: userIdSchema,
  occurredAtMs: timestampSchema,
  hazardId: uuidV7Schema,
  rawDamage: z.number().int().min(1).max(MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE),
  damageAfterDefense: z.number().int().min(0).max(MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE),
  damageApplied: z.number().int().min(0).max(MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE),
  integrityBefore: integritySchema,
  integrityAfter: integritySchema
})

const stationRepairEventSchema = z.strictObject({
  type: z.literal('station_repair'),
  operationId: uuidV7Schema,
  revision: timestampSchema.min(1),
  actorUserId: userIdSchema,
  occurredAtMs: timestampSchema,
  stationId: uuidV7Schema,
  integrityRestored: positiveIntegritySchema,
  integrityBefore: integritySchema,
  integrityAfter: integritySchema,
  resourceCosts: resourceCostsSchema
})

const eventSchema = z.discriminatedUnion('type', [testHazardDamageEventSchema, stationRepairEventSchema])

const shipIntegritySnapshotSchema = z.strictObject({
  shipId: uuidV7Schema,
  ownerUserId: userIdSchema,
  maxIntegrity: positiveIntegritySchema,
  initialIntegrity: integritySchema.optional(),
  defenseRating: z.number().int().min(0).max(MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE),
  testHazard: testHazardSchema,
  repairPolicy: repairPolicySchema
})

const shipIntegrityStateSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    shipId: uuidV7Schema,
    ownerUserId: userIdSchema,
    revision: timestampSchema,
    initialIntegrity: integritySchema,
    maxIntegrity: positiveIntegritySchema,
    integrity: integritySchema,
    defenseRating: z.number().int().min(0).max(MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE),
    testHazard: testHazardSchema,
    repairPolicy: repairPolicySchema,
    assetLossPolicy: z.literal(MMOOMM_SHIP_ASSET_LOSS_POLICY),
    lastUpdatedAtMs: timestampSchema,
    lastHazardAtMs: timestampSchema.optional(),
    events: z.array(eventSchema).max(MAX_MMOOMM_SHIP_INTEGRITY_HISTORY),
    operations: z.array(operationReceiptSchema).max(MAX_MMOOMM_SHIP_INTEGRITY_HISTORY)
  })
  .superRefine((state, context) => {
    const addIssue = (path: (string | number)[], message: string): void => {
      context.addIssue({ code: 'custom', path, message })
    }

    if (state.integrity > state.maxIntegrity || state.initialIntegrity > state.maxIntegrity) {
      addIssue(['integrity'], 'Ship integrity cannot exceed its configured maximum.')
    }
    if (state.revision !== state.operations.length || state.events.length !== state.operations.length) {
      addIssue(['revision'], 'Every accepted operation must have one retained event and receipt.')
    }

    let expectedIntegrity = state.initialIntegrity
    let previousOccurredAtMs = 0
    let latestHazardAtMs: number | undefined
    const seenOperationIds = new Set<string>()

    state.events.forEach((event, index) => {
      const receipt = state.operations[index]
      if (seenOperationIds.has(event.operationId)) {
        addIssue(['events', index, 'operationId'], 'An operation ID can appear only once in the retained history.')
      }
      seenOperationIds.add(event.operationId)
      if (!receipt || receipt.operationId !== event.operationId || receipt.revision !== event.revision) {
        addIssue(['events', index], 'Each event must match its operation receipt.')
      }
      const expectedFingerprint = JSON.stringify({
        type: event.type === 'test_hazard_damage' ? 'trigger_test_hazard' : 'repair_at_station',
        operationId: event.operationId,
        actorUserId: event.actorUserId,
        shipId: state.shipId,
        expectedRevision: index,
        ...(event.type === 'test_hazard_damage'
          ? {
              hazardId: state.testHazard.hazardId,
              damagePerActivation: state.testHazard.damagePerActivation,
              defenseRating: state.defenseRating
            }
          : {
              stationId: event.stationId,
              integrityPoints: event.integrityRestored,
              resourceCostPerIntegrity: Object.fromEntries(
                Object.entries(state.repairPolicy.resourceCostPerIntegrity).sort(([left], [right]) =>
                  left < right ? -1 : left > right ? 1 : 0
                )
              )
            })
      })
      if (receipt && receipt.requestFingerprint !== expectedFingerprint) {
        addIssue(['operations', index, 'requestFingerprint'], 'Operation receipts must match their recorded event.')
      }
      if (event.revision !== index + 1 || event.occurredAtMs < previousOccurredAtMs || event.integrityBefore !== expectedIntegrity) {
        addIssue(['events', index], 'Event revisions, times, and integrity values must form one ordered history.')
      }
      if (event.actorUserId !== state.ownerUserId) {
        addIssue(['events', index, 'actorUserId'], 'Only the ship owner can create an integrity event.')
      }

      if (event.type === 'test_hazard_damage') {
        const expectedDamageAfterDefense = Math.max(0, event.rawDamage - state.defenseRating)
        const expectedDamageApplied = Math.min(event.integrityBefore, expectedDamageAfterDefense)
        if (
          event.hazardId !== state.testHazard.hazardId ||
          event.rawDamage !== state.testHazard.damagePerActivation ||
          event.damageAfterDefense !== expectedDamageAfterDefense ||
          event.damageApplied !== expectedDamageApplied ||
          event.integrityAfter !== event.integrityBefore - expectedDamageApplied
        ) {
          addIssue(['events', index], 'Damage event values must match the configured hazard and defense policy.')
        }
        latestHazardAtMs = event.occurredAtMs
      } else {
        const expectedCosts = calculateResourceCosts(state.repairPolicy.resourceCostPerIntegrity, event.integrityRestored)
        if (
          event.integrityAfter !== event.integrityBefore + event.integrityRestored ||
          event.integrityAfter > state.maxIntegrity ||
          expectedCosts === null ||
          !sameResourceRecord(event.resourceCosts, expectedCosts)
        ) {
          addIssue(['events', index], 'Repair event values must match the configured repair policy.')
        }
      }

      expectedIntegrity = event.integrityAfter
      previousOccurredAtMs = event.occurredAtMs
    })

    if (state.integrity !== expectedIntegrity) addIssue(['integrity'], 'Current integrity must match the event history.')
    if (state.lastUpdatedAtMs !== (state.events[state.events.length - 1]?.occurredAtMs ?? 0)) {
      addIssue(['lastUpdatedAtMs'], 'The state timestamp must match its latest event.')
    }
    if (state.lastHazardAtMs !== latestHazardAtMs) {
      addIssue(['lastHazardAtMs'], 'The hazard cooldown watermark must match the latest damage event.')
    }
  })

const commandBaseShape = {
  operationId: uuidV7Schema,
  expectedRevision: timestampSchema,
  nowMs: timestampSchema
}

const shipIntegrityCommandSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...commandBaseShape, type: z.literal('trigger_test_hazard') }),
  z.strictObject({
    ...commandBaseShape,
    type: z.literal('repair_at_station'),
    stationId: uuidV7Schema,
    integrityPoints: positiveIntegritySchema
  })
])

const resolvedAuthorizationSchema = z.strictObject({
  actorUserId: userIdSchema,
  shipId: uuidV7Schema,
  shipOwnerUserId: userIdSchema
})

const resolvedRepairContextSchema = z.strictObject({
  stationId: uuidV7Schema,
  dockedShipId: uuidV7Schema,
  repairServiceEnabled: z.boolean(),
  actorAuthorized: z.boolean(),
  payerBalances: resourceBalancesSchema
})

/** Trusted server-authored limits used to seed one ship-integrity aggregate. */
export type MmoommShipIntegritySnapshot = z.infer<typeof shipIntegritySnapshotSchema>
/** Immutable revisioned state, bounded event history, and non-evicting idempotency receipts. */
export type MmoommShipIntegrityState = z.infer<typeof shipIntegrityStateSchema>
/** Host-normalized operation. `nowMs` must come from the authoritative server clock. */
export type MmoommShipIntegrityCommand = z.infer<typeof shipIntegrityCommandSchema>
/** The UUID v7 operationId is also the durable event key; each accepted operation appends exactly one event. */
export type MmoommShipIntegrityEvent = z.infer<typeof eventSchema>
/** Resolve these values from the authenticated request and current ship record; never accept them from the command body. */
export type MmoommShipIntegrityResolvedAuthorization = z.infer<typeof resolvedAuthorizationSchema>
/** Resolve station access, docking, service availability, and payer balances on the host before invoking this policy. */
export type MmoommShipIntegrityResolvedRepairContext = z.infer<typeof resolvedRepairContextSchema>

/** Stable fail-closed outcomes returned by the pure policy. */
export type MmoommShipIntegrityFailureCode =
  | 'INVALID_SNAPSHOT'
  | 'INVALID_STATE'
  | 'STATE_TOO_LARGE'
  | 'INVALID_COMMAND'
  | 'INVALID_AUTHORIZATION'
  | 'INVALID_REPAIR_CONTEXT'
  | 'SHIP_SCOPE_MISMATCH'
  | 'SHIP_OWNERSHIP_MISMATCH'
  | 'STALE_REVISION'
  | 'TIMESTAMP_OUT_OF_ORDER'
  | 'HAZARD_COOLDOWN'
  | 'SHIP_DISABLED'
  | 'OPERATION_ID_CONFLICT'
  | 'INTEGRITY_HISTORY_FULL'
  | 'REVISION_EXHAUSTED'
  | 'SHIP_AT_MAX_INTEGRITY'
  | 'REPAIR_EXCEEDS_MISSING_INTEGRITY'
  | 'INVALID_RESOURCE_BALANCES'
  | 'REPAIR_COST_LIMIT_EXCEEDED'
  | 'INSUFFICIENT_REPAIR_RESOURCES'
  | 'STATION_REPAIR_NOT_AUTHORIZED'

/** Apply each intent atomically; repair compares the state revision and the complete payer-balance snapshot. */
export type MmoommShipIntegrityHostCommand =
  | Readonly<{
      type: 'compare_and_set_ship_integrity'
      expectedRevision: number
      nextState: MmoommShipIntegrityState
    }>
  | Readonly<{
      type: 'compare_and_set_ship_integrity_and_repair_resources'
      expectedRevision: number
      actorUserId: string
      stationId: string
      expectedPayerBalances: Readonly<Record<string, number>>
      nextPayerBalances: Readonly<Record<string, number>>
      nextState: MmoommShipIntegrityState
    }>

/** Result of validating and freezing initial trusted state. */
export type MmoommShipIntegrityCreateResult =
  | Readonly<{ ok: true; state: MmoommShipIntegrityState }>
  | Readonly<{ ok: false; code: 'INVALID_SNAPSHOT' }>

/** A successful result contains a new state/event and host CAS intent; replays carry no host commands. */
export type MmoommShipIntegrityTransitionResult =
  | Readonly<{
      ok: true
      state: MmoommShipIntegrityState
      event: MmoommShipIntegrityEvent
      changed: boolean
      replayed: boolean
      hostCommands: readonly MmoommShipIntegrityHostCommand[]
    }>
  | Readonly<{ ok: false; code: MmoommShipIntegrityFailureCode; hostCommands: readonly [] }>

type ParsedCommand = z.infer<typeof shipIntegrityCommandSchema>
type ParsedAuthorization = z.infer<typeof resolvedAuthorizationSchema>

const EMPTY_HOST_COMMANDS = Object.freeze([]) as readonly []

/** Validates an untrusted persisted aggregate before the host projects it into a runtime snapshot. */
export const parseMmoommShipIntegrityState = (input: unknown): MmoommShipIntegrityState | null => {
  if (!isPlainRecord(input) || !serializedWithinLimit(input, MAX_MMOOMM_SHIP_INTEGRITY_STATE_CHARACTERS)) return null
  const parsed = shipIntegrityStateSchema.safeParse(input)
  return parsed.success ? deepFreeze(parsed.data) : null
}

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

const serializedWithinLimit = (value: unknown, limit: number): boolean => {
  try {
    const serialized = JSON.stringify(value)
    return typeof serialized === 'string' && serialized.length <= limit
  } catch {
    return false
  }
}

const compareText = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0)

const sortedResourceRecord = (record: Readonly<Record<string, number>>): Record<string, number> =>
  Object.fromEntries(Object.entries(record).sort(([left], [right]) => compareText(left, right)))

const sameResourceRecord = (left: Readonly<Record<string, number>>, right: Readonly<Record<string, number>>): boolean => {
  const leftKeys = Object.keys(left).sort(compareText)
  const rightKeys = Object.keys(right).sort(compareText)
  return leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key])
}

const calculateResourceCosts = (rates: Readonly<Record<string, number>>, integrityPoints: number): Record<string, number> | null => {
  const costs: Record<string, number> = {}
  for (const [resourceId, rate] of Object.entries(rates).sort(([left], [right]) => compareText(left, right))) {
    const total = BigInt(rate) * BigInt(integrityPoints)
    if (total < 1n || total > BigInt(MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_QUANTITY)) return null
    costs[resourceId] = Number(total)
  }
  return costs
}

const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}

const failure = (code: MmoommShipIntegrityFailureCode): MmoommShipIntegrityTransitionResult => ({
  ok: false,
  code,
  hostCommands: EMPTY_HOST_COMMANDS
})

const success = (
  state: MmoommShipIntegrityState,
  event: MmoommShipIntegrityEvent,
  changed: boolean,
  replayed: boolean,
  hostCommands: readonly MmoommShipIntegrityHostCommand[]
): MmoommShipIntegrityTransitionResult => deepFreeze({ ok: true, state, event, changed, replayed, hostCommands })

/** Creates the initial immutable ship-integrity aggregate; no persistence or random IDs are generated here. */
export const createMmoommShipIntegrityState = (input: MmoommShipIntegritySnapshot): MmoommShipIntegrityCreateResult => {
  if (!isPlainRecord(input) || !serializedWithinLimit(input, MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS)) {
    return { ok: false, code: 'INVALID_SNAPSHOT' }
  }
  const parsed = shipIntegritySnapshotSchema.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'INVALID_SNAPSHOT' }

  const stateCandidate = {
    schemaVersion: 1 as const,
    shipId: parsed.data.shipId,
    ownerUserId: parsed.data.ownerUserId,
    revision: 0,
    initialIntegrity: parsed.data.initialIntegrity ?? parsed.data.maxIntegrity,
    maxIntegrity: parsed.data.maxIntegrity,
    integrity: parsed.data.initialIntegrity ?? parsed.data.maxIntegrity,
    defenseRating: parsed.data.defenseRating,
    testHazard: parsed.data.testHazard,
    repairPolicy: parsed.data.repairPolicy,
    assetLossPolicy: MMOOMM_SHIP_ASSET_LOSS_POLICY,
    lastUpdatedAtMs: 0,
    events: [],
    operations: []
  }
  const state = shipIntegrityStateSchema.safeParse(stateCandidate)
  if (!state.success || !serializedWithinLimit(state.data, MAX_MMOOMM_SHIP_INTEGRITY_STATE_CHARACTERS)) {
    return { ok: false, code: 'INVALID_SNAPSHOT' }
  }
  return { ok: true, state: deepFreeze(state.data) }
}

const operationFingerprint = (state: MmoommShipIntegrityState, command: ParsedCommand, authorization: ParsedAuthorization): string =>
  JSON.stringify({
    type: command.type,
    operationId: command.operationId,
    actorUserId: authorization.actorUserId,
    shipId: state.shipId,
    expectedRevision: command.expectedRevision,
    ...(command.type === 'trigger_test_hazard'
      ? {
          hazardId: state.testHazard.hazardId,
          damagePerActivation: state.testHazard.damagePerActivation,
          defenseRating: state.defenseRating
        }
      : {
          stationId: command.stationId,
          integrityPoints: command.integrityPoints,
          resourceCostPerIntegrity: sortedResourceRecord(state.repairPolicy.resourceCostPerIntegrity)
        })
  })

const validateAuthorization = (
  state: MmoommShipIntegrityState,
  authorization: ParsedAuthorization
): MmoommShipIntegrityFailureCode | null => {
  if (authorization.shipId !== state.shipId || authorization.shipOwnerUserId !== state.ownerUserId) {
    return 'SHIP_SCOPE_MISMATCH'
  }
  if (authorization.actorUserId !== state.ownerUserId) return 'SHIP_OWNERSHIP_MISMATCH'
  return null
}

const buildNextState = (
  current: MmoommShipIntegrityState,
  command: ParsedCommand,
  actorUserId: string,
  fingerprint: string,
  event: MmoommShipIntegrityEvent,
  integrity: number,
  lastHazardAtMs: number | undefined
): Readonly<{ ok: true; state: MmoommShipIntegrityState }> | Readonly<{ ok: false; code: 'INVALID_STATE' | 'STATE_TOO_LARGE' }> => {
  const nextRevision = current.revision + 1
  const candidate = {
    ...current,
    revision: nextRevision,
    integrity,
    lastUpdatedAtMs: command.nowMs,
    ...(lastHazardAtMs === undefined ? {} : { lastHazardAtMs }),
    events: [...current.events, event],
    operations: [...current.operations, { operationId: command.operationId, requestFingerprint: fingerprint, revision: nextRevision }]
  }
  const parsed = shipIntegrityStateSchema.safeParse(candidate)
  if (!parsed.success || event.actorUserId !== actorUserId) return { ok: false, code: 'INVALID_STATE' }
  if (!serializedWithinLimit(parsed.data, MAX_MMOOMM_SHIP_INTEGRITY_STATE_CHARACTERS)) {
    return { ok: false, code: 'STATE_TOO_LARGE' }
  }
  return { ok: true, state: deepFreeze(parsed.data) }
}

const commit = (
  nextState: MmoommShipIntegrityState,
  event: MmoommShipIntegrityEvent,
  hostCommand: MmoommShipIntegrityHostCommand
): MmoommShipIntegrityTransitionResult => success(nextState, event, true, false, Object.freeze([deepFreeze(hostCommand)]))

/**
 * Applies a trusted test-hazard hit or a station repair without I/O.
 * Authorization, station facts, and payer balances must be resolved by the host, never copied from client input.
 */
export const transitionMmoommShipIntegrity = (
  inputState: MmoommShipIntegrityState,
  inputCommand: MmoommShipIntegrityCommand,
  inputAuthorization: MmoommShipIntegrityResolvedAuthorization,
  inputRepairContext?: MmoommShipIntegrityResolvedRepairContext
): MmoommShipIntegrityTransitionResult => {
  if (!isPlainRecord(inputState)) return failure('INVALID_STATE')
  if (!serializedWithinLimit(inputState, MAX_MMOOMM_SHIP_INTEGRITY_STATE_CHARACTERS)) return failure('STATE_TOO_LARGE')
  const parsedState = shipIntegrityStateSchema.safeParse(inputState)
  if (!parsedState.success) return failure('INVALID_STATE')
  const current = deepFreeze(parsedState.data)

  if (!isPlainRecord(inputCommand) || !serializedWithinLimit(inputCommand, MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS)) {
    return failure('INVALID_COMMAND')
  }
  const parsedCommand = shipIntegrityCommandSchema.safeParse(inputCommand)
  if (!parsedCommand.success) return failure('INVALID_COMMAND')
  const command = parsedCommand.data

  if (!isPlainRecord(inputAuthorization) || !serializedWithinLimit(inputAuthorization, MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS)) {
    return failure('INVALID_AUTHORIZATION')
  }
  const parsedAuthorization = resolvedAuthorizationSchema.safeParse(inputAuthorization)
  if (!parsedAuthorization.success) return failure('INVALID_AUTHORIZATION')
  const authorization = parsedAuthorization.data
  const authorizationError = validateAuthorization(current, authorization)
  if (authorizationError) return failure(authorizationError)

  const fingerprint = operationFingerprint(current, command, authorization)
  if (fingerprint.length > MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS) return failure('INVALID_COMMAND')
  const previousOperation = current.operations.find((operation) => operation.operationId === command.operationId)
  if (previousOperation) {
    if (previousOperation.requestFingerprint !== fingerprint) return failure('OPERATION_ID_CONFLICT')
    const previousEvent = current.events.find((event) => event.operationId === command.operationId)
    if (!previousEvent) return failure('INVALID_STATE')
    return success(current, previousEvent, false, true, EMPTY_HOST_COMMANDS)
  }

  if (command.expectedRevision !== current.revision) return failure('STALE_REVISION')
  if (command.nowMs < current.lastUpdatedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
  if (current.events.length >= MAX_MMOOMM_SHIP_INTEGRITY_HISTORY) return failure('INTEGRITY_HISTORY_FULL')
  if (current.revision >= MAX_SAFE_INTEGER) return failure('REVISION_EXHAUSTED')

  if (command.type === 'trigger_test_hazard') {
    if (current.integrity === 0) return failure('SHIP_DISABLED')
    if (current.lastHazardAtMs !== undefined && command.nowMs - current.lastHazardAtMs < current.testHazard.cooldownMs) {
      return failure('HAZARD_COOLDOWN')
    }

    const damageAfterDefense = Math.max(0, current.testHazard.damagePerActivation - current.defenseRating)
    const damageApplied = Math.min(current.integrity, damageAfterDefense)
    const revision = current.revision + 1
    const event: MmoommShipIntegrityEvent = {
      type: 'test_hazard_damage',
      operationId: command.operationId,
      revision,
      actorUserId: authorization.actorUserId,
      occurredAtMs: command.nowMs,
      hazardId: current.testHazard.hazardId,
      rawDamage: current.testHazard.damagePerActivation,
      damageAfterDefense,
      damageApplied,
      integrityBefore: current.integrity,
      integrityAfter: current.integrity - damageApplied
    }
    const nextState = buildNextState(current, command, authorization.actorUserId, fingerprint, event, event.integrityAfter, command.nowMs)
    if (!nextState.ok) return failure(nextState.code)
    const committedEvent = nextState.state.events[nextState.state.events.length - 1]
    if (!committedEvent) return failure('INVALID_STATE')
    return commit(nextState.state, committedEvent, {
      type: 'compare_and_set_ship_integrity',
      expectedRevision: current.revision,
      nextState: nextState.state
    })
  }

  if (current.integrity === current.maxIntegrity) return failure('SHIP_AT_MAX_INTEGRITY')
  const missingIntegrity = current.maxIntegrity - current.integrity
  if (command.integrityPoints > missingIntegrity) return failure('REPAIR_EXCEEDS_MISSING_INTEGRITY')

  if (!isPlainRecord(inputRepairContext) || !serializedWithinLimit(inputRepairContext, MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS)) {
    return failure('INVALID_REPAIR_CONTEXT')
  }
  const parsedRepairContext = resolvedRepairContextSchema.safeParse(inputRepairContext)
  if (!parsedRepairContext.success) {
    const hasInvalidBalances = parsedRepairContext.error.issues.some((issue) => issue.path[0] === 'payerBalances')
    return failure(hasInvalidBalances ? 'INVALID_RESOURCE_BALANCES' : 'INVALID_REPAIR_CONTEXT')
  }
  const repairContext = parsedRepairContext.data
  if (
    repairContext.stationId !== command.stationId ||
    repairContext.dockedShipId !== current.shipId ||
    !repairContext.repairServiceEnabled ||
    !repairContext.actorAuthorized
  ) {
    return failure('STATION_REPAIR_NOT_AUTHORIZED')
  }

  const resourceCosts = calculateResourceCosts(current.repairPolicy.resourceCostPerIntegrity, command.integrityPoints)
  if (!resourceCosts) return failure('REPAIR_COST_LIMIT_EXCEEDED')
  const nextPayerBalances = sortedResourceRecord(repairContext.payerBalances)
  for (const [resourceId, cost] of Object.entries(resourceCosts)) {
    const available = Object.prototype.hasOwnProperty.call(nextPayerBalances, resourceId) ? nextPayerBalances[resourceId]! : 0
    if (available < cost) return failure('INSUFFICIENT_REPAIR_RESOURCES')
    nextPayerBalances[resourceId] = nextPayerBalances[resourceId]! - cost
  }

  const revision = current.revision + 1
  const event: MmoommShipIntegrityEvent = {
    type: 'station_repair',
    operationId: command.operationId,
    revision,
    actorUserId: authorization.actorUserId,
    occurredAtMs: command.nowMs,
    stationId: command.stationId,
    integrityRestored: command.integrityPoints,
    integrityBefore: current.integrity,
    integrityAfter: current.integrity + command.integrityPoints,
    resourceCosts
  }
  const nextStateResult = buildNextState(
    current,
    command,
    authorization.actorUserId,
    fingerprint,
    event,
    event.integrityAfter,
    current.lastHazardAtMs
  )
  if (!nextStateResult.ok) return failure(nextStateResult.code)
  const nextState = nextStateResult.state
  const committedEvent = nextState.events[nextState.events.length - 1]
  if (!committedEvent) return failure('INVALID_STATE')
  return commit(nextState, committedEvent, {
    type: 'compare_and_set_ship_integrity_and_repair_resources',
    expectedRevision: current.revision,
    actorUserId: authorization.actorUserId,
    stationId: command.stationId,
    expectedPayerBalances: deepFreeze(sortedResourceRecord(repairContext.payerBalances)),
    nextPayerBalances: deepFreeze(nextPayerBalances),
    nextState
  })
}
