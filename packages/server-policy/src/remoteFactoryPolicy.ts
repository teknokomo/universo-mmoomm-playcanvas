import * as z from 'zod'

export const MAX_REMOTE_FACTORY_QUANTITY = 1_000_000_000
export const MAX_REMOTE_FACTORY_RESOURCE_TYPES = 32
export const MAX_REMOTE_FACTORY_CYCLES_PER_HOUR = 1_000_000
export const MAX_REMOTE_FACTORY_OFFLINE_PROGRESS_MS = 7 * 24 * 60 * 60 * 1000
export const MAX_REMOTE_FACTORY_OPERATIONS = 1_024
export const MAX_REMOTE_FACTORY_OPERATION_FINGERPRINT_LENGTH = 4_096

const PRODUCTION_HOUR_MS = 60 * 60 * 1_000
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER

const uuidV7Schema = z.uuidv7()
const userIdSchema = z.uuid()
const timestampSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER)
const quantitySchema = z.number().int().min(0).max(MAX_REMOTE_FACTORY_QUANTITY)
const positiveQuantitySchema = z.number().int().min(1).max(MAX_REMOTE_FACTORY_QUANTITY)
const identifierSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/u)
const resourceIdSchema = identifierSchema

const resourceQuantitiesSchema = z
  .record(resourceIdSchema, quantitySchema)
  .refine((value) => Object.keys(value).length <= MAX_REMOTE_FACTORY_RESOURCE_TYPES)

const resourceCostsSchema = z
  .record(resourceIdSchema, positiveQuantitySchema)
  .refine((value) => Object.keys(value).length > 0 && Object.keys(value).length <= MAX_REMOTE_FACTORY_RESOURCE_TYPES)

const remoteFactoryRecipeSchema = z.strictObject({
  inputPerCycle: resourceCostsSchema,
  outputResourceId: resourceIdSchema,
  outputUnitsPerCycle: positiveQuantitySchema,
  powerPerCycle: quantitySchema,
  fuelPerCycle: quantitySchema,
  productionCyclesPerHour: z.number().int().min(1).max(MAX_REMOTE_FACTORY_CYCLES_PER_HOUR)
})

const remoteFactoryLimitsSchema = z.strictObject({
  inputBufferCapacityUnits: positiveQuantitySchema,
  powerCapacityUnits: positiveQuantitySchema,
  fuelCapacityUnits: positiveQuantitySchema,
  outputBufferCapacityUnits: positiveQuantitySchema,
  maxQueuedCycles: positiveQuantitySchema,
  maxOfflineProgressMs: z.number().int().min(1).max(MAX_REMOTE_FACTORY_OFFLINE_PROGRESS_MS)
})

export const remoteFactoryConfigSchema = z
  .strictObject({
    recipe: remoteFactoryRecipeSchema,
    limits: remoteFactoryLimitsSchema
  })
  .superRefine((config, context) => {
    const { recipe, limits } = config
    if (recipe.powerPerCycle === 0 && recipe.fuelPerCycle === 0) {
      context.addIssue({ code: 'custom', path: ['recipe'], message: 'A recipe must consume power or fuel.' })
    }
    if (recipe.outputUnitsPerCycle > limits.outputBufferCapacityUnits) {
      context.addIssue({
        code: 'custom',
        path: ['recipe', 'outputUnitsPerCycle'],
        message: 'A cycle must fit in the output buffer.'
      })
    }
    for (const [resourceId, quantity] of Object.entries(recipe.inputPerCycle)) {
      if (quantity > limits.inputBufferCapacityUnits) {
        context.addIssue({
          code: 'custom',
          path: ['recipe', 'inputPerCycle', resourceId],
          message: 'One cycle cannot require more than the input buffer capacity.'
        })
      }
    }
  })

export type RemoteFactoryConfig = z.infer<typeof remoteFactoryConfigSchema>

export type RemoteFactoryStatus = 'configured' | 'running' | 'paused' | 'exhausted' | 'full'

/** Persist these receipts with the factory state; never evict an accepted operation ID. */
export type RemoteFactoryOperationReceipt = Readonly<{
  operationId: string
  requestFingerprint: string
  revision: number
}>

const remoteFactoryOperationReceiptSchema = z.strictObject({
  operationId: uuidV7Schema,
  requestFingerprint: z.string().min(1).max(MAX_REMOTE_FACTORY_OPERATION_FINGERPRINT_LENGTH),
  revision: timestampSchema.min(1)
})

const remoteFactoryLocationSchema = z.strictObject({
  worldCode: identifierSchema,
  planetCode: identifierSchema,
  mode: z.literal('orbital')
})

export const remoteFactoryStateSchema = z
  .strictObject({
    factoryId: uuidV7Schema,
    ownerUserId: userIdSchema,
    location: remoteFactoryLocationSchema,
    revision: timestampSchema,
    status: z.enum(['configured', 'running', 'paused', 'exhausted', 'full']),
    config: remoteFactoryConfigSchema,
    resources: resourceQuantitiesSchema,
    powerUnits: quantitySchema,
    fuelUnits: quantitySchema,
    outputBufferUnits: quantitySchema,
    queuedCycles: quantitySchema,
    productionRemainder: z
      .number()
      .int()
      .min(0)
      .max(PRODUCTION_HOUR_MS - 1),
    /** Advances on running simulation and accepted commands to prevent replaying stopped time. */
    lastAdvancedAtMs: timestampSchema,
    operations: z.array(remoteFactoryOperationReceiptSchema).max(MAX_REMOTE_FACTORY_OPERATIONS).readonly()
  })
  .superRefine((state, context) => {
    const resourceIds = Object.keys(state.config.recipe.inputPerCycle).sort()
    const stockIds = Object.keys(state.resources).sort()
    if (resourceIds.length !== stockIds.length || resourceIds.some((resourceId, index) => resourceId !== stockIds[index])) {
      context.addIssue({ code: 'custom', path: ['resources'], message: 'Factory stock keys must match the recipe inputs.' })
    }

    const totalInputUnits = Object.values(state.resources).reduce((total, units) => total + BigInt(units), 0n)
    if (totalInputUnits > BigInt(state.config.limits.inputBufferCapacityUnits)) {
      context.addIssue({ code: 'custom', path: ['resources'], message: 'Input buffer capacity exceeded.' })
    }
    if (state.powerUnits > state.config.limits.powerCapacityUnits) {
      context.addIssue({ code: 'custom', path: ['powerUnits'], message: 'Power capacity exceeded.' })
    }
    if (state.fuelUnits > state.config.limits.fuelCapacityUnits) {
      context.addIssue({ code: 'custom', path: ['fuelUnits'], message: 'Fuel capacity exceeded.' })
    }
    if (state.outputBufferUnits > state.config.limits.outputBufferCapacityUnits) {
      context.addIssue({ code: 'custom', path: ['outputBufferUnits'], message: 'Output buffer capacity exceeded.' })
    }
    if (state.queuedCycles > state.config.limits.maxQueuedCycles) {
      context.addIssue({ code: 'custom', path: ['queuedCycles'], message: 'Production queue capacity exceeded.' })
    }
    if ((state.status === 'exhausted' || state.status === 'full') && state.queuedCycles === 0) {
      context.addIssue({ code: 'custom', path: ['queuedCycles'], message: 'A stopped factory needs pending work.' })
    }

    const seenOperationIds = new Set<string>()
    let previousRevision = 0
    for (const operation of state.operations) {
      if (seenOperationIds.has(operation.operationId)) {
        context.addIssue({ code: 'custom', path: ['operations'], message: 'Duplicate operation receipt.' })
      }
      if (operation.revision <= previousRevision || operation.revision > state.revision) {
        context.addIssue({ code: 'custom', path: ['operations'], message: 'Operation receipt revisions must be ordered.' })
      }
      seenOperationIds.add(operation.operationId)
      previousRevision = operation.revision
    }

    if (state.status === 'running') {
      if (state.queuedCycles === 0) {
        context.addIssue({ code: 'custom', path: ['queuedCycles'], message: 'A running factory needs queued work.' })
      }
      if (!hasCycleInputs(state)) {
        context.addIssue({ code: 'custom', path: ['resources'], message: 'A running factory needs cycle inputs.' })
      }
      if (state.powerUnits < state.config.recipe.powerPerCycle) {
        context.addIssue({ code: 'custom', path: ['powerUnits'], message: 'A running factory needs cycle power.' })
      }
      if (state.fuelUnits < state.config.recipe.fuelPerCycle) {
        context.addIssue({ code: 'custom', path: ['fuelUnits'], message: 'A running factory needs cycle fuel.' })
      }
      if (state.outputBufferUnits + state.config.recipe.outputUnitsPerCycle > state.config.limits.outputBufferCapacityUnits) {
        context.addIssue({ code: 'custom', path: ['outputBufferUnits'], message: 'A running factory needs output capacity.' })
      }
    }
  })

export type RemoteFactoryState = z.infer<typeof remoteFactoryStateSchema>

const supplySchema = z.strictObject({
  resources: resourceQuantitiesSchema.optional(),
  powerUnits: quantitySchema.optional(),
  fuelUnits: quantitySchema.optional()
})

const operationBase = {
  operationId: uuidV7Schema,
  factoryId: uuidV7Schema,
  expectedRevision: timestampSchema,
  nowMs: timestampSchema
}

export const remoteFactoryOperationSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...operationBase, type: z.literal('enqueue'), cycles: positiveQuantitySchema }),
  z.strictObject({ ...operationBase, type: z.literal('start') }),
  z.strictObject({ ...operationBase, type: z.literal('pause') }),
  z.strictObject({ ...operationBase, type: z.literal('resume'), supply: supplySchema.optional() }),
  z.strictObject({ ...operationBase, type: z.literal('recover'), supply: supplySchema.optional() }),
  z.strictObject({ ...operationBase, type: z.literal('restart'), supply: supplySchema.optional() }),
  z.strictObject({ ...operationBase, type: z.literal('collect'), units: positiveQuantitySchema })
])

export type RemoteFactoryOperation = z.infer<typeof remoteFactoryOperationSchema>

export const remoteFactoryAuthorizationSchema = z.strictObject({
  factoryId: uuidV7Schema,
  role: z.enum(['owner', 'operator', 'denied'])
})

export type RemoteFactoryAuthorization = z.infer<typeof remoteFactoryAuthorizationSchema>

export const remoteFactoryOperationInputSchema = z.strictObject({
  operation: remoteFactoryOperationSchema,
  authorization: remoteFactoryAuthorizationSchema
})

export type RemoteFactoryOperationInput = z.infer<typeof remoteFactoryOperationInputSchema>

export const remoteFactoryAdvanceInputSchema = z.strictObject({
  expectedRevision: timestampSchema,
  nowMs: timestampSchema
})

export type RemoteFactoryAdvanceInput = z.infer<typeof remoteFactoryAdvanceInputSchema>

export const remoteFactoryCreateInputSchema = z.strictObject({
  factoryId: uuidV7Schema,
  ownerUserId: userIdSchema,
  location: remoteFactoryLocationSchema,
  config: remoteFactoryConfigSchema,
  initialResources: resourceQuantitiesSchema.optional(),
  initialPowerUnits: quantitySchema.optional(),
  initialFuelUnits: quantitySchema.optional(),
  nowMs: timestampSchema
})

export type RemoteFactoryCreateInput = z.infer<typeof remoteFactoryCreateInputSchema>

export type RemoteFactoryFailureCode =
  | 'INVALID_STATE'
  | 'INVALID_INPUT'
  | 'INVALID_CONFIGURATION'
  | 'INVALID_OPERATION'
  | 'INVALID_AUTHORIZATION'
  | 'FACTORY_SCOPE_MISMATCH'
  | 'UNAUTHORIZED'
  | 'INVALID_TIMESTAMP'
  | 'TIMESTAMP_OUT_OF_ORDER'
  | 'REVISION_CONFLICT'
  | 'REVISION_EXHAUSTED'
  | 'ADVANCE_REQUIRED'
  | 'INVALID_TRANSITION'
  | 'OPERATION_ID_CONFLICT'
  | 'OPERATION_LOG_FULL'
  | 'QUEUE_EMPTY'
  | 'QUEUE_LIMIT_REACHED'
  | 'OUTPUT_UNAVAILABLE'
  | 'OUTPUT_BUFFER_FULL'
  | 'INPUT_BUFFER_FULL'
  | 'POWER_BUFFER_FULL'
  | 'FUEL_BUFFER_FULL'
  | 'INSUFFICIENT_INPUT'
  | 'INSUFFICIENT_POWER'
  | 'INSUFFICIENT_FUEL'
  | 'QUANTITY_OVERFLOW'

/** The host must commit all returned commands in one transaction. */
export type RemoteFactoryHostCommand =
  | Readonly<{
      type: 'compare_and_set_remote_factory_state'
      expectedRevision: number
      nextState: RemoteFactoryState
    }>
  | Readonly<{
      type: 'credit_owner_factory_output'
      operationId: string
      factoryId: string
      ownerUserId: string
      resourceId: string
      units: number
    }>
  | Readonly<{
      type: 'debit_owner_factory_supplies'
      operationId: string
      factoryId: string
      ownerUserId: string
      resources: Readonly<Record<string, number>>
      powerUnits: number
      fuelUnits: number
    }>

export type RemoteFactoryPolicyResult =
  | Readonly<{
      ok: true
      code: 'APPLIED' | 'OPERATION_REPLAYED' | 'ADVANCED' | 'NO_CHANGE'
      state: RemoteFactoryState
      changed: boolean
      replayed: boolean
      hostCommands: readonly RemoteFactoryHostCommand[]
    }>
  | Readonly<{
      ok: false
      code: RemoteFactoryFailureCode
      hostCommands: readonly []
    }>

export type RemoteFactoryCreateResult =
  | Readonly<{ ok: true; state: RemoteFactoryState }>
  | Readonly<{ ok: false; code: RemoteFactoryFailureCode }>

const EMPTY_COMMANDS = Object.freeze([]) as readonly []

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

const sortedRecord = (value: Readonly<Record<string, number>>): Readonly<Record<string, number>> =>
  Object.freeze(Object.fromEntries(Object.entries(value).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))))

const freezeConfig = (config: RemoteFactoryConfig): RemoteFactoryConfig =>
  Object.freeze({
    recipe: Object.freeze({
      ...config.recipe,
      inputPerCycle: sortedRecord(config.recipe.inputPerCycle)
    }),
    limits: Object.freeze({ ...config.limits })
  })

const freezeState = (state: RemoteFactoryState): RemoteFactoryState =>
  Object.freeze({
    ...state,
    location: Object.freeze({ ...state.location }),
    config: freezeConfig(state.config),
    resources: sortedRecord(state.resources),
    operations: Object.freeze(state.operations.map((operation) => Object.freeze({ ...operation })))
  })

const failure = (code: RemoteFactoryFailureCode): RemoteFactoryPolicyResult =>
  Object.freeze({ ok: false, code, hostCommands: EMPTY_COMMANDS })

const stateResult = (
  state: RemoteFactoryState,
  expectedRevision: number,
  code: 'APPLIED' | 'OPERATION_REPLAYED' | 'ADVANCED' | 'NO_CHANGE',
  changed: boolean,
  replayed: boolean,
  additionalHostCommands: readonly RemoteFactoryHostCommand[] = []
): RemoteFactoryPolicyResult => {
  const savedState = freezeState(state)
  return Object.freeze({
    ok: true,
    code,
    state: savedState,
    changed,
    replayed,
    hostCommands: changed
      ? Object.freeze([
          ...additionalHostCommands,
          Object.freeze({
            type: 'compare_and_set_remote_factory_state' as const,
            expectedRevision,
            nextState: savedState
          })
        ])
      : EMPTY_COMMANDS
  })
}

const hasCycleInputs = (state: Pick<RemoteFactoryState, 'config' | 'resources'>): boolean =>
  Object.entries(state.config.recipe.inputPerCycle).every(([resourceId, required]) => (state.resources[resourceId] ?? 0) >= required)

const availableCycles = (state: RemoteFactoryState): number => {
  const { recipe, limits } = state.config
  let available = Math.min(
    state.queuedCycles,
    Math.floor((limits.outputBufferCapacityUnits - state.outputBufferUnits) / recipe.outputUnitsPerCycle)
  )
  for (const [resourceId, required] of Object.entries(recipe.inputPerCycle)) {
    available = Math.min(available, Math.floor((state.resources[resourceId] ?? 0) / required))
  }
  if (recipe.powerPerCycle > 0) available = Math.min(available, Math.floor(state.powerUnits / recipe.powerPerCycle))
  if (recipe.fuelPerCycle > 0) available = Math.min(available, Math.floor(state.fuelUnits / recipe.fuelPerCycle))
  return available
}

const nextRunningStatus = (state: RemoteFactoryState): RemoteFactoryStatus => {
  if (state.queuedCycles === 0) return 'paused'
  if (state.outputBufferUnits + state.config.recipe.outputUnitsPerCycle > state.config.limits.outputBufferCapacityUnits) {
    return 'full'
  }
  if (!hasCycleInputs(state)) return 'exhausted'
  if (state.powerUnits < state.config.recipe.powerPerCycle || state.fuelUnits < state.config.recipe.fuelPerCycle) {
    return 'exhausted'
  }
  return 'running'
}

const normalizeSupply = (
  state: RemoteFactoryState,
  supply: z.infer<typeof supplySchema> | undefined
):
  | Readonly<{
      ok: true
      resources: Readonly<Record<string, number>>
      powerUnits: number
      fuelUnits: number
    }>
  | Readonly<{ ok: false; code: RemoteFactoryFailureCode }> => {
  const resources = { ...state.resources }
  const inputIds = new Set(Object.keys(state.config.recipe.inputPerCycle))
  for (const [resourceId, units] of Object.entries(supply?.resources ?? {})) {
    if (!inputIds.has(resourceId)) return { ok: false, code: 'INVALID_INPUT' }
    const next = (resources[resourceId] ?? 0) + units
    if (!Number.isSafeInteger(next) || next > MAX_REMOTE_FACTORY_QUANTITY) return { ok: false, code: 'QUANTITY_OVERFLOW' }
    resources[resourceId] = next
  }
  const totalInputUnits = Object.values(resources).reduce((total, units) => total + BigInt(units), 0n)
  if (totalInputUnits > BigInt(state.config.limits.inputBufferCapacityUnits)) return { ok: false, code: 'INPUT_BUFFER_FULL' }

  const powerUnits = state.powerUnits + (supply?.powerUnits ?? 0)
  if (!Number.isSafeInteger(powerUnits) || powerUnits > state.config.limits.powerCapacityUnits) {
    return { ok: false, code: powerUnits > state.config.limits.powerCapacityUnits ? 'POWER_BUFFER_FULL' : 'QUANTITY_OVERFLOW' }
  }
  const fuelUnits = state.fuelUnits + (supply?.fuelUnits ?? 0)
  if (!Number.isSafeInteger(fuelUnits) || fuelUnits > state.config.limits.fuelCapacityUnits) {
    return { ok: false, code: fuelUnits > state.config.limits.fuelCapacityUnits ? 'FUEL_BUFFER_FULL' : 'QUANTITY_OVERFLOW' }
  }
  return { ok: true, resources: sortedRecord(resources), powerUnits, fuelUnits }
}

const operationalError = (state: RemoteFactoryState): RemoteFactoryFailureCode | null => {
  if (state.queuedCycles === 0) return 'QUEUE_EMPTY'
  if (state.outputBufferUnits + state.config.recipe.outputUnitsPerCycle > state.config.limits.outputBufferCapacityUnits) {
    return 'OUTPUT_BUFFER_FULL'
  }
  if (!hasCycleInputs(state)) return 'INSUFFICIENT_INPUT'
  if (state.powerUnits < state.config.recipe.powerPerCycle) return 'INSUFFICIENT_POWER'
  if (state.fuelUnits < state.config.recipe.fuelPerCycle) return 'INSUFFICIENT_FUEL'
  return null
}

const canonicalJson = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

const operationFingerprint = (operation: RemoteFactoryOperation): string => canonicalJson(operation)

/** Creates a portable orbital factory state. No scene, landing, or robot-model data is stored. */
export const createRemoteFactoryState = (input: RemoteFactoryCreateInput): RemoteFactoryCreateResult => {
  if (
    isRecord(input) &&
    Object.prototype.hasOwnProperty.call(input, 'config') &&
    !remoteFactoryConfigSchema.safeParse(input.config).success
  ) {
    return Object.freeze({ ok: false, code: 'INVALID_CONFIGURATION' })
  }
  const parsed = remoteFactoryCreateInputSchema.safeParse(input)
  if (!parsed.success) return Object.freeze({ ok: false, code: 'INVALID_INPUT' })
  const value = parsed.data
  const resources = Object.fromEntries(
    Object.keys(value.config.recipe.inputPerCycle)
      .sort()
      .map((resourceId) => [resourceId, value.initialResources?.[resourceId] ?? 0])
  ) as Record<string, number>
  if (Object.keys(value.initialResources ?? {}).some((resourceId) => !Object.prototype.hasOwnProperty.call(resources, resourceId))) {
    return Object.freeze({ ok: false, code: 'INVALID_INPUT' })
  }
  const totalInputUnits = Object.values(resources).reduce((total, units) => total + BigInt(units), 0n)
  if (totalInputUnits > BigInt(value.config.limits.inputBufferCapacityUnits)) {
    return Object.freeze({ ok: false, code: 'INPUT_BUFFER_FULL' })
  }
  const powerUnits = value.initialPowerUnits ?? 0
  if (powerUnits > value.config.limits.powerCapacityUnits) return Object.freeze({ ok: false, code: 'POWER_BUFFER_FULL' })
  const fuelUnits = value.initialFuelUnits ?? 0
  if (fuelUnits > value.config.limits.fuelCapacityUnits) return Object.freeze({ ok: false, code: 'FUEL_BUFFER_FULL' })

  const state = freezeState({
    factoryId: value.factoryId,
    ownerUserId: value.ownerUserId,
    location: value.location,
    revision: 0,
    status: 'configured',
    config: value.config,
    resources,
    powerUnits,
    fuelUnits,
    outputBufferUnits: 0,
    queuedCycles: 0,
    productionRemainder: 0,
    lastAdvancedAtMs: value.nowMs,
    operations: []
  })
  return Object.freeze({ ok: true, state })
}

const applyCompletedCycles = (state: RemoteFactoryState, cycles: number, remainder: number): RemoteFactoryState => {
  const { recipe } = state.config
  const resources = { ...state.resources }
  for (const [resourceId, required] of Object.entries(recipe.inputPerCycle)) {
    resources[resourceId] = (resources[resourceId] ?? 0) - required * cycles
  }
  const next = {
    ...state,
    resources: sortedRecord(resources),
    powerUnits: state.powerUnits - recipe.powerPerCycle * cycles,
    fuelUnits: state.fuelUnits - recipe.fuelPerCycle * cycles,
    outputBufferUnits: state.outputBufferUnits + recipe.outputUnitsPerCycle * cycles,
    queuedCycles: state.queuedCycles - cycles,
    productionRemainder: remainder
  }
  return { ...next, status: nextRunningStatus(next) }
}

const applySupplyToState = (
  state: RemoteFactoryState,
  supply: z.infer<typeof supplySchema> | undefined
): Readonly<{ ok: true; state: RemoteFactoryState }> | Readonly<{ ok: false; code: RemoteFactoryFailureCode }> => {
  const normalized = normalizeSupply(state, supply)
  if (!normalized.ok) return normalized
  return {
    ok: true,
    state: {
      ...state,
      resources: normalized.resources,
      powerUnits: normalized.powerUnits,
      fuelUnits: normalized.fuelUnits
    }
  }
}

const nextOperationState = (
  current: RemoteFactoryState,
  operation: RemoteFactoryOperation,
  fingerprint: string,
  update: (state: RemoteFactoryState) => RemoteFactoryState,
  additionalHostCommands: readonly RemoteFactoryHostCommand[] = []
): RemoteFactoryPolicyResult => {
  if (current.revision >= MAX_SAFE_INTEGER) return failure('REVISION_EXHAUSTED')
  if (current.operations.length >= MAX_REMOTE_FACTORY_OPERATIONS) return failure('OPERATION_LOG_FULL')
  const revision = current.revision + 1
  const updated = update(current)
  const operationReceipt: RemoteFactoryOperationReceipt = Object.freeze({
    operationId: operation.operationId,
    requestFingerprint: fingerprint,
    revision
  })
  const nextState = freezeState({
    ...updated,
    revision,
    lastAdvancedAtMs: operation.nowMs,
    operations: [...current.operations, operationReceipt]
  })
  if (!remoteFactoryStateSchema.safeParse(nextState).success) return failure('INVALID_STATE')
  return stateResult(nextState, current.revision, 'APPLIED', true, false, additionalHostCommands)
}

/**
 * Applies an owner/operator command. Authorization and supplies must be resolved by the trusted host,
 * never copied from browser input; host commands and state CAS must commit atomically.
 */
export const applyRemoteFactoryOperation = (
  inputState: RemoteFactoryState,
  input: RemoteFactoryOperationInput
): RemoteFactoryPolicyResult => {
  const parsedState = remoteFactoryStateSchema.safeParse(inputState)
  if (!parsedState.success) return failure('INVALID_STATE')
  if (isRecord(input) && isRecord(input.operation) && !timestampSchema.safeParse(input.operation.nowMs).success) {
    return failure('INVALID_TIMESTAMP')
  }
  if (isRecord(input) && !remoteFactoryAuthorizationSchema.safeParse(input.authorization).success) {
    return failure('INVALID_AUTHORIZATION')
  }
  const parsedInput = remoteFactoryOperationInputSchema.safeParse(input)
  if (!parsedInput.success) return failure('INVALID_OPERATION')
  const current = freezeState(parsedState.data)
  const { operation, authorization } = parsedInput.data

  if (operation.factoryId !== current.factoryId || authorization.factoryId !== current.factoryId) {
    return failure('FACTORY_SCOPE_MISMATCH')
  }
  if (authorization.role !== 'owner' && authorization.role !== 'operator') return failure('UNAUTHORIZED')

  const fingerprint = operationFingerprint(operation)
  const previousOperation = current.operations.find((item) => item.operationId === operation.operationId)
  if (previousOperation) {
    if (previousOperation.requestFingerprint !== fingerprint) return failure('OPERATION_ID_CONFLICT')
    return stateResult(current, current.revision, 'OPERATION_REPLAYED', false, true)
  }

  if (operation.expectedRevision !== current.revision) return failure('REVISION_CONFLICT')
  if (operation.nowMs < current.lastAdvancedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
  if (current.status === 'running' && operation.nowMs > current.lastAdvancedAtMs) return failure('ADVANCE_REQUIRED')
  if (fingerprint.length > MAX_REMOTE_FACTORY_OPERATION_FINGERPRINT_LENGTH) return failure('INVALID_OPERATION')

  if (operation.type === 'enqueue') {
    if (current.status !== 'configured' && current.status !== 'paused' && current.status !== 'running') {
      return failure('INVALID_TRANSITION')
    }
    if (current.queuedCycles + operation.cycles > current.config.limits.maxQueuedCycles) return failure('QUEUE_LIMIT_REACHED')
    return nextOperationState(current, operation, fingerprint, (state) => ({
      ...state,
      queuedCycles: state.queuedCycles + operation.cycles
    }))
  }

  if (operation.type === 'collect') {
    if (operation.units > current.outputBufferUnits) return failure('OUTPUT_UNAVAILABLE')
    const creditOutput: RemoteFactoryHostCommand = Object.freeze({
      type: 'credit_owner_factory_output',
      operationId: operation.operationId,
      factoryId: current.factoryId,
      ownerUserId: current.ownerUserId,
      resourceId: current.config.recipe.outputResourceId,
      units: operation.units
    })
    return nextOperationState(
      current,
      operation,
      fingerprint,
      (state) => ({ ...state, outputBufferUnits: state.outputBufferUnits - operation.units }),
      [creditOutput]
    )
  }

  if (operation.type === 'pause') {
    if (current.status !== 'running') return failure('INVALID_TRANSITION')
    return nextOperationState(current, operation, fingerprint, (state) => ({ ...state, status: 'paused' }))
  }

  if (operation.type === 'start' || operation.type === 'resume' || operation.type === 'recover' || operation.type === 'restart') {
    const allowedStatus =
      (operation.type === 'start' && current.status === 'configured') ||
      (operation.type === 'resume' && current.status === 'paused') ||
      (operation.type === 'recover' && current.status === 'exhausted') ||
      (operation.type === 'restart' && current.status === 'full')
    if (!allowedStatus) return failure('INVALID_TRANSITION')

    const supplyResult = applySupplyToState(current, operation.type === 'start' ? undefined : operation.supply)
    if (!supplyResult.ok) return failure(supplyResult.code)
    const readyError = operationalError(supplyResult.state)
    if (readyError) return failure(readyError)
    const supply = operation.type === 'start' ? undefined : operation.supply
    const resources = sortedRecord(Object.fromEntries(Object.entries(supply?.resources ?? {}).filter(([, units]) => units > 0)))
    const powerUnits = supply?.powerUnits ?? 0
    const fuelUnits = supply?.fuelUnits ?? 0
    const debitSupplies: RemoteFactoryHostCommand = Object.freeze({
      type: 'debit_owner_factory_supplies',
      operationId: operation.operationId,
      factoryId: current.factoryId,
      ownerUserId: current.ownerUserId,
      resources,
      powerUnits,
      fuelUnits
    })
    const additionalHostCommands: readonly RemoteFactoryHostCommand[] =
      Object.keys(resources).length > 0 || powerUnits > 0 || fuelUnits > 0 ? [debitSupplies] : []
    return nextOperationState(
      current,
      operation,
      fingerprint,
      () => ({ ...supplyResult.state, status: 'running', lastAdvancedAtMs: operation.nowMs }),
      additionalHostCommands
    )
  }

  return failure('INVALID_OPERATION')
}

const advanceFailure = (code: RemoteFactoryFailureCode): RemoteFactoryPolicyResult => failure(code)

/**
 * Advances host-authoritative production by at most the configured offline window.
 * Excess elapsed time is discarded because the watermark moves to nowMs. Call only from trusted host scheduling.
 */
export const advanceRemoteFactory = (inputState: RemoteFactoryState, input: RemoteFactoryAdvanceInput): RemoteFactoryPolicyResult => {
  const parsedState = remoteFactoryStateSchema.safeParse(inputState)
  if (!parsedState.success) return advanceFailure('INVALID_STATE')
  if (isRecord(input) && !timestampSchema.safeParse(input.nowMs).success) return advanceFailure('INVALID_TIMESTAMP')
  const parsedInput = remoteFactoryAdvanceInputSchema.safeParse(input)
  if (!parsedInput.success) return advanceFailure('INVALID_INPUT')
  const current = freezeState(parsedState.data)
  const { expectedRevision, nowMs } = parsedInput.data
  if (expectedRevision !== current.revision) return advanceFailure('REVISION_CONFLICT')
  if (nowMs < current.lastAdvancedAtMs) return advanceFailure('TIMESTAMP_OUT_OF_ORDER')
  if (nowMs === current.lastAdvancedAtMs || current.status !== 'running') {
    return stateResult(current, current.revision, 'NO_CHANGE', false, false)
  }
  if (current.revision >= MAX_SAFE_INTEGER) return advanceFailure('REVISION_EXHAUSTED')

  const elapsedMs = Math.min(nowMs - current.lastAdvancedAtMs, current.config.limits.maxOfflineProgressMs)
  const numerator = BigInt(current.productionRemainder) + BigInt(elapsedMs) * BigInt(current.config.recipe.productionCyclesPerHour)
  const dueCycles = numerator / BigInt(PRODUCTION_HOUR_MS)
  const available = availableCycles(current)
  if (available === 0) {
    const status = nextRunningStatus(current)
    const nextState = freezeState({
      ...current,
      revision: current.revision + 1,
      status,
      productionRemainder: 0,
      lastAdvancedAtMs: nowMs
    })
    if (!remoteFactoryStateSchema.safeParse(nextState).success) return advanceFailure('INVALID_STATE')
    return stateResult(nextState, current.revision, 'ADVANCED', true, false)
  }

  const producedCycles = dueCycles < BigInt(available) ? Number(dueCycles) : available
  const wasCappedAtLimit = dueCycles >= BigInt(available)
  const nextRemainder = wasCappedAtLimit ? 0 : Number(numerator % BigInt(PRODUCTION_HOUR_MS))
  const produced = applyCompletedCycles(current, producedCycles, nextRemainder)
  const nextState = freezeState({
    ...produced,
    revision: current.revision + 1,
    lastAdvancedAtMs: nowMs,
    productionRemainder: produced.status === 'running' ? produced.productionRemainder : 0
  })
  if (!remoteFactoryStateSchema.safeParse(nextState).success) return advanceFailure('INVALID_STATE')
  return stateResult(nextState, current.revision, 'ADVANCED', true, false)
}
