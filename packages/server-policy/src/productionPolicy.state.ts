import {
  MAX_PRODUCTION_INVENTORY_ENTRIES,
  MAX_PRODUCTION_JOBS,
  MAX_PRODUCTION_LINES_PER_RECIPE,
  MAX_PRODUCTION_OPERATIONS,
  MAX_PRODUCTION_RECIPES,
  MAX_PRODUCTION_STEPS,
  MAX_PRODUCTION_JOB_DURATION_MS,
  MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH,
  MAX_PRODUCTION_RESERVATION_WINDOW_MS,
  MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION,
  type MmoommProductionFailureCode,
  type MmoommProductionJob,
  type MmoommProductionQuantity,
  type MmoommProductionSnapshot,
  type MmoommProductionState,
  type ResourceKey
} from './productionPolicy.types'
import { createPlanAnalysisBudget, analyzePlan } from './productionPolicy.plan'
import { hasProductionStateAggregateBounds } from './productionPolicy.budget'
import {
  addExact,
  addToMap,
  freezeState,
  hasOnlyKeys,
  isActiveJob,
  isIdentifier,
  isQuantityLine,
  isRecord,
  isSafeQuantity,
  isTimestamp,
  isUuidV7,
  quantityMap,
  registerUnit,
  resourceKey,
  sameLines,
  sortByField,
  sortByResource,
  validateLines
} from './productionPolicy.shared'

export const createMmoommProductionState = (snapshot: MmoommProductionSnapshot): MmoommProductionState =>
  freezeState({
    ownerUserId: snapshot.ownerUserId,
    facilityId: snapshot.facilityId,
    worldId: snapshot.worldId,
    revision: snapshot.revision ?? 0,
    recipes: snapshot.recipes,
    inventory: snapshot.inventory,
    jobs: snapshot.jobs ?? [],
    operations: snapshot.operations ?? []
  })

const validateRecipeSnapshots = (
  recipes: unknown,
  state: MmoommProductionState,
  units: Map<string, string>
): MmoommProductionFailureCode | null => {
  if (!Array.isArray(recipes) || recipes.length > MAX_PRODUCTION_RECIPES) return 'INVALID_STATE'
  const recipeIds = new Set<string>()
  for (const recipe of recipes) {
    if (
      !isRecord(recipe) ||
      !hasOnlyKeys(recipe, ['recipeId', 'ownerUserId', 'facilityId', 'worldId', 'durationMsPerBatch', 'inputs', 'outputs']) ||
      !isIdentifier(recipe.recipeId) ||
      !isIdentifier(recipe.ownerUserId) ||
      !isIdentifier(recipe.facilityId) ||
      !isIdentifier(recipe.worldId) ||
      !isSafeQuantity(recipe.durationMsPerBatch, false) ||
      recipe.durationMsPerBatch > MAX_PRODUCTION_JOB_DURATION_MS ||
      !Array.isArray(recipe.inputs) ||
      recipe.inputs.length > MAX_PRODUCTION_LINES_PER_RECIPE ||
      !Array.isArray(recipe.outputs) ||
      recipe.outputs.length === 0 ||
      recipe.outputs.length > MAX_PRODUCTION_LINES_PER_RECIPE
    ) {
      return 'INVALID_STATE'
    }
    if (recipe.ownerUserId !== state.ownerUserId || recipe.facilityId !== state.facilityId || recipe.worldId !== state.worldId) {
      return 'RECIPE_SCOPE_MISMATCH'
    }
    if (recipeIds.has(recipe.recipeId)) return 'DUPLICATE_RECIPE_ID'
    recipeIds.add(recipe.recipeId)
    const linesError = validateLines(recipe.inputs, false, units, true) ?? validateLines(recipe.outputs, false, units, true)
    if (linesError) return linesError
  }
  return null
}

const validateJobShape = (value: unknown, state: MmoommProductionState): value is MmoommProductionJob => {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, [
      'jobId',
      'ownerUserId',
      'facilityId',
      'worldId',
      'status',
      'assumptionsVersion',
      'plan',
      'recipes',
      'requiredInputs',
      'outputs',
      'durationMs',
      'productionSpeedBonusBps',
      'reservedAtMs',
      'reservationExpiresAtMs',
      'startedAtMs',
      'deadlineAtMs',
      'recoveredAtMs',
      'completedAtMs',
      'cancelledAtMs'
    ]) ||
    !isUuidV7(value.jobId) ||
    value.ownerUserId !== state.ownerUserId ||
    value.facilityId !== state.facilityId ||
    value.worldId !== state.worldId ||
    (value.status !== 'reserved' &&
      value.status !== 'running' &&
      value.status !== 'recovering' &&
      value.status !== 'completed' &&
      value.status !== 'cancelled') ||
    (value.assumptionsVersion !== undefined && value.assumptionsVersion !== MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION) ||
    !Array.isArray(value.recipes) ||
    value.recipes.length === 0 ||
    value.recipes.length > MAX_PRODUCTION_STEPS ||
    !Array.isArray(value.requiredInputs) ||
    !Array.isArray(value.outputs) ||
    value.requiredInputs.length > MAX_PRODUCTION_LINES_PER_RECIPE * MAX_PRODUCTION_STEPS ||
    value.outputs.length > MAX_PRODUCTION_LINES_PER_RECIPE * MAX_PRODUCTION_STEPS ||
    !isSafeQuantity(value.durationMs, false) ||
    value.durationMs > MAX_PRODUCTION_JOB_DURATION_MS ||
    !isSafeQuantity(value.productionSpeedBonusBps, true) ||
    value.productionSpeedBonusBps > 10_000 ||
    !isTimestamp(value.reservedAtMs) ||
    !isTimestamp(value.reservationExpiresAtMs)
  ) {
    return false
  }
  const expectedExpiry = addExact(value.reservedAtMs, MAX_PRODUCTION_RESERVATION_WINDOW_MS)
  if (expectedExpiry === null || expectedExpiry !== value.reservationExpiresAtMs) return false
  if (value.outputs.length === 0) return false
  if ([...value.requiredInputs, ...value.outputs].some((line) => !isQuantityLine(line, false))) return false
  if (
    [value.startedAtMs, value.deadlineAtMs, value.recoveredAtMs, value.completedAtMs, value.cancelledAtMs].some(
      (timestamp) => timestamp !== undefined && !isTimestamp(timestamp)
    )
  ) {
    return false
  }
  const startedAtMs = value.startedAtMs as number | undefined
  const deadlineAtMs = value.deadlineAtMs as number | undefined
  const recoveredAtMs = value.recoveredAtMs as number | undefined
  const completedAtMs = value.completedAtMs as number | undefined
  const cancelledAtMs = value.cancelledAtMs as number | undefined

  if (startedAtMs !== undefined && (startedAtMs < value.reservedAtMs || startedAtMs >= value.reservationExpiresAtMs)) {
    return false
  }
  if (value.status === 'reserved') {
    return (
      startedAtMs === undefined &&
      deadlineAtMs === undefined &&
      recoveredAtMs === undefined &&
      completedAtMs === undefined &&
      cancelledAtMs === undefined
    )
  }
  if (value.status === 'cancelled') {
    if (cancelledAtMs === undefined || cancelledAtMs < value.reservedAtMs || completedAtMs !== undefined) {
      return false
    }
    if (startedAtMs === undefined) return deadlineAtMs === undefined && recoveredAtMs === undefined
    return (
      deadlineAtMs === addExact(startedAtMs, MAX_PRODUCTION_JOB_DURATION_MS) &&
      cancelledAtMs >= startedAtMs &&
      (recoveredAtMs === undefined || (recoveredAtMs >= startedAtMs && recoveredAtMs <= deadlineAtMs && recoveredAtMs <= cancelledAtMs))
    )
  }
  if (startedAtMs === undefined || deadlineAtMs === undefined) return false
  if (
    deadlineAtMs !== addExact(startedAtMs, MAX_PRODUCTION_JOB_DURATION_MS) ||
    (recoveredAtMs !== undefined && (recoveredAtMs < startedAtMs || recoveredAtMs > deadlineAtMs)) ||
    cancelledAtMs !== undefined
  ) {
    return false
  }
  if (value.status === 'running') return completedAtMs === undefined
  if (value.status === 'recovering') return recoveredAtMs !== undefined && completedAtMs === undefined
  return (
    value.status === 'completed' &&
    completedAtMs !== undefined &&
    completedAtMs >= startedAtMs &&
    completedAtMs <= deadlineAtMs &&
    (recoveredAtMs === undefined || recoveredAtMs <= completedAtMs)
  )
}

export const validateState = (input: unknown, planBudget = createPlanAnalysisBudget()): MmoommProductionFailureCode | null => {
  if (
    !isRecord(input) ||
    !hasOnlyKeys(input, ['ownerUserId', 'facilityId', 'worldId', 'revision', 'recipes', 'inventory', 'jobs', 'operations']) ||
    !isIdentifier(input.ownerUserId) ||
    !isIdentifier(input.facilityId) ||
    !isIdentifier(input.worldId) ||
    !isSafeQuantity(input.revision, true) ||
    !Array.isArray(input.recipes) ||
    input.recipes.length > MAX_PRODUCTION_RECIPES ||
    !Array.isArray(input.inventory) ||
    input.inventory.length > MAX_PRODUCTION_INVENTORY_ENTRIES ||
    !Array.isArray(input.jobs) ||
    input.jobs.length > MAX_PRODUCTION_JOBS ||
    !Array.isArray(input.operations) ||
    input.operations.length > MAX_PRODUCTION_OPERATIONS
  ) {
    return 'INVALID_STATE'
  }
  if (!hasProductionStateAggregateBounds(input)) return 'INVALID_STATE'
  const state = input as unknown as MmoommProductionState
  const units = new Map<string, string>()
  const recipeError = validateRecipeSnapshots(state.recipes, state, units)
  if (recipeError) return recipeError

  const inventoryKeys = new Set<string>()
  const inventory = sortByResource(state.inventory)
  for (const line of inventory) {
    if (!isQuantityLine(line, true)) return 'INVALID_STATE'
    const key = resourceKey(line.itemId, line.unitId)
    if (inventoryKeys.has(key)) return 'DUPLICATE_INVENTORY_ENTRY'
    inventoryKeys.add(key)
    if (!registerUnit(units, line.itemId, line.unitId)) return 'UNIT_MISMATCH'
  }

  const jobIds = new Set<string>()
  const jobs = sortByField(state.jobs, 'jobId')
  for (const candidate of jobs) {
    const rawJob: unknown = candidate
    if (!validateJobShape(rawJob, state)) {
      if (
        isRecord(rawJob) &&
        (rawJob.ownerUserId !== state.ownerUserId || rawJob.facilityId !== state.facilityId || rawJob.worldId !== state.worldId)
      ) {
        return 'JOB_SCOPE_MISMATCH'
      }
      return 'INVALID_STATE'
    }
    const job = rawJob
    if (jobIds.has(job.jobId)) return 'DUPLICATE_JOB_ID'
    jobIds.add(job.jobId)
    const jobRecipeError = validateRecipeSnapshots(job.recipes, state, units)
    if (jobRecipeError) return jobRecipeError
    const plan = analyzePlan({ ...state, recipes: job.recipes }, job.plan, planBudget, job.productionSpeedBonusBps)
    if (
      !plan.ok ||
      plan.durationMs !== job.durationMs ||
      !sameLines(plan.requiredInputs, job.requiredInputs) ||
      !sameLines(plan.outputs, job.outputs)
    ) {
      return 'INVALID_STATE'
    }
    const referencedRecipes = new Set(plan.plan.steps.map((step) => step.recipeId))
    if (referencedRecipes.size !== job.recipes.length || job.recipes.some((recipe) => !referencedRecipes.has(recipe.recipeId))) {
      return 'INVALID_STATE'
    }
    for (const line of [...job.requiredInputs, ...job.outputs]) {
      if (!registerUnit(units, line.itemId, line.unitId)) return 'UNIT_MISMATCH'
    }
  }

  const operationIds = new Set<string>()
  const operationRevisions = new Set<number>()
  for (const operation of state.operations) {
    if (
      !isRecord(operation) ||
      !hasOnlyKeys(operation, ['operationId', 'requestFingerprint', 'jobId', 'revision']) ||
      !isUuidV7(operation.operationId) ||
      typeof operation.requestFingerprint !== 'string' ||
      operation.requestFingerprint.length === 0 ||
      operation.requestFingerprint.length > MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH ||
      !isUuidV7(operation.jobId) ||
      !isSafeQuantity(operation.revision, false) ||
      operation.revision > state.revision ||
      !jobIds.has(operation.jobId)
    ) {
      return 'INVALID_STATE'
    }
    if (operationIds.has(operation.operationId)) return 'DUPLICATE_OPERATION_ID'
    if (operationRevisions.has(operation.revision)) return 'INVALID_STATE'
    operationIds.add(operation.operationId)
    operationRevisions.add(operation.revision)
  }

  if (!hasCapacityForActiveJobs(state)) return 'QUANTITY_OVERFLOW'
  return null
}

export const inputAvailabilityError = (
  inventory: readonly MmoommProductionQuantity[],
  requiredInputs: readonly MmoommProductionQuantity[]
): MmoommProductionFailureCode | null => {
  const stock = quantityMap(inventory)
  for (const required of requiredInputs) {
    if ((stock.get(resourceKey(required.itemId, required.unitId)) ?? 0) < required.quantity) return 'INSUFFICIENT_INPUT'
  }
  return null
}

export const hasCapacityForActiveJobs = (state: MmoommProductionState): boolean => {
  const held = new Map<ResourceKey, number>()
  for (const job of state.jobs) {
    if (!isActiveJob(job)) continue
    const inputs = quantityMap(job.requiredInputs)
    const outputs = quantityMap(job.outputs)
    for (const key of new Set([...inputs.keys(), ...outputs.keys()])) {
      if (!addToMap(held, key, Math.max(inputs.get(key) ?? 0, outputs.get(key) ?? 0))) return false
    }
  }
  const available = quantityMap(state.inventory)
  for (const [key, quantity] of held) {
    if (addExact(available.get(key) ?? 0, quantity) === null) return false
  }
  return true
}
