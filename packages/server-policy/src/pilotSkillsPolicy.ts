import * as z from 'zod'

export const MAX_MMOOMM_PILOT_SKILLS = 64
export const MAX_MMOOMM_PILOT_SKILL_OPERATION_RECEIPTS = 1_024
export const MAX_MMOOMM_PILOT_SKILL_TRAINING_MS = 7 * 24 * 60 * 60 * 1_000
export const MAX_MMOOMM_PILOT_SKILL_BONUS_BPS = 10_000

const uuidV7Schema = z.uuidv7()
const timestampSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const skillCodeSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u)
const localizedNameSchema = z.strictObject({
  en: z.string().trim().min(1).max(120),
  ru: z.string().trim().min(1).max(120)
})
const skillLevelSchema = z.number().int().min(0).max(5)
const positiveSkillLevelSchema = z.number().int().min(1).max(5)

const prerequisiteSchema = z.strictObject({
  skillCode: skillCodeSchema,
  level: positiveSkillLevelSchema
})

const skillDefinitionSchema = z.strictObject({
  skillCode: skillCodeSchema,
  name: localizedNameSchema,
  description: localizedNameSchema,
  trainingMsByLevel: z.array(z.number().int().min(1).max(MAX_MMOOMM_PILOT_SKILL_TRAINING_MS)).length(5),
  prerequisites: z.array(prerequisiteSchema).max(16),
  miningYieldBonusBpsPerLevel: z.number().int().min(0).max(2_000),
  productionSpeedBonusBpsPerLevel: z.number().int().min(0).max(2_000)
})

export const mmoommPilotSkillCatalogSchema = z.strictObject({
  catalogVersion: z.number().int().min(1).max(2_147_483_647),
  skills: z.array(skillDefinitionSchema).min(1).max(MAX_MMOOMM_PILOT_SKILLS)
})

export type MmoommPilotSkillCatalog = z.infer<typeof mmoommPilotSkillCatalogSchema>
export type MmoommPilotSkillDefinition = z.infer<typeof skillDefinitionSchema>

const trainingSchema = z.strictObject({
  skillCode: skillCodeSchema,
  targetLevel: positiveSkillLevelSchema,
  startedAtMs: timestampSchema,
  completesAtMs: timestampSchema
})

const skillRankSchema = z.strictObject({
  skillCode: skillCodeSchema,
  level: skillLevelSchema
})

const operationReceiptSchema = z.strictObject({
  operationId: uuidV7Schema,
  requestFingerprint: z.string().min(1).max(160),
  revision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
})

export const mmoommPilotSkillsStateSchema = z.strictObject({
  pilotId: uuidV7Schema,
  catalogVersion: z.number().int().min(1).max(2_147_483_647),
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  updatedAtMs: timestampSchema,
  skills: z.array(skillRankSchema).min(1).max(MAX_MMOOMM_PILOT_SKILLS).readonly(),
  training: trainingSchema.nullable(),
  operations: z.array(operationReceiptSchema).max(MAX_MMOOMM_PILOT_SKILL_OPERATION_RECEIPTS).readonly()
})

export type MmoommPilotSkillsState = z.infer<typeof mmoommPilotSkillsStateSchema>

const operationBase = {
  operationId: uuidV7Schema,
  expectedRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  nowMs: timestampSchema
}

export const mmoommPilotSkillOperationSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...operationBase, type: z.literal('start'), skillCode: skillCodeSchema }),
  z.strictObject({ ...operationBase, type: z.literal('complete') }),
  z.strictObject({ ...operationBase, type: z.literal('cancel') })
])

export type MmoommPilotSkillOperation = z.infer<typeof mmoommPilotSkillOperationSchema>

export type MmoommPilotSkillEffects = Readonly<{
  catalogVersion: number
  stateRevision: number
  miningYieldBonusBps: number
  productionSpeedBonusBps: number
}>

export type MmoommPilotSkillFailureCode =
  | 'INVALID_CATALOG'
  | 'INVALID_STATE'
  | 'INVALID_OPERATION'
  | 'CATALOG_VERSION_MISMATCH'
  | 'REVISION_CONFLICT'
  | 'REVISION_EXHAUSTED'
  | 'OPERATION_ID_CONFLICT'
  | 'OPERATION_LOG_FULL'
  | 'SKILL_NOT_FOUND'
  | 'SKILL_MAX_LEVEL'
  | 'PREREQUISITE_NOT_MET'
  | 'TRAINING_ALREADY_ACTIVE'
  | 'TRAINING_NOT_ACTIVE'
  | 'TRAINING_NOT_READY'
  | 'TIMESTAMP_OUT_OF_ORDER'
  | 'TIMESTAMP_OVERFLOW'

export type MmoommPilotSkillPolicyResult<T> = Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; code: MmoommPilotSkillFailureCode }>

export type MmoommPilotSkillHostCommand = Readonly<{
  type: 'compare_and_set_pilot_skills_state'
  expectedRevision: number
  nextState: MmoommPilotSkillsState
}>

export type MmoommPilotSkillTransitionResult =
  | Readonly<{
      ok: true
      state: MmoommPilotSkillsState
      changed: boolean
      replayed: boolean
      hostCommands: readonly MmoommPilotSkillHostCommand[]
    }>
  | Readonly<{ ok: false; code: MmoommPilotSkillFailureCode }>

const failure = (code: MmoommPilotSkillFailureCode) => Object.freeze({ ok: false as const, code })
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const parseCatalog = (value: unknown): MmoommPilotSkillCatalog | null => {
  const parsed = mmoommPilotSkillCatalogSchema.safeParse(value)
  if (!parsed.success) return null

  const byCode = new Map(parsed.data.skills.map((skill) => [skill.skillCode, skill]))
  if (byCode.size !== parsed.data.skills.length) return null

  for (const skill of parsed.data.skills) {
    const prerequisites = new Set<string>()
    for (const prerequisite of skill.prerequisites) {
      if (prerequisite.skillCode === skill.skillCode || !byCode.has(prerequisite.skillCode) || prerequisites.has(prerequisite.skillCode))
        return null
      prerequisites.add(prerequisite.skillCode)
    }
  }

  const visiting = new Set<string>()
  const visited = new Set<string>()
  const hasCycle = (skillCode: string): boolean => {
    if (visiting.has(skillCode)) return true
    if (visited.has(skillCode)) return false
    visiting.add(skillCode)
    const skill = byCode.get(skillCode)
    if (!skill) return true
    for (const prerequisite of skill.prerequisites) {
      if (hasCycle(prerequisite.skillCode)) return true
    }
    visiting.delete(skillCode)
    visited.add(skillCode)
    return false
  }
  for (const skill of parsed.data.skills) if (hasCycle(skill.skillCode)) return null
  return parsed.data
}

const cloneFrozenState = (state: MmoommPilotSkillsState): MmoommPilotSkillsState =>
  Object.freeze({
    ...state,
    skills: Object.freeze(state.skills.map((skill) => Object.freeze({ ...skill }))),
    training: state.training ? Object.freeze({ ...state.training }) : null,
    operations: Object.freeze(state.operations.map((operation) => Object.freeze({ ...operation })))
  })

const validateStateForCatalog = (state: MmoommPilotSkillsState, catalog: MmoommPilotSkillCatalog): MmoommPilotSkillFailureCode | null => {
  if (state.catalogVersion !== catalog.catalogVersion) return 'CATALOG_VERSION_MISMATCH'
  if (state.skills.length !== catalog.skills.length) return 'INVALID_STATE'

  const rankByCode = new Map(state.skills.map((skill) => [skill.skillCode, skill.level]))
  if (rankByCode.size !== state.skills.length) return 'INVALID_STATE'
  const definitionByCode = new Map(catalog.skills.map((skill) => [skill.skillCode, skill]))

  for (const rank of state.skills) {
    const definition = definitionByCode.get(rank.skillCode)
    if (!definition) return 'INVALID_STATE'
    if (rank.level > 0) {
      for (const prerequisite of definition.prerequisites) {
        if ((rankByCode.get(prerequisite.skillCode) ?? -1) < prerequisite.level) return 'INVALID_STATE'
      }
    }
  }

  if (state.training) {
    const definition = definitionByCode.get(state.training.skillCode)
    const currentLevel = rankByCode.get(state.training.skillCode)
    if (
      !definition ||
      currentLevel === undefined ||
      state.training.targetLevel !== currentLevel + 1 ||
      state.training.completesAtMs <= state.training.startedAtMs ||
      state.training.startedAtMs < state.updatedAtMs
    )
      return 'INVALID_STATE'
    for (const prerequisite of definition.prerequisites) {
      if ((rankByCode.get(prerequisite.skillCode) ?? -1) < prerequisite.level) return 'INVALID_STATE'
    }
  }

  const seenOperations = new Set<string>()
  let lastRevision = 0
  for (const operation of state.operations) {
    if (seenOperations.has(operation.operationId) || operation.revision <= lastRevision || operation.revision > state.revision)
      return 'INVALID_STATE'
    seenOperations.add(operation.operationId)
    lastRevision = operation.revision
  }
  return null
}

const prerequisitesMet = (skill: MmoommPilotSkillDefinition, levels: ReadonlyMap<string, number>): boolean =>
  skill.prerequisites.every((prerequisite) => (levels.get(prerequisite.skillCode) ?? 0) >= prerequisite.level)

export const createMmoommPilotSkillsState = (
  input: Readonly<{
    pilotId: string
    catalog: unknown
    nowMs: number
    initialLevels?: Readonly<Record<string, number>>
  }>
): MmoommPilotSkillPolicyResult<MmoommPilotSkillsState> => {
  if (!isRecord(input)) return failure('INVALID_STATE')
  const catalog = parseCatalog(input.catalog)
  if (!catalog) return failure('INVALID_CATALOG')
  if (!uuidV7Schema.safeParse(input.pilotId).success || !timestampSchema.safeParse(input.nowMs).success) {
    return failure('INVALID_STATE')
  }
  const initialLevels = input.initialLevels ?? {}
  if (!isRecord(initialLevels)) return failure('INVALID_STATE')
  if (Object.keys(initialLevels).some((code) => !catalog.skills.some((skill) => skill.skillCode === code))) {
    return failure('INVALID_STATE')
  }
  const skills = catalog.skills
    .map(({ skillCode }) => ({ skillCode, level: initialLevels[skillCode] ?? 0 }))
    .sort((left, right) => left.skillCode.localeCompare(right.skillCode))
  if (skills.some((skill) => !skillLevelSchema.safeParse(skill.level).success)) return failure('INVALID_STATE')
  const state = mmoommPilotSkillsStateSchema.safeParse({
    pilotId: input.pilotId,
    catalogVersion: catalog.catalogVersion,
    revision: 0,
    updatedAtMs: input.nowMs,
    skills,
    training: null,
    operations: []
  })
  if (!state.success || validateStateForCatalog(state.data, catalog)) return failure('INVALID_STATE')
  return Object.freeze({ ok: true, value: cloneFrozenState(state.data) })
}

const operationFingerprint = (operation: MmoommPilotSkillOperation): string =>
  operation.type === 'start'
    ? ['start', operation.expectedRevision, operation.skillCode].join('|')
    : [operation.type, operation.expectedRevision].join('|')

const makeTransitionSuccess = (
  state: MmoommPilotSkillsState,
  previousRevision: number,
  changed: boolean,
  replayed: boolean
): MmoommPilotSkillTransitionResult =>
  Object.freeze({
    ok: true,
    state,
    changed,
    replayed,
    hostCommands: changed
      ? Object.freeze([
          Object.freeze({
            type: 'compare_and_set_pilot_skills_state' as const,
            expectedRevision: previousRevision,
            nextState: state
          })
        ])
      : Object.freeze([])
  })

export const transitionMmoommPilotSkills = (
  input: Readonly<{
    state: unknown
    catalog: unknown
    operation: unknown
  }>
): MmoommPilotSkillTransitionResult => {
  if (!isRecord(input)) return failure('INVALID_OPERATION')
  const catalog = parseCatalog(input.catalog)
  if (!catalog) return failure('INVALID_CATALOG')
  const parsedState = mmoommPilotSkillsStateSchema.safeParse(input.state)
  if (!parsedState.success) return failure('INVALID_STATE')
  const state = parsedState.data
  const stateError = validateStateForCatalog(state, catalog)
  if (stateError) return failure(stateError)
  const parsedOperation = mmoommPilotSkillOperationSchema.safeParse(input.operation)
  if (!parsedOperation.success) return failure('INVALID_OPERATION')
  const operation = parsedOperation.data

  const fingerprint = operationFingerprint(operation)
  const prior = state.operations.find((receipt) => receipt.operationId === operation.operationId)
  if (prior) {
    if (prior.requestFingerprint !== fingerprint) return failure('OPERATION_ID_CONFLICT')
    return makeTransitionSuccess(cloneFrozenState(state), state.revision, false, true)
  }
  if (operation.expectedRevision !== state.revision) return failure('REVISION_CONFLICT')
  if (operation.nowMs < state.updatedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
  if (state.operations.length >= MAX_MMOOMM_PILOT_SKILL_OPERATION_RECEIPTS) return failure('OPERATION_LOG_FULL')
  if (state.revision >= Number.MAX_SAFE_INTEGER) return failure('REVISION_EXHAUSTED')

  const levels = new Map(state.skills.map((skill) => [skill.skillCode, skill.level]))
  let training = state.training ? { ...state.training } : null
  const nextSkills = state.skills.map((skill) => ({ ...skill }))

  if (operation.type === 'start') {
    if (training) return failure('TRAINING_ALREADY_ACTIVE')
    const skill = catalog.skills.find((candidate) => candidate.skillCode === operation.skillCode)
    if (!skill) return failure('SKILL_NOT_FOUND')
    const currentLevel = levels.get(skill.skillCode)
    if (currentLevel === undefined) return failure('INVALID_STATE')
    if (currentLevel >= 5) return failure('SKILL_MAX_LEVEL')
    if (!prerequisitesMet(skill, levels)) return failure('PREREQUISITE_NOT_MET')
    const targetLevel = currentLevel + 1
    const durationMs = skill.trainingMsByLevel[targetLevel - 1]
    if (!durationMs) return failure('INVALID_CATALOG')
    const completesAtMs = operation.nowMs + durationMs
    if (!Number.isSafeInteger(completesAtMs)) return failure('TIMESTAMP_OVERFLOW')
    training = {
      skillCode: skill.skillCode,
      targetLevel,
      startedAtMs: operation.nowMs,
      completesAtMs
    }
  } else if (operation.type === 'complete') {
    if (!training) return failure('TRAINING_NOT_ACTIVE')
    if (operation.nowMs < training.completesAtMs) return failure('TRAINING_NOT_READY')
    const rank = nextSkills.find((candidate) => candidate.skillCode === training?.skillCode)
    if (!rank || rank.level + 1 !== training.targetLevel) return failure('INVALID_STATE')
    rank.level = training.targetLevel
    training = null
  } else {
    if (!training) return failure('TRAINING_NOT_ACTIVE')
    training = null
  }

  const revision = state.revision + 1
  const nextStateParsed = mmoommPilotSkillsStateSchema.safeParse({
    ...state,
    revision,
    updatedAtMs: operation.nowMs,
    skills: nextSkills,
    training,
    operations: [...state.operations, { operationId: operation.operationId, requestFingerprint: fingerprint, revision }]
  })
  if (!nextStateParsed.success || validateStateForCatalog(nextStateParsed.data, catalog)) {
    return failure('INVALID_STATE')
  }
  const nextState = cloneFrozenState(nextStateParsed.data)
  return makeTransitionSuccess(nextState, state.revision, true, false)
}

export const calculateMmoommPilotSkillEffects = (
  input: Readonly<{
    state: unknown
    catalog: unknown
  }>
): MmoommPilotSkillPolicyResult<MmoommPilotSkillEffects> => {
  if (!isRecord(input)) return failure('INVALID_STATE')
  const catalog = parseCatalog(input.catalog)
  if (!catalog) return failure('INVALID_CATALOG')
  const parsedState = mmoommPilotSkillsStateSchema.safeParse(input.state)
  if (!parsedState.success) return failure('INVALID_STATE')
  const state = parsedState.data
  const stateError = validateStateForCatalog(state, catalog)
  if (stateError) return failure(stateError)

  const levels = new Map(state.skills.map((skill) => [skill.skillCode, skill.level]))
  let miningYieldBonusBps = 0
  let productionSpeedBonusBps = 0
  for (const skill of catalog.skills) {
    const level = levels.get(skill.skillCode) ?? 0
    miningYieldBonusBps += level * skill.miningYieldBonusBpsPerLevel
    productionSpeedBonusBps += level * skill.productionSpeedBonusBpsPerLevel
  }
  return Object.freeze({
    ok: true,
    value: Object.freeze({
      catalogVersion: catalog.catalogVersion,
      stateRevision: state.revision,
      miningYieldBonusBps: Math.min(miningYieldBonusBps, MAX_MMOOMM_PILOT_SKILL_BONUS_BPS),
      productionSpeedBonusBps: Math.min(productionSpeedBonusBps, MAX_MMOOMM_PILOT_SKILL_BONUS_BPS)
    })
  })
}
