import { describe, expect, it } from 'vitest'
import { createMmoommOnboardingState, transitionMmoommOnboarding } from '../onboardingPolicy'
import { mergeMmoommPilotPreferencesTransferRecord, projectMmoommPilotPreferencesTransferRecord } from '../pilotPreferencesTransfer'

const sourceUserId = '550e8400-e29b-41d4-a716-446655440003'
const targetUserId = '550e8400-e29b-41d4-a716-446655440004'
const profileId = '019b0000-0000-7000-8000-000000000001'
const operationId = '019b0000-0000-7000-8000-000000000002'

const sourceState = createMmoommOnboardingState({ ownerUserId: sourceUserId })
const configuredSourceState = {
  ...sourceState,
  settingsConfigured: true,
  settings: { locale: 'ru' as const, theme: 'dark' as const, cameraSensitivity: 135 },
  selection: { avatarCode: 'pilot', shipModelCode: 'scout', worldCode: 'sol' },
  training: { status: 'completed' as const, currentStepId: null, completedStepIds: ['pilot-profile'] },
  operations: [
    {
      operationId,
      requestFingerprint: 'source-operation-fingerprint',
      revision: 1
    }
  ],
  revision: 1
}

const exportRecord = () =>
  projectMmoommPilotPreferencesTransferRecord({
    profileId,
    ownerUserId: sourceUserId,
    authenticatedUserId: sourceUserId,
    profileRevision: configuredSourceState.revision,
    stateJson: JSON.stringify(configuredSourceState)
  })

describe('MMOOMM pilot preferences data transfer', () => {
  it('exports only the authenticated owner preferences, excluding progress and operation receipts', () => {
    const projected = exportRecord()

    expect(projected).toEqual({
      ok: true,
      value: {
        profileId,
        ownerUserId: sourceUserId,
        settingsConfigured: true,
        locale: 'ru',
        theme: 'dark',
        cameraSensitivity: 135
      }
    })
  })

  it('rejects another user profile and malformed or oversized product state', () => {
    expect(
      projectMmoommPilotPreferencesTransferRecord({
        profileId,
        ownerUserId: sourceUserId,
        authenticatedUserId: targetUserId,
        profileRevision: configuredSourceState.revision,
        stateJson: JSON.stringify(configuredSourceState)
      })
    ).toEqual({ ok: false, code: 'SOURCE_PROFILE_OWNER_MISMATCH' })
    expect(
      projectMmoommPilotPreferencesTransferRecord({
        profileId,
        ownerUserId: sourceUserId,
        authenticatedUserId: sourceUserId,
        profileRevision: configuredSourceState.revision,
        stateJson: '{'
      })
    ).toEqual({ ok: false, code: 'INVALID_SOURCE_PROFILE' })
    expect(
      projectMmoommPilotPreferencesTransferRecord({
        profileId,
        ownerUserId: sourceUserId,
        authenticatedUserId: sourceUserId,
        profileRevision: configuredSourceState.revision,
        stateJson: 'x'.repeat(256 * 1024 + 1)
      })
    ).toEqual({ ok: false, code: 'INVALID_SOURCE_PROFILE' })
    expect(
      projectMmoommPilotPreferencesTransferRecord({
        profileId,
        ownerUserId: sourceUserId,
        authenticatedUserId: sourceUserId,
        profileRevision: configuredSourceState.revision,
        stateJson: '😀'.repeat(65_537)
      })
    ).toEqual({ ok: false, code: 'INVALID_SOURCE_PROFILE' })
    expect(
      projectMmoommPilotPreferencesTransferRecord({
        profileId,
        ownerUserId: sourceUserId,
        authenticatedUserId: sourceUserId,
        profileRevision: 0,
        stateJson: JSON.stringify(configuredSourceState)
      })
    ).toEqual({ ok: false, code: 'INVALID_SOURCE_PROFILE' })
  })

  it('creates a target profile for the importing principal and never copies source identity', () => {
    const projected = exportRecord()
    if (!projected.ok) throw new Error('Expected the source profile to be projectable')

    const merged = mergeMmoommPilotPreferencesTransferRecord({
      record: projected.value,
      targetOwnerUserId: targetUserId,
      targetState: null
    })

    expect(merged).toMatchObject({
      ok: true,
      changed: true,
      value: {
        ownerUserId: targetUserId,
        revision: 1,
        settingsConfigured: true,
        settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 135 },
        selection: { avatarCode: null, shipModelCode: null, worldCode: null },
        training: { status: 'not_started', currentStepId: null, completedStepIds: [] },
        operations: []
      }
    })
  })

  it('merges settings without overwriting target progress or replay receipts and is idempotent', () => {
    const projected = exportRecord()
    if (!projected.ok) throw new Error('Expected the source profile to be projectable')
    const initialTargetState = createMmoommOnboardingState({ ownerUserId: targetUserId })
    const targetProgress = transitionMmoommOnboarding({
      state: initialTargetState,
      actorUserId: targetUserId,
      catalog: {
        avatarCodes: ['pilot'],
        shipModelCodes: ['scout'],
        worldCodes: ['sol'],
        trainingStepIds: ['pilot-profile']
      },
      operation: { operationId, expectedRevision: 0, type: 'training-resume' }
    })
    if (!targetProgress.ok) throw new Error('Expected target onboarding progress')

    const merged = mergeMmoommPilotPreferencesTransferRecord({
      record: projected.value,
      targetOwnerUserId: targetUserId,
      targetState: targetProgress.state
    })
    if (!merged.ok) throw new Error('Expected imported settings to merge')

    expect(merged.value).toMatchObject({
      ownerUserId: targetUserId,
      revision: 2,
      settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 135 },
      training: targetProgress.state.training,
      selection: targetProgress.state.selection,
      operations: targetProgress.state.operations
    })
    expect(
      mergeMmoommPilotPreferencesTransferRecord({
        record: projected.value,
        targetOwnerUserId: targetUserId,
        targetState: merged.value
      })
    ).toEqual({ ok: true, value: merged.value, changed: false })
  })

  it('rejects a target profile owned by a different principal', () => {
    const projected = exportRecord()
    if (!projected.ok) throw new Error('Expected the source profile to be projectable')

    expect(
      mergeMmoommPilotPreferencesTransferRecord({
        record: projected.value,
        targetOwnerUserId: targetUserId,
        targetState: createMmoommOnboardingState({ ownerUserId: sourceUserId })
      })
    ).toEqual({ ok: false, code: 'INVALID_TARGET_PROFILE' })
  })
})
