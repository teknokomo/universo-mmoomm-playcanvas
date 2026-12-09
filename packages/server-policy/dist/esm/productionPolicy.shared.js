import { economyUuidV7Schema } from '@teknokomo/mmoomm-contracts';
import { MAX_PRODUCTION_IDENTIFIER_LENGTH, MAX_PRODUCTION_LINES_PER_RECIPE } from './productionPolicy.types.js';
export const EMPTY_COMMANDS = Object.freeze([]);
const MAX_SAFE_QUANTITY = Number.MAX_SAFE_INTEGER;
const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0);
export const isRecord = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};
export const hasOnlyKeys = (value, keys) => Object.keys(value).every((key) => keys.includes(key));
export const isIdentifier = (value) => typeof value === 'string' && value.length <= MAX_PRODUCTION_IDENTIFIER_LENGTH && identifierPattern.test(value);
export const isUuidV7 = (value) => economyUuidV7Schema.safeParse(value).success;
export const isSafeQuantity = (value, allowZero) => typeof value === 'number' && Number.isSafeInteger(value) && value >= (allowZero ? 0 : 1) && value <= MAX_SAFE_QUANTITY;
export const isTimestamp = (value) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
export const resourceKey = (itemId, unitId) => itemId + '|' + unitId;
export const resourceField = (value) => isRecord(value) && typeof value.itemId === 'string' && typeof value.unitId === 'string' ? resourceKey(value.itemId, value.unitId) : '';
export const sortByField = (values, field) => [...values].sort((left, right) => compareText(isRecord(left) && typeof left[field] === 'string' ? left[field] : '', isRecord(right) && typeof right[field] === 'string' ? right[field] : ''));
export const sortByResource = (values) => [...values].sort((left, right) => compareText(resourceField(left), resourceField(right)));
export const addExact = (left, right) => {
    const sum = left + right;
    return Number.isSafeInteger(sum) && sum >= 0 ? sum : null;
};
export const multiplyExact = (left, right) => {
    const product = left * right;
    return Number.isSafeInteger(product) && product >= 0 ? product : null;
};
export const sortedLines = (lines) => Object.freeze([...lines]
    .map((line) => Object.freeze({ itemId: line.itemId, unitId: line.unitId, quantity: line.quantity }))
    .sort((left, right) => compareText(resourceKey(left.itemId, left.unitId), resourceKey(right.itemId, right.unitId))));
export const freezePlan = (plan) => Object.freeze({
    steps: Object.freeze(plan.steps
        .map((step) => Object.freeze({
        stepId: step.stepId,
        recipeId: step.recipeId,
        batches: step.batches,
        dependsOnStepIds: Object.freeze([...step.dependsOnStepIds].sort(compareText))
    }))
        .sort((left, right) => compareText(left.stepId, right.stepId)))
});
export const freezeRecipe = (recipe) => Object.freeze({
    recipeId: recipe.recipeId,
    ownerUserId: recipe.ownerUserId,
    facilityId: recipe.facilityId,
    worldId: recipe.worldId,
    durationMsPerBatch: recipe.durationMsPerBatch,
    inputs: sortedLines(recipe.inputs),
    outputs: sortedLines(recipe.outputs)
});
export const freezeJob = (job) => Object.freeze({
    ...job,
    plan: freezePlan(job.plan),
    recipes: Object.freeze(sortByField(job.recipes.map(freezeRecipe), 'recipeId')),
    requiredInputs: sortedLines(job.requiredInputs),
    outputs: sortedLines(job.outputs)
});
export const freezeOperation = (operation) => Object.freeze({
    operationId: operation.operationId,
    requestFingerprint: operation.requestFingerprint,
    jobId: operation.jobId,
    revision: operation.revision
});
export const freezeState = (state) => Object.freeze({
    ownerUserId: state.ownerUserId,
    facilityId: state.facilityId,
    worldId: state.worldId,
    revision: state.revision,
    recipes: Object.freeze(sortByField(state.recipes.map(freezeRecipe), 'recipeId')),
    inventory: sortedLines(state.inventory),
    jobs: Object.freeze(sortByField(state.jobs.map(freezeJob), 'jobId')),
    operations: Object.freeze(state.operations.map(freezeOperation).sort((left, right) => compareText(left.operationId, right.operationId)))
});
/** Creates a detached immutable snapshot; transitions still validate host-provided snapshots before using them. */
export const createMmoommProductionState = (snapshot) => freezeState({
    ownerUserId: snapshot.ownerUserId,
    facilityId: snapshot.facilityId,
    worldId: snapshot.worldId,
    revision: snapshot.revision ?? 0,
    recipes: snapshot.recipes,
    inventory: snapshot.inventory,
    jobs: snapshot.jobs ?? [],
    operations: snapshot.operations ?? []
});
export const isQuantityLine = (value, allowZero) => isRecord(value) &&
    hasOnlyKeys(value, ['itemId', 'unitId', 'quantity']) &&
    isIdentifier(value.itemId) &&
    isIdentifier(value.unitId) &&
    isSafeQuantity(value.quantity, allowZero);
export const registerUnit = (units, itemId, unitId) => {
    const existingUnit = units.get(itemId);
    if (existingUnit !== undefined && existingUnit !== unitId)
        return false;
    units.set(itemId, unitId);
    return true;
};
export const validateLines = (value, allowZero, units, rejectDuplicates) => {
    if (!Array.isArray(value) || value.length > MAX_PRODUCTION_LINES_PER_RECIPE)
        return 'INVALID_STATE';
    const seen = new Set();
    for (const line of value) {
        if (!isQuantityLine(line, allowZero))
            return 'INVALID_STATE';
        const key = resourceKey(line.itemId, line.unitId);
        if (rejectDuplicates && seen.has(key))
            return 'DUPLICATE_RECIPE_LINE';
        seen.add(key);
        if (!registerUnit(units, line.itemId, line.unitId))
            return 'UNIT_MISMATCH';
    }
    return null;
};
export const isActiveJob = (job) => job.status === 'reserved' || job.status === 'running' || job.status === 'recovering';
export const addToMap = (values, key, amount) => {
    const sum = addExact(values.get(key) ?? 0, amount);
    if (sum === null)
        return false;
    values.set(key, sum);
    return true;
};
export const linesFromMap = (values) => {
    const lines = [];
    for (const [key, quantity] of values) {
        if (quantity <= 0)
            continue;
        const separator = key.indexOf('|');
        lines.push({ itemId: key.slice(0, separator), unitId: key.slice(separator + 1), quantity });
    }
    return sortedLines(lines);
};
export const sameLines = (left, right) => {
    return JSON.stringify(sortedLines(left)) === JSON.stringify(sortedLines(right));
};
export const quantityMap = (lines) => new Map(lines.map((line) => [resourceKey(line.itemId, line.unitId), line.quantity]));
export const updateInventory = (inventory, lines, direction) => {
    const values = quantityMap(inventory);
    for (const line of lines) {
        const key = resourceKey(line.itemId, line.unitId);
        const current = values.get(key) ?? 0;
        if (direction < 0 && current < line.quantity)
            return null;
        const next = direction > 0 ? addExact(current, line.quantity) : current - line.quantity;
        if (next === null || next < 0)
            return null;
        values.set(key, next);
    }
    return linesFromMap(values);
};
//# sourceMappingURL=productionPolicy.shared.js.map