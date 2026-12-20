import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { hasProductionStateAggregateBounds } from '../productionPolicy.budget'
import { createPlanAnalysisBudget } from '../productionPolicy.plan'
import { validateState } from '../productionPolicy.state'
import {
  MAX_PRODUCTION_INVENTORY_ENTRIES,
  MAX_PRODUCTION_JOB_DURATION_MS,
  MAX_PRODUCTION_LINES_PER_RECIPE,
  MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH,
  MAX_PRODUCTION_RESERVATION_WINDOW_MS,
  MAX_PRODUCTION_STEPS,
  MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION,
  createMmoommProductionState,
  transitionMmoommProductionJob,
  validateMmoommProductionChain,
  type MmoommProductionJobCommand,
  type MmoommProductionPlan,
  type MmoommProductionRecipeSnapshot,
  type MmoommProductionReserveCommand,
  type MmoommProductionSnapshot,
  type MmoommProductionState
} from '../index'
import { MAX_PRODUCTION_STATE_PLAN_STEPS } from '../productionPolicy.types'

const ownerUserId = 'owner-1'
const facilityId = 'facility-1'
const worldId = 'world-1'
const uuidV7For = (label: string): string => `019f47f2-5c42-7c9a-8f11-${createHash('sha256').update(label).digest('hex').slice(0, 12)}`

const recipes: readonly MmoommProductionRecipeSnapshot[] = [
  {
    recipeId: 'smelt-ore',
    ownerUserId,
    facilityId,
    worldId,
    durationMsPerBatch: 10,
    inputs: [{ itemId: 'ore', unitId: 'milligram', quantity: 2_000 }],
    outputs: [{ itemId: 'ingot', unitId: 'milligram', quantity: 1_000 }]
  },
  {
    recipeId: 'assemble-module',
    ownerUserId,
    facilityId,
    worldId,
    durationMsPerBatch: 20,
    inputs: [
      { itemId: 'fiber', unitId: 'milligram', quantity: 1_000 },
      { itemId: 'ingot', unitId: 'milligram', quantity: 1_000 }
    ],
    outputs: [{ itemId: 'module', unitId: 'milligram', quantity: 1_000 }]
  },
  {
    recipeId: 'build-engine',
    ownerUserId,
    facilityId,
    worldId,
    durationMsPerBatch: 30,
    inputs: [{ itemId: 'module', unitId: 'milligram', quantity: 1_000 }],
    outputs: [{ itemId: 'engine', unitId: 'milligram', quantity: 1_000 }]
  }
]

const chainPlan: MmoommProductionPlan = {
  steps: [
    { stepId: 'step-c', recipeId: 'build-engine', batches: 2, dependsOnStepIds: ['step-b'] },
    { stepId: 'step-a', recipeId: 'smelt-ore', batches: 2, dependsOnStepIds: [] },
    { stepId: 'step-b', recipeId: 'assemble-module', batches: 2, dependsOnStepIds: ['step-a'] }
  ]
}

const stock = [
  { itemId: 'fiber', unitId: 'milligram', quantity: 2_000 },
  { itemId: 'ore', unitId: 'milligram', quantity: 4_000 }
]

const makeState = (overrides: Partial<MmoommProductionSnapshot> = {}): MmoommProductionState =>
  createMmoommProductionState({
    ownerUserId,
    facilityId,
    worldId,
    recipes,
    inventory: stock,
    ...overrides
  })

const reserveCommand = (
  state: MmoommProductionState,
  overrides: Partial<
    Pick<
      MmoommProductionReserveCommand,
      'operationId' | 'actorUserId' | 'facilityId' | 'worldId' | 'expectedRevision' | 'nowMs' | 'jobId' | 'plan'
    >
  > = {}
): MmoommProductionReserveCommand => ({
  type: 'reserve',
  actorUserId: ownerUserId,
  facilityId,
  worldId,
  expectedRevision: state.revision,
  nowMs: 100,
  plan: chainPlan,
  ...overrides,
  operationId: uuidV7For(overrides.operationId ?? 'operation-reserve'),
  jobId: uuidV7For(overrides.jobId ?? 'job-1')
})

const jobCommand = (
  state: MmoommProductionState,
  type: MmoommProductionJobCommand['type'],
  operationId: string,
  nowMs: number,
  overrides: Partial<Pick<MmoommProductionJobCommand, 'actorUserId' | 'facilityId' | 'worldId' | 'expectedRevision' | 'jobId'>> = {}
): MmoommProductionJobCommand =>
  ({
    type,
    actorUserId: ownerUserId,
    facilityId,
    worldId,
    expectedRevision: state.revision,
    nowMs,
    ...overrides,
    operationId: uuidV7For(operationId),
    jobId: uuidV7For(overrides.jobId ?? 'job-1')
  } as MmoommProductionJobCommand)

const successful = (result: ReturnType<typeof transitionMmoommProductionJob>) => {
  if (!result.ok) throw new Error('Expected a successful production transition')
  return result
}

describe('MMOOMM production policy', () => {
  it('validates a deterministic multi-step chain with exact integer quantities', () => {
    const result = validateMmoommProductionChain(makeState(), chainPlan)

    expect(result).toMatchObject({
      ok: true,
      chain: {
        orderedStepIds: ['step-a', 'step-b', 'step-c'],
        requiredInputs: [
          { itemId: 'fiber', unitId: 'milligram', quantity: 2_000 },
          { itemId: 'ore', unitId: 'milligram', quantity: 4_000 }
        ],
        outputs: [{ itemId: 'engine', unitId: 'milligram', quantity: 2_000 }],
        durationMs: 120
      }
    })
    if (!result.ok) return
    expect(Object.isFrozen(result.chain)).toBe(true)
    expect(Object.isFrozen(result.chain.plan.steps)).toBe(true)
  })

  it('preserves the production speed bonus used when reserving a job', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommProductionJob(initial, reserveCommand(initial), { productionSpeedBonusBps: 5_000 }))

    expect(reserved.job.productionSpeedBonusBps).toBe(5_000)
    expect(reserved.job.durationMs).toBeLessThan(120)
    expect(validateState(reserved.state)).toBeNull()

    const started = successful(transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'boosted-start', 101)))
    expect(started.job.status).toBe('running')
    expect(validateState(started.state)).toBeNull()
  })

  it('does not use products from an independent step without a declared dependency', () => {
    const independentRecipes: readonly MmoommProductionRecipeSnapshot[] = [
      {
        recipeId: 'produce-ingot',
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [],
        outputs: [{ itemId: 'ingot', unitId: 'unit', quantity: 10 }]
      },
      {
        recipeId: 'assemble-engine',
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [{ itemId: 'ingot', unitId: 'unit', quantity: 10 }],
        outputs: [{ itemId: 'engine', unitId: 'unit', quantity: 1 }]
      }
    ]
    const state = makeState({
      recipes: independentRecipes,
      inventory: [{ itemId: 'ingot', unitId: 'unit', quantity: 10 }]
    })

    expect(
      validateMmoommProductionChain(state, {
        steps: [
          { stepId: 'a-producer', recipeId: 'produce-ingot', batches: 1, dependsOnStepIds: [] },
          { stepId: 'z-consumer', recipeId: 'assemble-engine', batches: 1, dependsOnStepIds: [] }
        ]
      })
    ).toMatchObject({
      ok: true,
      chain: { requiredInputs: [{ itemId: 'ingot', unitId: 'unit', quantity: 10 }] }
    })
  })

  it('allocates shared outputs to consumers with fewer eligible ancestors first', () => {
    const flowRecipes: readonly MmoommProductionRecipeSnapshot[] = [
      {
        recipeId: 'produce-a',
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [],
        outputs: [{ itemId: 'ore', unitId: 'unit', quantity: 1 }]
      },
      {
        recipeId: 'produce-b',
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [],
        outputs: [{ itemId: 'ore', unitId: 'unit', quantity: 1 }]
      },
      {
        recipeId: 'flexible-consumer',
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [{ itemId: 'ore', unitId: 'unit', quantity: 1 }],
        outputs: [{ itemId: 'flexible-product', unitId: 'unit', quantity: 1 }]
      },
      {
        recipeId: 'constrained-consumer',
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [{ itemId: 'ore', unitId: 'unit', quantity: 1 }],
        outputs: [{ itemId: 'constrained-product', unitId: 'unit', quantity: 1 }]
      }
    ]
    const state = makeState({ recipes: flowRecipes, inventory: [] })

    expect(
      validateMmoommProductionChain(state, {
        steps: [
          { stepId: 'a', recipeId: 'produce-a', batches: 1, dependsOnStepIds: [] },
          { stepId: 'b', recipeId: 'produce-b', batches: 1, dependsOnStepIds: [] },
          { stepId: 'c', recipeId: 'flexible-consumer', batches: 1, dependsOnStepIds: ['a', 'b'] },
          { stepId: 'd', recipeId: 'constrained-consumer', batches: 1, dependsOnStepIds: ['a'] }
        ]
      })
    ).toMatchObject({
      ok: true,
      chain: {
        requiredInputs: [],
        outputs: [
          { itemId: 'constrained-product', unitId: 'unit', quantity: 1 },
          { itemId: 'flexible-product', unitId: 'unit', quantity: 1 }
        ]
      }
    })
  })

  it('bounds sparse item-flow work for a maximum-size recipe plan', () => {
    const wideRecipes = Array.from(
      { length: MAX_PRODUCTION_STEPS },
      (_, stepIndex): MmoommProductionRecipeSnapshot => ({
        recipeId: 'wide-recipe-' + stepIndex,
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [],
        outputs: Array.from({ length: MAX_PRODUCTION_LINES_PER_RECIPE }, (_, outputIndex) => ({
          itemId: 'item-' + stepIndex + '-' + outputIndex,
          unitId: 'unit',
          quantity: 1
        }))
      })
    )
    const widePlan: MmoommProductionPlan = {
      steps: wideRecipes.map((recipe, index) => ({
        stepId: 'step-' + index,
        recipeId: recipe.recipeId,
        batches: 1,
        dependsOnStepIds: []
      }))
    }

    expect(validateMmoommProductionChain(makeState({ recipes: wideRecipes, inventory: [] }), widePlan)).toMatchObject({
      ok: true,
      chain: { requiredInputs: [], outputs: expect.arrayContaining([{ itemId: 'item-0-0', unitId: 'unit', quantity: 1 }]) }
    })
  })

  it('rejects a recipe DAG whose canonical serialized plan exceeds the bounded size', () => {
    const freeRecipe: MmoommProductionRecipeSnapshot = {
      recipeId: 'large-plan-recipe',
      ownerUserId,
      facilityId,
      worldId,
      durationMsPerBatch: 1,
      inputs: [],
      outputs: [{ itemId: 'product', unitId: 'unit', quantity: 1 }]
    }
    const stepIds = Array.from({ length: MAX_PRODUCTION_STEPS }, (_, index) => 'step-' + index + '-' + 'x'.repeat(96))
    const largePlan: MmoommProductionPlan = {
      steps: stepIds.map((stepId, index) => ({
        stepId,
        recipeId: freeRecipe.recipeId,
        batches: 1,
        dependsOnStepIds: stepIds.slice(0, index)
      }))
    }

    expect(JSON.stringify(largePlan).length).toBeGreaterThan(MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH)
    expect(validateMmoommProductionChain(makeState({ recipes: [freeRecipe], inventory: [] }), largePlan)).toMatchObject({
      ok: false,
      code: 'PLAN_TOO_LARGE'
    })
  })

  it('bounds aggregate retained-plan work and shares flow analysis budget across jobs', () => {
    const recipe: MmoommProductionRecipeSnapshot = {
      recipeId: 'aggregate-recipe',
      ownerUserId,
      facilityId,
      worldId,
      durationMsPerBatch: 1,
      inputs: [],
      outputs: [{ itemId: 'aggregate-output', unitId: 'unit', quantity: 1 }]
    }
    const plan: MmoommProductionPlan = {
      steps: Array.from({ length: MAX_PRODUCTION_STEPS }, (_, index) => ({
        stepId: `aggregate-step-${index}`,
        recipeId: recipe.recipeId,
        batches: 1,
        dependsOnStepIds: index === 0 ? [] : [`aggregate-step-${index - 1}`]
      }))
    }
    const aggregateJob = {
      recipes: [recipe],
      plan,
      requiredInputs: [],
      outputs: [{ itemId: 'aggregate-output', unitId: 'unit', quantity: 1 }]
    }
    const oversizedState = {
      recipes: [recipe],
      inventory: [],
      jobs: Array.from({ length: MAX_PRODUCTION_STATE_PLAN_STEPS / MAX_PRODUCTION_STEPS + 1 }, () => aggregateJob),
      operations: []
    }
    expect(hasProductionStateAggregateBounds(oversizedState)).toBe(false)

    const oneStepRecipe: MmoommProductionRecipeSnapshot = {
      ...recipe,
      recipeId: 'self-consuming-recipe',
      inputs: [{ itemId: 'loop-resource', unitId: 'unit', quantity: 1 }],
      outputs: [{ itemId: 'loop-resource', unitId: 'unit', quantity: 1 }]
    }
    const initial = makeState({ recipes: [oneStepRecipe], inventory: [{ itemId: 'loop-resource', unitId: 'unit', quantity: 2 }] })
    const oneStepPlan: MmoommProductionPlan = {
      steps: [{ stepId: 'single-step', recipeId: oneStepRecipe.recipeId, batches: 1, dependsOnStepIds: [] }]
    }
    const first = successful(
      transitionMmoommProductionJob(
        initial,
        reserveCommand(initial, { jobId: 'flow-job-1', operationId: 'flow-operation-1', plan: oneStepPlan })
      )
    )
    const second = successful(
      transitionMmoommProductionJob(
        first.state,
        reserveCommand(first.state, { jobId: 'flow-job-2', operationId: 'flow-operation-2', plan: oneStepPlan })
      )
    )
    const sharedBudget = createPlanAnalysisBudget()
    sharedBudget.remainingEdgeChecks = 1

    expect(validateState(second.state)).toBeNull()
    expect(validateState(second.state, sharedBudget)).toBe('INVALID_STATE')
  })

  it('reserves, starts, and completes atomically with immutable snapshots and a revision compare-and-set', () => {
    const initial = makeState()
    const reserve = reserveCommand(initial)
    const reserved = successful(transitionMmoommProductionJob(initial, reserve))

    expect(reserved).toMatchObject({
      changed: true,
      replayed: false,
      state: { revision: 1, inventory: [], jobs: [{ status: 'reserved', durationMs: 120 }] },
      hostCommands: [{ type: 'compare_and_set_production_state', expectedRevision: 0 }]
    })
    expect(initial.inventory).toEqual(stock)
    expect(Object.isFrozen(reserved.state)).toBe(true)
    expect(Object.isFrozen(reserved.state.jobs[0]?.plan.steps)).toBe(true)

    const started = successful(transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'operation-start', 101)))
    expect(started.job).toMatchObject({ status: 'running', startedAtMs: 101 })
    expect(started.hostCommands[0]?.nextState.revision).toBe(2)
    expect(transitionMmoommProductionJob(started.state, jobCommand(started.state, 'complete', 'too-early', 220))).toMatchObject({
      ok: false,
      code: 'JOB_NOT_READY'
    })

    const completed = successful(
      transitionMmoommProductionJob(started.state, jobCommand(started.state, 'complete', 'operation-complete', 221))
    )
    expect(completed.job).toMatchObject({ status: 'completed', completedAtMs: 221 })
    expect(completed.state.inventory).toEqual([{ itemId: 'engine', unitId: 'milligram', quantity: 2_000 }])
    expect(completed.hostCommands[0]?.expectedRevision).toBe(2)
  })

  it('keeps reserved jobs valid against their captured recipe versions after catalog removal', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommProductionJob(initial, reserveCommand(initial)))
    expect(Object.isFrozen(reserved.job.recipes)).toBe(true)
    expect(reserved.job.recipes.map((recipe) => recipe.recipeId)).toEqual(['assemble-module', 'build-engine', 'smelt-ore'])

    const catalogRemoved = createMmoommProductionState({ ...reserved.state, recipes: [] })
    const started = successful(
      transitionMmoommProductionJob(catalogRemoved, jobCommand(catalogRemoved, 'start', 'start-after-catalog-removal', 101))
    )
    const completed = successful(
      transitionMmoommProductionJob(started.state, jobCommand(started.state, 'complete', 'complete-after-catalog-removal', 221))
    )

    expect(completed.state.inventory).toEqual([{ itemId: 'engine', unitId: 'milligram', quantity: 2_000 }])
  })

  it('replays a reserve operation from its captured recipe snapshot after catalog removal', () => {
    const initial = makeState()
    const command = reserveCommand(initial)
    const reserved = successful(transitionMmoommProductionJob(initial, command))
    const catalogRemoved = createMmoommProductionState({ ...reserved.state, recipes: [] })

    expect(transitionMmoommProductionJob(catalogRemoved, command)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      state: { revision: 1 },
      hostCommands: []
    })
  })

  it('requires UUID v7 for new and persisted job and operation identifiers', () => {
    const state = makeState()
    expect(transitionMmoommProductionJob(state, { ...reserveCommand(state), operationId: 'operation-invalid' })).toMatchObject({
      ok: false,
      code: 'INVALID_COMMAND',
      hostCommands: []
    })
    expect(transitionMmoommProductionJob(state, { ...reserveCommand(state), jobId: 'job-invalid' })).toMatchObject({
      ok: false,
      code: 'INVALID_COMMAND',
      hostCommands: []
    })

    const reserved = successful(transitionMmoommProductionJob(state, reserveCommand(state)))
    const invalidJobIdState = {
      ...reserved.state,
      jobs: [{ ...reserved.job, jobId: 'job-invalid' }]
    } as unknown as MmoommProductionState
    expect(transitionMmoommProductionJob(invalidJobIdState, jobCommand(invalidJobIdState, 'start', 'uuid-check', 101))).toMatchObject({
      ok: false,
      code: 'INVALID_STATE',
      hostCommands: []
    })

    const invalidOperationIdState = {
      ...reserved.state,
      operations: [{ ...reserved.state.operations[0], operationId: 'operation-invalid' }]
    } as unknown as MmoommProductionState
    expect(
      transitionMmoommProductionJob(invalidOperationIdState, jobCommand(invalidOperationIdState, 'start', 'uuid-check-2', 101))
    ).toMatchObject({ ok: false, code: 'INVALID_STATE', hostCommands: [] })
  })

  it('rejects completion that would exceed the bounded inventory entry count', () => {
    const manyRecipes = Array.from(
      { length: 65 },
      (_, index): MmoommProductionRecipeSnapshot => ({
        recipeId: 'free-recipe-' + index,
        ownerUserId,
        facilityId,
        worldId,
        durationMsPerBatch: 1,
        inputs: [],
        outputs: [{ itemId: 'product-' + index, unitId: 'unit', quantity: 1 }]
      })
    )
    const fullInventory = Array.from({ length: MAX_PRODUCTION_INVENTORY_ENTRIES }, (_, index) => ({
      itemId: 'stock-' + index,
      unitId: 'unit',
      quantity: 1
    }))
    const state = makeState({ recipes: manyRecipes, inventory: fullInventory })
    const plan: MmoommProductionPlan = {
      steps: manyRecipes.map((recipe, index) => ({
        stepId: 'step-' + index,
        recipeId: recipe.recipeId,
        batches: 1,
        dependsOnStepIds: []
      }))
    }
    const reserved = successful(transitionMmoommProductionJob(state, reserveCommand(state, { jobId: 'large-job', plan })))
    const started = successful(
      transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'large-start', 101, { jobId: 'large-job' }))
    )

    expect(
      transitionMmoommProductionJob(started.state, jobCommand(started.state, 'complete', 'large-complete', 166, { jobId: 'large-job' }))
    ).toMatchObject({ ok: false, code: 'INVENTORY_LIMIT_REACHED' })
  })

  it('checks the maximum of reserved inputs and outputs when bounding active-job inventory', () => {
    const boundaryRecipe: MmoommProductionRecipeSnapshot = {
      recipeId: 'boundary-recipe',
      ownerUserId,
      facilityId,
      worldId,
      durationMsPerBatch: 1,
      inputs: [{ itemId: 'boundary-resource', unitId: 'unit', quantity: Number.MAX_SAFE_INTEGER - 1 }],
      outputs: [{ itemId: 'boundary-resource', unitId: 'unit', quantity: 2 }]
    }
    const state = makeState({
      recipes: [boundaryRecipe],
      inventory: [{ itemId: 'boundary-resource', unitId: 'unit', quantity: Number.MAX_SAFE_INTEGER - 1 }]
    })
    const plan: MmoommProductionPlan = {
      steps: [{ stepId: 'boundary-step', recipeId: boundaryRecipe.recipeId, batches: 1, dependsOnStepIds: [] }]
    }
    const reserved = successful(transitionMmoommProductionJob(state, reserveCommand(state, { jobId: 'boundary-job', plan })))
    const started = successful(
      transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'boundary-start', 101, { jobId: 'boundary-job' }))
    )

    const completed = successful(
      transitionMmoommProductionJob(
        started.state,
        jobCommand(started.state, 'complete', 'boundary-complete', 102, { jobId: 'boundary-job' })
      )
    )
    expect(completed.state.inventory).toEqual([{ itemId: 'boundary-resource', unitId: 'unit', quantity: 2 }])
  })

  it('rejects cycles, missing recipes, missing dependencies, and duplicate steps or dependencies', () => {
    const state = makeState()
    expect(
      validateMmoommProductionChain(state, {
        steps: [{ stepId: 'step-a', recipeId: 'missing-recipe', batches: 1, dependsOnStepIds: [] }]
      })
    ).toMatchObject({ ok: false, code: 'RECIPE_NOT_FOUND' })
    expect(
      validateMmoommProductionChain(state, {
        steps: [{ stepId: 'step-a', recipeId: 'smelt-ore', batches: 1, dependsOnStepIds: ['unknown-step'] }]
      })
    ).toMatchObject({ ok: false, code: 'MISSING_DEPENDENCY' })
    expect(
      validateMmoommProductionChain(state, {
        steps: [
          { stepId: 'step-a', recipeId: 'smelt-ore', batches: 1, dependsOnStepIds: ['step-b'] },
          { stepId: 'step-b', recipeId: 'assemble-module', batches: 1, dependsOnStepIds: ['step-a'] }
        ]
      })
    ).toMatchObject({ ok: false, code: 'DEPENDENCY_CYCLE' })
    expect(
      validateMmoommProductionChain(state, {
        steps: [
          { stepId: 'same-step', recipeId: 'smelt-ore', batches: 1, dependsOnStepIds: [] },
          { stepId: 'same-step', recipeId: 'build-engine', batches: 1, dependsOnStepIds: [] }
        ]
      })
    ).toMatchObject({ ok: false, code: 'DUPLICATE_STEP_ID' })
    expect(
      validateMmoommProductionChain(state, {
        steps: [{ stepId: 'step-a', recipeId: 'smelt-ore', batches: 1, dependsOnStepIds: ['step-b', 'step-b'] }]
      })
    ).toMatchObject({ ok: false, code: 'DUPLICATE_DEPENDENCY' })
  })

  it('rejects insufficient inputs, incompatible units, and malformed host snapshots', () => {
    expect(
      validateMmoommProductionChain(makeState({ inventory: [{ itemId: 'ore', unitId: 'milligram', quantity: 3_000 }] }), chainPlan)
    ).toMatchObject({ ok: false, code: 'INSUFFICIENT_INPUT' })

    const unitMismatch = makeState({
      inventory: [
        { itemId: 'ore', unitId: 'gram', quantity: 4 },
        { itemId: 'fiber', unitId: 'milligram', quantity: 2_000 }
      ]
    })
    expect(validateMmoommProductionChain(unitMismatch, chainPlan)).toMatchObject({ ok: false, code: 'UNIT_MISMATCH' })

    const malformed = {
      ...makeState(),
      inventory: [{ itemId: 'ore', unitId: 'milligram', quantity: 1.5 }]
    } as unknown as MmoommProductionState
    expect(validateMmoommProductionChain(malformed, chainPlan)).toMatchObject({ ok: false, code: 'INVALID_STATE' })

    const validState = makeState()
    const reserved = successful(transitionMmoommProductionJob(validState, reserveCommand(validState)))
    const lateStartedJob = {
      ...reserved.job,
      status: 'running' as const,
      startedAtMs: reserved.job.reservationExpiresAtMs,
      deadlineAtMs: reserved.job.reservationExpiresAtMs + MAX_PRODUCTION_JOB_DURATION_MS
    }
    const malformedJobState = { ...reserved.state, jobs: [lateStartedJob] } as unknown as MmoommProductionState
    expect(validateMmoommProductionChain(malformedJobState, chainPlan)).toMatchObject({ ok: false, code: 'INVALID_STATE' })

    const duplicateRecipe = makeState({ recipes: [...recipes, recipes[0] as MmoommProductionRecipeSnapshot] })
    expect(validateMmoommProductionChain(duplicateRecipe, chainPlan)).toMatchObject({
      ok: false,
      code: 'DUPLICATE_RECIPE_ID'
    })
  })

  it('rejects stale revisions and owner, facility, or world scope spoofing', () => {
    const state = makeState()
    expect(transitionMmoommProductionJob(state, reserveCommand(state, { actorUserId: 'intruder' }))).toMatchObject({
      ok: false,
      code: 'OWNER_MISMATCH',
      hostCommands: []
    })
    expect(transitionMmoommProductionJob(state, reserveCommand(state, { facilityId: 'facility-other' }))).toMatchObject({
      ok: false,
      code: 'FACILITY_SCOPE_MISMATCH'
    })
    expect(transitionMmoommProductionJob(state, reserveCommand(state, { worldId: 'world-other' }))).toMatchObject({
      ok: false,
      code: 'WORLD_SCOPE_MISMATCH'
    })
    expect(transitionMmoommProductionJob(state, reserveCommand(state, { nowMs: 10.5 }))).toMatchObject({
      ok: false,
      code: 'INVALID_TIMESTAMP'
    })

    const reserved = successful(transitionMmoommProductionJob(state, reserveCommand(state)))
    expect(
      transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'stale-start', 101, { expectedRevision: 0 }))
    ).toMatchObject({ ok: false, code: 'STALE_REVISION' })
  })

  it('replays an identical operation ID and rejects conflicting reuse', () => {
    const state = makeState()
    const command = reserveCommand(state)
    const reserved = successful(transitionMmoommProductionJob(state, command))
    expect(reserved.job.assumptionsVersion).toBe(MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION)
    expect(
      validateState({
        ...reserved.state,
        jobs: [{ ...reserved.job, assumptionsVersion: MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION + 1 }]
      })
    ).toBe('INVALID_STATE')
    expect(
      validateState({
        ...reserved.state,
        jobs: [{ ...reserved.job, assumptionsVersion: MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION - 1 }]
      })
    ).toBe('INVALID_STATE')

    expect(transitionMmoommProductionJob(reserved.state, command)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      state: { revision: 1 },
      hostCommands: []
    })
    const storedFingerprint = JSON.parse(reserved.state.operations[0]!.requestFingerprint) as Record<string, unknown>
    expect(storedFingerprint.assumptionsVersion).toBe(MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION)

    const legacyJob = { ...reserved.job }
    delete legacyJob.assumptionsVersion
    const legacyFingerprint = { ...storedFingerprint }
    delete legacyFingerprint.assumptionsVersion
    const legacyState = {
      ...reserved.state,
      jobs: [legacyJob],
      operations: reserved.state.operations.map((operation) =>
        operation.operationId === command.operationId ? { ...operation, requestFingerprint: JSON.stringify(legacyFingerprint) } : operation
      )
    }
    expect(validateState(legacyState)).toBeNull()
    expect(transitionMmoommProductionJob(legacyState, command)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      hostCommands: []
    })

    const staleAssumptionsState = {
      ...reserved.state,
      operations: reserved.state.operations.map((operation) =>
        operation.operationId === command.operationId
          ? {
              ...operation,
              requestFingerprint: JSON.stringify({
                ...storedFingerprint,
                assumptionsVersion: MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION - 1
              })
            }
          : operation
      )
    }
    expect(transitionMmoommProductionJob(staleAssumptionsState, command)).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT' })
    expect(
      transitionMmoommProductionJob(
        reserved.state,
        reserveCommand(state, {
          plan: {
            steps: chainPlan.steps.map((step) => ({ ...step, batches: step.batches - 1 }))
          }
        })
      )
    ).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT' })
  })

  it('makes completion replay-safe and rejects a second completion under a new operation ID', () => {
    const reserved = successful(transitionMmoommProductionJob(makeState(), reserveCommand(makeState())))
    const started = successful(transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'operation-start', 101)))
    const completionCommand = jobCommand(started.state, 'complete', 'operation-complete', 221)
    const completed = successful(transitionMmoommProductionJob(started.state, completionCommand))

    expect(transitionMmoommProductionJob(completed.state, completionCommand)).toMatchObject({
      ok: true,
      replayed: true,
      changed: false
    })
    expect(
      transitionMmoommProductionJob(completed.state, jobCommand(completed.state, 'complete', 'operation-complete-again', 222))
    ).toMatchObject({ ok: false, code: 'INVALID_TRANSITION' })
  })

  it('cancels reservations and recovers expired or interrupted jobs without duplicating inputs', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommProductionJob(initial, reserveCommand(initial)))
    const cancelled = successful(
      transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'cancel', 'operation-cancel', 101))
    )
    expect(cancelled.job.status).toBe('cancelled')
    expect(cancelled.state.inventory).toEqual(stock)

    const expiredState = makeState()
    const expiredReservation = successful(
      transitionMmoommProductionJob(expiredState, reserveCommand(expiredState, { operationId: 'operation-expire' }))
    )
    const recoveredReservation = successful(
      transitionMmoommProductionJob(
        expiredReservation.state,
        jobCommand(expiredReservation.state, 'recover', 'operation-recover-reservation', 100 + MAX_PRODUCTION_RESERVATION_WINDOW_MS)
      )
    )
    expect(recoveredReservation.job).toMatchObject({ status: 'cancelled' })
    expect(recoveredReservation.state.inventory).toEqual(stock)

    const interruptedState = makeState()
    const interruptedReservation = successful(
      transitionMmoommProductionJob(interruptedState, reserveCommand(interruptedState, { operationId: 'operation-reserve-2' }))
    )
    const running = successful(
      transitionMmoommProductionJob(
        interruptedReservation.state,
        jobCommand(interruptedReservation.state, 'start', 'operation-start-2', 101)
      )
    )
    const recovering = successful(
      transitionMmoommProductionJob(running.state, jobCommand(running.state, 'recover', 'operation-recover-running', 300))
    )
    expect(recovering.job).toMatchObject({ status: 'recovering', recoveredAtMs: 300 })
    const resumed = successful(
      transitionMmoommProductionJob(recovering.state, jobCommand(recovering.state, 'start', 'operation-resume', 301))
    )
    expect(resumed.job.status).toBe('running')
    expect(
      transitionMmoommProductionJob(resumed.state, jobCommand(resumed.state, 'complete', 'operation-complete-before-recovery', 250))
    ).toMatchObject({ ok: false, code: 'TIMESTAMP_OUT_OF_ORDER' })
    const resumedCompletion = successful(
      transitionMmoommProductionJob(resumed.state, jobCommand(resumed.state, 'complete', 'operation-complete-resumed', 301))
    )
    expect(resumedCompletion.job.status).toBe('completed')
    const released = successful(
      transitionMmoommProductionJob(recovering.state, jobCommand(recovering.state, 'cancel', 'operation-cancel-recovered', 300))
    )
    expect(released.job.status).toBe('cancelled')
    expect(released.state.inventory).toEqual(stock)
  })

  it('rejects unbounded timing and overflowing fixed-point integer arithmetic', () => {
    const longRecipe: MmoommProductionRecipeSnapshot = {
      recipeId: 'long-job',
      ownerUserId,
      facilityId,
      worldId,
      durationMsPerBatch: MAX_PRODUCTION_JOB_DURATION_MS,
      inputs: [],
      outputs: [{ itemId: 'product', unitId: 'unit', quantity: 1 }]
    }
    const longState = makeState({ recipes: [longRecipe], inventory: [] })
    expect(
      validateMmoommProductionChain(longState, {
        steps: [{ stepId: 'long-step', recipeId: 'long-job', batches: 2, dependsOnStepIds: [] }]
      })
    ).toMatchObject({ ok: false, code: 'JOB_DURATION_OUT_OF_BOUNDS' })

    const overflowRecipe: MmoommProductionRecipeSnapshot = {
      recipeId: 'overflow',
      ownerUserId,
      facilityId,
      worldId,
      durationMsPerBatch: 1,
      inputs: [{ itemId: 'ore', unitId: 'unit', quantity: Number.MAX_SAFE_INTEGER }],
      outputs: [{ itemId: 'product', unitId: 'unit', quantity: 1 }]
    }
    const overflowState = makeState({
      recipes: [overflowRecipe],
      inventory: [{ itemId: 'ore', unitId: 'unit', quantity: Number.MAX_SAFE_INTEGER }]
    })
    expect(
      validateMmoommProductionChain(overflowState, {
        steps: [{ stepId: 'overflow-step', recipeId: 'overflow', batches: 2, dependsOnStepIds: [] }]
      })
    ).toMatchObject({ ok: false, code: 'QUANTITY_OVERFLOW' })
  })

  it('rejects recovery of a live reservation and completion after the bounded job deadline', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommProductionJob(initial, reserveCommand(initial)))
    expect(transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'recover', 'operation-too-early', 101))).toMatchObject({
      ok: false,
      code: 'JOB_RESERVATION_ACTIVE'
    })
    const started = successful(
      transitionMmoommProductionJob(reserved.state, jobCommand(reserved.state, 'start', 'operation-start-late-test', 102))
    )
    expect(
      transitionMmoommProductionJob(
        started.state,
        jobCommand(started.state, 'complete', 'operation-too-late', (started.job.deadlineAtMs ?? 102) + 1)
      )
    ).toMatchObject({ ok: false, code: 'JOB_DEADLINE_EXCEEDED' })
  })
})
