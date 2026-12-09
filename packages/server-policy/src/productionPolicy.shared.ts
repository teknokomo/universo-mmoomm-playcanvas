import { economyUuidV7Schema } from '@teknokomo/mmoomm-contracts'
import {
  MAX_PRODUCTION_IDENTIFIER_LENGTH,
  MAX_PRODUCTION_LINES_PER_RECIPE,
  type MmoommProductionFailureCode,
  type MmoommProductionJob,
  type MmoommProductionOperation,
  type MmoommProductionPlan,
  type MmoommProductionQuantity,
  type MmoommProductionRecipeSnapshot,
  type MmoommProductionSnapshot,
  type MmoommProductionState,
  type ResourceKey
} from './productionPolicy.types'

export const EMPTY_COMMANDS = Object.freeze([]) as readonly []
const MAX_SAFE_QUANTITY = Number.MAX_SAFE_INTEGER
const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/

export const compareText = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0)
export const isRecord = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
export const hasOnlyKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean =>
  Object.keys(value).every((key) => keys.includes(key))
export const isIdentifier = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_PRODUCTION_IDENTIFIER_LENGTH && identifierPattern.test(value)
export const isUuidV7 = (value: unknown): value is string => economyUuidV7Schema.safeParse(value).success
export const isSafeQuantity = (value: unknown, allowZero: boolean): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= (allowZero ? 0 : 1) && value <= MAX_SAFE_QUANTITY
export const isTimestamp = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

export const resourceKey = (itemId: string, unitId: string): ResourceKey => itemId + '|' + unitId
export const resourceField = (value: unknown): string =>
  isRecord(value) && typeof value.itemId === 'string' && typeof value.unitId === 'string' ? resourceKey(value.itemId, value.unitId) : ''
export const sortByField = <T>(values: readonly T[], field: string): T[] =>
  [...values].sort((left, right) =>
    compareText(
      isRecord(left) && typeof left[field] === 'string' ? (left[field] as string) : '',
      isRecord(right) && typeof right[field] === 'string' ? (right[field] as string) : ''
    )
  )
export const sortByResource = (values: readonly MmoommProductionQuantity[]): MmoommProductionQuantity[] =>
  [...values].sort((left, right) => compareText(resourceField(left), resourceField(right)))

export const addExact = (left: number, right: number): number | null => {
  const sum = left + right
  return Number.isSafeInteger(sum) && sum >= 0 ? sum : null
}
export const multiplyExact = (left: number, right: number): number | null => {
  const product = left * right
  return Number.isSafeInteger(product) && product >= 0 ? product : null
}
export const sortedLines = (lines: readonly MmoommProductionQuantity[]): readonly MmoommProductionQuantity[] =>
  Object.freeze(
    [...lines]
      .map((line) => Object.freeze({ itemId: line.itemId, unitId: line.unitId, quantity: line.quantity }))
      .sort((left, right) => compareText(resourceKey(left.itemId, left.unitId), resourceKey(right.itemId, right.unitId)))
  )

export const freezePlan = (plan: MmoommProductionPlan): MmoommProductionPlan =>
  Object.freeze({
    steps: Object.freeze(
      plan.steps
        .map((step) =>
          Object.freeze({
            stepId: step.stepId,
            recipeId: step.recipeId,
            batches: step.batches,
            dependsOnStepIds: Object.freeze([...step.dependsOnStepIds].sort(compareText))
          })
        )
        .sort((left, right) => compareText(left.stepId, right.stepId))
    )
  })

export const freezeRecipe = (recipe: MmoommProductionRecipeSnapshot): MmoommProductionRecipeSnapshot =>
  Object.freeze({
    recipeId: recipe.recipeId,
    ownerUserId: recipe.ownerUserId,
    facilityId: recipe.facilityId,
    worldId: recipe.worldId,
    durationMsPerBatch: recipe.durationMsPerBatch,
    inputs: sortedLines(recipe.inputs),
    outputs: sortedLines(recipe.outputs)
  })
export const freezeJob = (job: MmoommProductionJob): MmoommProductionJob =>
  Object.freeze({
    ...job,
    plan: freezePlan(job.plan),
    recipes: Object.freeze(sortByField(job.recipes.map(freezeRecipe), 'recipeId')),
    requiredInputs: sortedLines(job.requiredInputs),
    outputs: sortedLines(job.outputs)
  })

export const freezeOperation = (operation: MmoommProductionOperation): MmoommProductionOperation =>
  Object.freeze({
    operationId: operation.operationId,
    requestFingerprint: operation.requestFingerprint,
    jobId: operation.jobId,
    revision: operation.revision
  })

export const freezeState = (state: MmoommProductionState): MmoommProductionState =>
  Object.freeze({
    ownerUserId: state.ownerUserId,
    facilityId: state.facilityId,
    worldId: state.worldId,
    revision: state.revision,
    recipes: Object.freeze(sortByField(state.recipes.map(freezeRecipe), 'recipeId')),
    inventory: sortedLines(state.inventory),
    jobs: Object.freeze(sortByField(state.jobs.map(freezeJob), 'jobId')),
    operations: Object.freeze(state.operations.map(freezeOperation).sort((left, right) => compareText(left.operationId, right.operationId)))
  })

/** Creates a detached immutable snapshot; transitions still validate host-provided snapshots before using them. */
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

export const isQuantityLine = (value: unknown, allowZero: boolean): value is MmoommProductionQuantity =>
  isRecord(value) &&
  hasOnlyKeys(value, ['itemId', 'unitId', 'quantity']) &&
  isIdentifier(value.itemId) &&
  isIdentifier(value.unitId) &&
  isSafeQuantity(value.quantity, allowZero)

export const registerUnit = (units: Map<string, string>, itemId: string, unitId: string): boolean => {
  const existingUnit = units.get(itemId)
  if (existingUnit !== undefined && existingUnit !== unitId) return false
  units.set(itemId, unitId)
  return true
}

export const validateLines = (
  value: unknown,
  allowZero: boolean,
  units: Map<string, string>,
  rejectDuplicates: boolean
): MmoommProductionFailureCode | null => {
  if (!Array.isArray(value) || value.length > MAX_PRODUCTION_LINES_PER_RECIPE) return 'INVALID_STATE'
  const seen = new Set<ResourceKey>()
  for (const line of value) {
    if (!isQuantityLine(line, allowZero)) return 'INVALID_STATE'
    const key = resourceKey(line.itemId, line.unitId)
    if (rejectDuplicates && seen.has(key)) return 'DUPLICATE_RECIPE_LINE'
    seen.add(key)
    if (!registerUnit(units, line.itemId, line.unitId)) return 'UNIT_MISMATCH'
  }
  return null
}

export const isActiveJob = (job: MmoommProductionJob): boolean =>
  job.status === 'reserved' || job.status === 'running' || job.status === 'recovering'

export const addToMap = (values: Map<ResourceKey, number>, key: ResourceKey, amount: number): boolean => {
  const sum = addExact(values.get(key) ?? 0, amount)
  if (sum === null) return false
  values.set(key, sum)
  return true
}

export const linesFromMap = (values: Map<ResourceKey, number>): readonly MmoommProductionQuantity[] => {
  const lines: MmoommProductionQuantity[] = []
  for (const [key, quantity] of values) {
    if (quantity <= 0) continue
    const separator = key.indexOf('|')
    lines.push({ itemId: key.slice(0, separator), unitId: key.slice(separator + 1), quantity })
  }
  return sortedLines(lines)
}

export const sameLines = (left: readonly MmoommProductionQuantity[], right: readonly MmoommProductionQuantity[]): boolean => {
  return JSON.stringify(sortedLines(left)) === JSON.stringify(sortedLines(right))
}

export const quantityMap = (lines: readonly MmoommProductionQuantity[]): Map<ResourceKey, number> =>
  new Map(lines.map((line) => [resourceKey(line.itemId, line.unitId), line.quantity]))

export const updateInventory = (
  inventory: readonly MmoommProductionQuantity[],
  lines: readonly MmoommProductionQuantity[],
  direction: 1 | -1
): readonly MmoommProductionQuantity[] | null => {
  const values = quantityMap(inventory)
  for (const line of lines) {
    const key = resourceKey(line.itemId, line.unitId)
    const current = values.get(key) ?? 0
    if (direction < 0 && current < line.quantity) return null
    const next = direction > 0 ? addExact(current, line.quantity) : current - line.quantity
    if (next === null || next < 0) return null
    values.set(key, next)
  }
  return linesFromMap(values)
}
