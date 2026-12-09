import { describe, expect, it } from 'vitest'
import { evaluateMmoommMiningFire, type MiningFirePolicyInput } from '../economy/miningPolicy'
import { createMmoommProductionState } from '../productionPolicy.state'
import { validateMmoommProductionChain } from '../productionPolicy.chain'
import {
  calculateMmoommPilotSkillEffects,
  createMmoommPilotSkillsState,
  transitionMmoommPilotSkills,
  type MmoommPilotSkillCatalog,
  type MmoommPilotSkillsState
} from '../pilotSkillsPolicy'

const pilotId = '019f0000-0000-7000-8000-000000000001'
const startOperationId = '019f0000-0000-7000-8000-000000000002'
const completeOperationId = '019f0000-0000-7000-8000-000000000003'

const catalog: MmoommPilotSkillCatalog = {
  catalogVersion: 3,
  skills: [
    {
      skillCode: 'ore-processing',
      name: { en: 'Ore processing', ru: 'Переработка руды' },
      description: { en: 'Extract more ore per mining cycle.', ru: 'Увеличивает выход руды за цикл добычи.' },
      trainingMsByLevel: [100, 200, 300, 400, 500],
      prerequisites: [],
      miningYieldBonusBpsPerLevel: 500,
      productionSpeedBonusBpsPerLevel: 500
    },
    {
      skillCode: 'advanced-refining',
      name: { en: 'Advanced refining', ru: 'Продвинутая переработка' },
      description: { en: 'Unlock advanced refining methods.', ru: 'Открывает продвинутые методы переработки.' },
      trainingMsByLevel: [100, 200, 300, 400, 500],
      prerequisites: [{ skillCode: 'ore-processing', level: 1 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 250
    }
  ]
}

const createState = (initialLevels: Readonly<Record<string, number>> = {}): MmoommPilotSkillsState => {
  const result = createMmoommPilotSkillsState({ pilotId, catalog, nowMs: 1_000, initialLevels })
  if (!result.ok) throw new Error('Expected a valid pilot skill state')
  return result.value
}

const miningInput = (pilotSkillEffects?: { miningYieldBonusBps: number }): MiningFirePolicyInput => ({
  asteroid: {
    code: 'AST-01',
    name: 'Asteroid 1',
    resourceCode: 'ORE',
    position: { x: 0, y: 0, z: 0 },
    scale: 2,
    totalQuantityKg: 100,
    remainingQuantityKg: 100,
    status: 'Active',
    visualVariant: 1
  },
  shipPosition: { x: 0, y: 0, z: 0 },
  config: {
    miningRadiusMeters: 10,
    miningCooldownMs: 1_000,
    chunksPerHitMin: 1,
    chunksPerHitMax: 3,
    chunkMassMinKg: 0.8,
    chunkMassMaxKg: 3.2,
    chunkMassSkew: 1.6,
    chunkVisualLifetimeMs: 5_000,
    statePollMs: 2_000
  },
  lastMinedAtMs: null,
  nowMs: 10_000,
  cargoUsedKg: 0,
  cargoCapacityKg: 100,
  random: () => 0.5,
  ...(pilotSkillEffects ? { pilotSkillEffects } : {})
})

describe('MMOOMM pilot skills policy', () => {
  it('validates catalog dependency graphs and blocks training until prerequisites are met', () => {
    const state = createState()
    const blocked = transitionMmoommPilotSkills({
      state,
      catalog,
      operation: {
        type: 'start',
        operationId: startOperationId,
        expectedRevision: state.revision,
        nowMs: 1_000,
        skillCode: 'advanced-refining'
      }
    })

    expect(blocked).toEqual({ ok: false, code: 'PREREQUISITE_NOT_MET' })
    expect(
      createMmoommPilotSkillsState({
        pilotId,
        catalog: {
          ...catalog,
          skills: catalog.skills.map((skill) =>
            skill.skillCode === 'ore-processing' ? { ...skill, prerequisites: [{ skillCode: 'ore-processing', level: 1 }] } : skill
          )
        },
        nowMs: 1_000
      })
    ).toEqual({ ok: false, code: 'INVALID_CATALOG' })
  })

  it('starts timed training, rejects early completion, and applies level effects after completion', () => {
    const state = createState({ 'ore-processing': 1 })
    const started = transitionMmoommPilotSkills({
      state,
      catalog,
      operation: {
        type: 'start',
        operationId: startOperationId,
        expectedRevision: state.revision,
        nowMs: 1_000,
        skillCode: 'ore-processing'
      }
    })
    expect(started.ok).toBe(true)
    if (!started.ok) return
    expect(started.state.training).toEqual({
      skillCode: 'ore-processing',
      targetLevel: 2,
      startedAtMs: 1_000,
      completesAtMs: 1_200
    })
    expect(started.hostCommands[0]).toMatchObject({
      type: 'compare_and_set_pilot_skills_state',
      expectedRevision: 0
    })

    expect(
      transitionMmoommPilotSkills({
        state: started.state,
        catalog,
        operation: {
          type: 'complete',
          operationId: completeOperationId,
          expectedRevision: started.state.revision,
          nowMs: 1_199
        }
      })
    ).toEqual({ ok: false, code: 'TRAINING_NOT_READY' })

    const completed = transitionMmoommPilotSkills({
      state: started.state,
      catalog,
      operation: {
        type: 'complete',
        operationId: completeOperationId,
        expectedRevision: started.state.revision,
        nowMs: 1_200
      }
    })
    expect(completed.ok).toBe(true)
    if (!completed.ok) return
    expect(completed.state.skills.find((skill) => skill.skillCode === 'ore-processing')?.level).toBe(2)
    expect(completed.state.training).toBeNull()
    expect(calculateMmoommPilotSkillEffects({ state: completed.state, catalog })).toMatchObject({
      ok: true,
      value: { miningYieldBonusBps: 1_000, productionSpeedBonusBps: 1_000 }
    })
  })

  it('replays an accepted operation without a second host write and rejects conflicting reuse', () => {
    const state = createState()
    const started = transitionMmoommPilotSkills({
      state,
      catalog,
      operation: {
        type: 'start',
        operationId: startOperationId,
        expectedRevision: state.revision,
        nowMs: 1_000,
        skillCode: 'ore-processing'
      }
    })
    expect(started.ok).toBe(true)
    if (!started.ok) return

    expect(
      transitionMmoommPilotSkills({
        state: started.state,
        catalog,
        operation: {
          type: 'start',
          operationId: startOperationId,
          expectedRevision: state.revision,
          nowMs: 1_500,
          skillCode: 'ore-processing'
        }
      })
    ).toMatchObject({ ok: true, changed: false, replayed: true, hostCommands: [] })

    expect(
      transitionMmoommPilotSkills({
        state: started.state,
        catalog,
        operation: {
          type: 'cancel',
          operationId: startOperationId,
          expectedRevision: state.revision,
          nowMs: 1_000
        }
      })
    ).toEqual({ ok: false, code: 'OPERATION_ID_CONFLICT' })
  })

  it('changes the authoritative mining yield and production duration using trained skills', () => {
    const state = createState({ 'ore-processing': 1 })
    const effects = calculateMmoommPilotSkillEffects({ state, catalog })
    expect(effects.ok).toBe(true)
    if (!effects.ok) return

    const baselineMining = evaluateMmoommMiningFire(miningInput())
    const trainedMining = evaluateMmoommMiningFire(miningInput(effects.value))
    expect(baselineMining.ok).toBe(true)
    expect(trainedMining.ok).toBe(true)
    if (!baselineMining.ok || !trainedMining.ok) return
    expect(trainedMining.value.quantity).toBeGreaterThan(baselineMining.value.quantity)

    const productionState = createMmoommProductionState({
      ownerUserId: 'pilot-owner',
      facilityId: 'orbital-factory',
      worldId: 'sol',
      recipes: [
        {
          recipeId: 'refine-ore',
          ownerUserId: 'pilot-owner',
          facilityId: 'orbital-factory',
          worldId: 'sol',
          durationMsPerBatch: 10_000,
          inputs: [{ itemId: 'ore', unitId: 'kg', quantity: 1 }],
          outputs: [{ itemId: 'ingot', unitId: 'kg', quantity: 1 }]
        }
      ],
      inventory: [{ itemId: 'ore', unitId: 'kg', quantity: 10 }]
    })
    const plan = { steps: [{ stepId: 'refine', recipeId: 'refine-ore', batches: 1, dependsOnStepIds: [] }] }
    const baselineProduction = validateMmoommProductionChain(productionState, plan)
    const trainedProduction = validateMmoommProductionChain(productionState, plan, effects.value)
    expect(baselineProduction.ok).toBe(true)
    expect(trainedProduction.ok).toBe(true)
    if (!baselineProduction.ok || !trainedProduction.ok) return
    expect(trainedProduction.chain.durationMs).toBeLessThan(baselineProduction.chain.durationMs)
  })
})
