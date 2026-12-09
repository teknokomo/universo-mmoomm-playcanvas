import { describe, expect, it } from 'vitest'
import {
  createMmoommOnboardingState,
  transitionMmoommOnboarding,
  type MmoommOnboardingCatalog,
  type MmoommOnboardingOperation,
  type MmoommOnboardingState
} from '../onboardingPolicy'

const ownerId = '550e8400-e29b-41d4-a716-446655440003'
const catalog: MmoommOnboardingCatalog = {
  avatarCodes: ['ROBOT_ENGINEER', 'ROBOT_PILOT'],
  shipModelCodes: ['STARTER_SCOUT', 'STARTER_CARGO'],
  worldCodes: ['SOL', 'FRONTIER'],
  trainingStepIds: ['move', 'scan', 'gate']
}

const operationId = (suffix: number): string => `019b0000-0000-7000-8000-${String(suffix).padStart(12, '0')}`
type OperationBody<T = MmoommOnboardingOperation> = T extends MmoommOnboardingOperation
  ? Omit<T, 'operationId' | 'expectedRevision'>
  : never
const makeOperation = <T extends OperationBody>(suffix: number, expectedRevision: number, value: T): MmoommOnboardingOperation =>
  ({
    operationId: operationId(suffix),
    expectedRevision,
    ...value
  } as MmoommOnboardingOperation)

const transition = (state: MmoommOnboardingState, operation: MmoommOnboardingOperation, overrides: Record<string, unknown> = {}) =>
  transitionMmoommOnboarding({ state, actorUserId: ownerId, catalog, operation, ...overrides })

describe('MMOOMM onboarding policy', () => {
  it('creates a bounded first-run profile with localized defaults', () => {
    expect(createMmoommOnboardingState({ ownerUserId: ownerId, locale: 'ru' })).toMatchObject({
      revision: 0,
      selection: { avatarCode: null, shipModelCode: null, worldCode: null },
      training: { status: 'not_started', currentStepId: null, completedStepIds: [] },
      settingsConfigured: false,
      settings: { locale: 'ru', theme: 'system', cameraSensitivity: 100 },
      operations: []
    })
  })

  it('accepts only catalog-backed avatar, ship, and starting-world selection', () => {
    const state = createMmoommOnboardingState({ ownerUserId: ownerId })
    const selected = transition(
      state,
      makeOperation(1, 0, {
        type: 'select-start',
        avatarCode: 'ROBOT_PILOT',
        shipModelCode: 'STARTER_SCOUT',
        worldCode: 'FRONTIER'
      })
    )
    expect(selected).toMatchObject({
      ok: true,
      changed: true,
      state: { revision: 1, selection: { avatarCode: 'ROBOT_PILOT', shipModelCode: 'STARTER_SCOUT', worldCode: 'FRONTIER' } }
    })
    if (selected.ok) expect(selected.hostCommands[0]).toMatchObject({ type: 'compare_and_set_onboarding_state', expectedRevision: 0 })
    expect(
      transition(
        state,
        makeOperation(2, 0, {
          type: 'select-start',
          avatarCode: 'UNLISTED',
          shipModelCode: 'STARTER_SCOUT',
          worldCode: 'FRONTIER'
        })
      )
    ).toMatchObject({ ok: false, reason: 'conflict' })
  })

  it('resumes, advances, skips, and replays training from the catalog order', () => {
    const initial = createMmoommOnboardingState({ ownerUserId: ownerId })
    const resumed = transition(initial, makeOperation(1, 0, { type: 'training-resume' }))
    expect(resumed).toMatchObject({ ok: true, state: { training: { status: 'in_progress', currentStepId: 'move' } } })
    if (!resumed.ok) return
    const completedMove = transition(resumed.state, makeOperation(2, 1, { type: 'training-complete-step', stepId: 'move' }))
    expect(completedMove).toMatchObject({
      ok: true,
      state: { training: { status: 'in_progress', currentStepId: 'scan', completedStepIds: ['move'] } }
    })
    if (!completedMove.ok) return
    const skipped = transition(completedMove.state, makeOperation(3, 2, { type: 'training-skip' }))
    expect(skipped).toMatchObject({ ok: true, state: { training: { status: 'skipped', currentStepId: 'scan' } } })
    if (!skipped.ok) return
    const replayed = transition(skipped.state, makeOperation(4, 3, { type: 'training-replay' }))
    expect(replayed).toMatchObject({
      ok: true,
      state: { training: { status: 'in_progress', currentStepId: 'move', completedStepIds: [] } }
    })
  })

  it('completes training only in sequence and does not accept a forged step', () => {
    const state = createMmoommOnboardingState({ ownerUserId: ownerId })
    const resumed = transition(state, makeOperation(1, 0, { type: 'training-resume' }))
    if (!resumed.ok) throw new Error('Expected the first training step to start')
    expect(
      transition(
        resumed.state,
        makeOperation(6, 1, {
          type: 'select-start',
          avatarCode: 'ROBOT_PILOT',
          shipModelCode: 'STARTER_SCOUT',
          worldCode: 'SOL'
        })
      )
    ).toMatchObject({ ok: false, reason: 'conflict' })
    expect(transition(resumed.state, makeOperation(2, 1, { type: 'training-complete-step', stepId: 'gate' }))).toMatchObject({
      ok: false,
      reason: 'conflict'
    })
    const moved = transition(resumed.state, makeOperation(3, 1, { type: 'training-complete-step', stepId: 'move' }))
    if (!moved.ok) throw new Error('Expected the first training step to complete')
    const scanned = transition(moved.state, makeOperation(4, 2, { type: 'training-complete-step', stepId: 'scan' }))
    if (!scanned.ok) throw new Error('Expected the second training step to complete')
    expect(transition(scanned.state, makeOperation(5, 3, { type: 'training-complete-step', stepId: 'gate' }))).toMatchObject({
      ok: true,
      state: { training: { status: 'completed', currentStepId: null, completedStepIds: ['move', 'scan', 'gate'] } }
    })
  })

  it('authorizes only the owner and uses revision compare-and-set', () => {
    const state = createMmoommOnboardingState({ ownerUserId: ownerId })
    const input = makeOperation(1, 0, { type: 'training-resume' })
    expect(transitionMmoommOnboarding({ state, actorUserId: operationId(8), catalog, operation: input })).toMatchObject({
      ok: false,
      reason: 'forbidden'
    })
    expect(transition(state, makeOperation(2, 1, { type: 'training-resume' }))).toMatchObject({ ok: false, reason: 'conflict' })
  })

  it('replays the same operation without another host write and rejects conflicting reuse', () => {
    const state = createMmoommOnboardingState({ ownerUserId: ownerId })
    const input = makeOperation(1, 0, { type: 'training-resume' })
    const first = transition(state, input)
    if (!first.ok) throw new Error('Expected the onboarding transition to succeed')
    expect(transition(first.state, input)).toMatchObject({ ok: true, changed: false, hostCommands: [] })
    expect(transition(first.state, makeOperation(1, 0, { type: 'training-skip' }))).toMatchObject({ ok: false, reason: 'conflict' })
  })

  it('validates bounded settings and rejects malformed catalogs', () => {
    const state = createMmoommOnboardingState({ ownerUserId: ownerId })
    expect(
      transition(
        state,
        makeOperation(1, 0, {
          type: 'settings-update',
          settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 140 }
        })
      )
    ).toMatchObject({
      ok: true,
      state: {
        settingsConfigured: true,
        settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 140 }
      }
    })
    expect(
      transition(
        state,
        makeOperation(2, 0, {
          type: 'settings-update',
          settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 201 }
        })
      )
    ).toMatchObject({ ok: false, reason: 'conflict' })
    expect(
      transitionMmoommOnboarding({
        state,
        actorUserId: ownerId,
        catalog: { ...catalog, worldCodes: ['SOL', 'SOL'] },
        operation: makeOperation(3, 0, { type: 'training-resume' })
      })
    ).toMatchObject({ ok: false, reason: 'invalid_catalog' })
  })
})
