import * as z from 'zod'
import { createMmoommOnboardingState, mmoommOnboardingStateSchema } from './onboardingPolicy'

const MAX_SOURCE_PROFILE_STATE_BYTES = 256 * 1024
const uuidSchema = z.uuid()
const profileIdSchema = z.uuidv7()
const profileRevisionSchema = z.union([
  z.number().int().nonnegative().safe(),
  z
    .string()
    .regex(/^(?:0|[1-9]\d*)$/u)
    .transform(Number)
    .pipe(z.number().int().nonnegative().safe())
])
const settingsSchema = z.strictObject({
  locale: z.enum(['en', 'ru']),
  theme: z.enum(['system', 'light', 'dark']),
  cameraSensitivity: z.number().int().min(25).max(200)
})

export const mmoommPilotPreferencesTransferRecordSchema = z.strictObject({
  profileId: profileIdSchema,
  ownerUserId: uuidSchema,
  settingsConfigured: z.boolean(),
  locale: settingsSchema.shape.locale,
  theme: settingsSchema.shape.theme,
  cameraSensitivity: settingsSchema.shape.cameraSensitivity
})

export type MmoommPilotPreferencesTransferRecord = z.infer<typeof mmoommPilotPreferencesTransferRecordSchema>

export type MmoommPilotPreferencesTransferResult<T> =
  | Readonly<{ ok: true; value: T; changed?: boolean }>
  | Readonly<{
      ok: false
      code: 'INVALID_SOURCE_PROFILE' | 'SOURCE_PROFILE_OWNER_MISMATCH' | 'INVALID_TRANSFER_RECORD' | 'INVALID_TARGET_PROFILE'
    }>

/** Projects only non-sensitive pilot preferences from an authenticated user's persisted profile. */
export const projectMmoommPilotPreferencesTransferRecord = (
  input: unknown
): MmoommPilotPreferencesTransferResult<MmoommPilotPreferencesTransferRecord> => {
  const parsedInput = z
    .strictObject({
      profileId: profileIdSchema,
      ownerUserId: uuidSchema,
      authenticatedUserId: uuidSchema,
      profileRevision: profileRevisionSchema,
      stateJson: z.string().max(MAX_SOURCE_PROFILE_STATE_BYTES)
    })
    .safeParse(input)
  if (!parsedInput.success) return { ok: false, code: 'INVALID_SOURCE_PROFILE' }

  const ownerUserId = parsedInput.data.ownerUserId.toLowerCase()
  if (ownerUserId !== parsedInput.data.authenticatedUserId.toLowerCase()) {
    return { ok: false, code: 'SOURCE_PROFILE_OWNER_MISMATCH' }
  }
  if (new TextEncoder().encode(parsedInput.data.stateJson).byteLength > MAX_SOURCE_PROFILE_STATE_BYTES) {
    return { ok: false, code: 'INVALID_SOURCE_PROFILE' }
  }

  let decodedState: unknown
  try {
    decodedState = JSON.parse(parsedInput.data.stateJson) as unknown
  } catch {
    return { ok: false, code: 'INVALID_SOURCE_PROFILE' }
  }
  const state = mmoommOnboardingStateSchema.safeParse(decodedState)
  if (!state.success || state.data.ownerUserId.toLowerCase() !== ownerUserId || state.data.revision !== parsedInput.data.profileRevision) {
    return { ok: false, code: 'INVALID_SOURCE_PROFILE' }
  }

  return {
    ok: true,
    value: {
      profileId: parsedInput.data.profileId.toLowerCase(),
      ownerUserId,
      settingsConfigured: state.data.settingsConfigured,
      ...state.data.settings
    }
  }
}

/** Merges imported preferences while preserving target onboarding progress and operation receipts. */
export const mergeMmoommPilotPreferencesTransferRecord = (
  input: unknown
): MmoommPilotPreferencesTransferResult<ReturnType<typeof mmoommOnboardingStateSchema.parse>> => {
  const parsedInput = z
    .strictObject({
      record: mmoommPilotPreferencesTransferRecordSchema,
      targetOwnerUserId: uuidSchema,
      targetState: z.unknown().nullable()
    })
    .safeParse(input)
  if (!parsedInput.success) return { ok: false, code: 'INVALID_TRANSFER_RECORD' }

  const targetOwnerUserId = parsedInput.data.targetOwnerUserId.toLowerCase()
  let targetState: ReturnType<typeof mmoommOnboardingStateSchema.parse>
  if (parsedInput.data.targetState === null) {
    targetState = createMmoommOnboardingState({ ownerUserId: targetOwnerUserId })
  } else {
    const parsedState = mmoommOnboardingStateSchema.safeParse(parsedInput.data.targetState)
    if (!parsedState.success || parsedState.data.ownerUserId.toLowerCase() !== targetOwnerUserId) {
      return { ok: false, code: 'INVALID_TARGET_PROFILE' }
    }
    targetState = parsedState.data
  }

  const record = parsedInput.data.record
  const nextSettings = {
    locale: record.locale,
    theme: record.theme,
    cameraSensitivity: record.cameraSensitivity
  }
  const changed =
    targetState.settingsConfigured !== record.settingsConfigured ||
    targetState.settings.locale !== nextSettings.locale ||
    targetState.settings.theme !== nextSettings.theme ||
    targetState.settings.cameraSensitivity !== nextSettings.cameraSensitivity

  if (!changed) return { ok: true, value: targetState, changed: false }
  if (targetState.revision >= Number.MAX_SAFE_INTEGER) return { ok: false, code: 'INVALID_TARGET_PROFILE' }

  const nextState = mmoommOnboardingStateSchema.safeParse({
    ...targetState,
    revision: targetState.revision + 1,
    settingsConfigured: record.settingsConfigured,
    settings: nextSettings
  })
  if (!nextState.success) return { ok: false, code: 'INVALID_TARGET_PROFILE' }
  return { ok: true, value: nextState.data, changed: true }
}
