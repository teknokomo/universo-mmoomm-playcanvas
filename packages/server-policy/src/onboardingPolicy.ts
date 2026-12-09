import * as z from 'zod'

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER
const identifierSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/u)
const uuidV7Schema = z.uuidv7()
const userIdSchema = z.uuid()
const timestampSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER)
const localeSchema = z.enum(['en', 'ru'])
const themeSchema = z.enum(['system', 'light', 'dark'])

export const MMOOMM_ONBOARDING_MAX_STEPS = 64
export const MMOOMM_ONBOARDING_MAX_OPERATIONS = 256

export const mmoommOnboardingSettingsSchema = z.strictObject({
  locale: localeSchema,
  theme: themeSchema,
  cameraSensitivity: z.number().int().min(25).max(200)
})

const onboardingReceiptSchema = z.strictObject({
  operationId: uuidV7Schema,
  requestFingerprint: z.string().min(1).max(2_048),
  revision: timestampSchema.min(1)
})

export const mmoommOnboardingStateSchema = z
  .strictObject({
    ownerUserId: userIdSchema,
    revision: timestampSchema,
    selection: z.strictObject({
      avatarCode: identifierSchema.nullable(),
      shipModelCode: identifierSchema.nullable(),
      worldCode: identifierSchema.nullable()
    }),
    training: z.strictObject({
      status: z.enum(['not_started', 'in_progress', 'skipped', 'completed']),
      currentStepId: identifierSchema.nullable(),
      completedStepIds: z.array(identifierSchema).max(MMOOMM_ONBOARDING_MAX_STEPS)
    }),
    settingsConfigured: z.boolean(),
    settings: mmoommOnboardingSettingsSchema,
    operations: z.array(onboardingReceiptSchema).max(MMOOMM_ONBOARDING_MAX_OPERATIONS)
  })
  .superRefine((state, context) => {
    if (new Set(state.training.completedStepIds).size !== state.training.completedStepIds.length) {
      context.addIssue({ code: 'custom', path: ['training', 'completedStepIds'], message: 'Training steps must be unique.' })
    }
    if (new Set(state.operations.map(({ operationId }) => operationId)).size !== state.operations.length) {
      context.addIssue({ code: 'custom', path: ['operations'], message: 'Operation receipts must be unique.' })
    }
    let previousRevision = 0
    for (const operation of state.operations) {
      if (operation.revision <= previousRevision || operation.revision > state.revision) {
        context.addIssue({ code: 'custom', path: ['operations'], message: 'Operation revisions must be ordered.' })
      }
      previousRevision = operation.revision
    }
  })

export type MmoommOnboardingSettings = z.infer<typeof mmoommOnboardingSettingsSchema>
export type MmoommOnboardingState = z.infer<typeof mmoommOnboardingStateSchema>

const operationSchema = z.discriminatedUnion('type', [
  z.strictObject({
    operationId: uuidV7Schema,
    expectedRevision: timestampSchema,
    type: z.literal('select-start'),
    avatarCode: identifierSchema,
    shipModelCode: identifierSchema,
    worldCode: identifierSchema
  }),
  z.strictObject({ operationId: uuidV7Schema, expectedRevision: timestampSchema, type: z.literal('training-resume') }),
  z.strictObject({ operationId: uuidV7Schema, expectedRevision: timestampSchema, type: z.literal('training-skip') }),
  z.strictObject({ operationId: uuidV7Schema, expectedRevision: timestampSchema, type: z.literal('training-replay') }),
  z.strictObject({
    operationId: uuidV7Schema,
    expectedRevision: timestampSchema,
    type: z.literal('training-complete-step'),
    stepId: identifierSchema
  }),
  z.strictObject({
    operationId: uuidV7Schema,
    expectedRevision: timestampSchema,
    type: z.literal('settings-update'),
    settings: mmoommOnboardingSettingsSchema
  })
])

export type MmoommOnboardingOperation = z.infer<typeof operationSchema>

export const mmoommOnboardingCatalogSchema = z
  .strictObject({
    avatarCodes: z.array(identifierSchema).min(1).max(64),
    shipModelCodes: z.array(identifierSchema).min(1).max(64),
    worldCodes: z.array(identifierSchema).min(1).max(64),
    trainingStepIds: z.array(identifierSchema).max(MMOOMM_ONBOARDING_MAX_STEPS)
  })
  .superRefine((catalog, context) => {
    for (const key of ['avatarCodes', 'shipModelCodes', 'worldCodes', 'trainingStepIds'] as const) {
      if (new Set(catalog[key]).size !== catalog[key].length) {
        context.addIssue({ code: 'custom', path: [key], message: 'Catalog identifiers must be unique.' })
      }
    }
  })

export type MmoommOnboardingCatalog = z.infer<typeof mmoommOnboardingCatalogSchema>

export type MmoommOnboardingTransition =
  | Readonly<{
      ok: true
      changed: boolean
      state: MmoommOnboardingState
      hostCommands: readonly Readonly<{
        type: 'compare_and_set_onboarding_state'
        expectedRevision: number
        nextState: MmoommOnboardingState
      }>[]
    }>
  | Readonly<{ ok: false; reason: 'forbidden' | 'conflict' | 'invalid_catalog' | 'invalid_state' | 'ledger_full' }>

export const createMmoommOnboardingState = (input: {
  ownerUserId: string
  locale?: 'en' | 'ru'
  theme?: 'system' | 'light' | 'dark'
  cameraSensitivity?: number
}): MmoommOnboardingState =>
  mmoommOnboardingStateSchema.parse({
    ownerUserId: input.ownerUserId,
    revision: 0,
    selection: { avatarCode: null, shipModelCode: null, worldCode: null },
    training: { status: 'not_started', currentStepId: null, completedStepIds: [] },
    settingsConfigured: false,
    settings: {
      locale: input.locale ?? 'en',
      theme: input.theme ?? 'system',
      cameraSensitivity: input.cameraSensitivity ?? 100
    },
    operations: []
  })

const isCatalogChoice = (choices: readonly string[], selected: string): boolean => choices.includes(selected)

/** Pure player-owned onboarding transition. Host catalogs and actor identity must be resolved by Platformo. */
export const transitionMmoommOnboarding = (input: {
  state: unknown
  actorUserId: string
  catalog: unknown
  operation: unknown
}): MmoommOnboardingTransition => {
  const state = mmoommOnboardingStateSchema.safeParse(input.state)
  const catalog = mmoommOnboardingCatalogSchema.safeParse(input.catalog)
  const operation = operationSchema.safeParse(input.operation)
  if (!state.success) return { ok: false, reason: 'invalid_state' }
  if (!catalog.success) return { ok: false, reason: 'invalid_catalog' }
  if (!operation.success) return { ok: false, reason: 'conflict' }
  if (input.actorUserId !== state.data.ownerUserId) return { ok: false, reason: 'forbidden' }

  const { expectedRevision, ...operationFingerprintFields } = operation.data
  const requestFingerprint = JSON.stringify({
    actorUserId: input.actorUserId,
    expectedRevision,
    ...operationFingerprintFields
  })
  const previous = state.data.operations.find(({ operationId }) => operationId === operation.data.operationId)
  if (previous) {
    if (previous.requestFingerprint !== requestFingerprint) return { ok: false, reason: 'conflict' }
    return { ok: true, changed: false, state: state.data, hostCommands: [] }
  }
  if (operation.data.expectedRevision !== state.data.revision) return { ok: false, reason: 'conflict' }
  if (state.data.operations.length >= MMOOMM_ONBOARDING_MAX_OPERATIONS) return { ok: false, reason: 'ledger_full' }

  const next = structuredClone(state.data)
  const value = operation.data
  if (value.type === 'select-start') {
    if (state.data.training.status !== 'not_started') return { ok: false, reason: 'conflict' }
    if (
      !isCatalogChoice(catalog.data.avatarCodes, value.avatarCode) ||
      !isCatalogChoice(catalog.data.shipModelCodes, value.shipModelCode) ||
      !isCatalogChoice(catalog.data.worldCodes, value.worldCode)
    )
      return { ok: false, reason: 'conflict' }
    next.selection = { avatarCode: value.avatarCode, shipModelCode: value.shipModelCode, worldCode: value.worldCode }
  } else if (value.type === 'training-resume') {
    const current = next.training.currentStepId
    const step =
      current && catalog.data.trainingStepIds.includes(current)
        ? current
        : catalog.data.trainingStepIds.find((stepId) => !next.training.completedStepIds.includes(stepId)) ?? null
    next.training = {
      ...next.training,
      status: step ? 'in_progress' : 'completed',
      currentStepId: step
    }
  } else if (value.type === 'training-skip') {
    next.training = { ...next.training, status: 'skipped' }
  } else if (value.type === 'training-replay') {
    const firstStep = catalog.data.trainingStepIds[0] ?? null
    next.training = { status: firstStep ? 'in_progress' : 'completed', currentStepId: firstStep, completedStepIds: [] }
  } else if (value.type === 'training-complete-step') {
    if (
      next.training.status !== 'in_progress' ||
      next.training.currentStepId !== value.stepId ||
      !catalog.data.trainingStepIds.includes(value.stepId)
    ) {
      return { ok: false, reason: 'conflict' }
    }
    const completedStepIds = [...next.training.completedStepIds, value.stepId]
    const currentStepId = catalog.data.trainingStepIds.find((stepId) => !completedStepIds.includes(stepId)) ?? null
    next.training = {
      status: currentStepId ? 'in_progress' : 'completed',
      currentStepId,
      completedStepIds
    }
  } else {
    next.settingsConfigured = true
    next.settings = value.settings
  }

  next.revision += 1
  next.operations.push({ operationId: value.operationId, requestFingerprint, revision: next.revision })
  const parsed = mmoommOnboardingStateSchema.safeParse(next)
  if (!parsed.success) return { ok: false, reason: 'invalid_state' }
  return {
    ok: true,
    changed: true,
    state: parsed.data,
    hostCommands: [{ type: 'compare_and_set_onboarding_state', expectedRevision: state.data.revision, nextState: parsed.data }]
  }
}
