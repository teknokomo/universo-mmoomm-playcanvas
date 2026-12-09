"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateInventory = exports.quantityMap = exports.sameLines = exports.linesFromMap = exports.addToMap = exports.isActiveJob = exports.validateLines = exports.registerUnit = exports.isQuantityLine = exports.createMmoommProductionState = exports.freezeState = exports.freezeOperation = exports.freezeJob = exports.freezeRecipe = exports.freezePlan = exports.sortedLines = exports.multiplyExact = exports.addExact = exports.sortByResource = exports.sortByField = exports.resourceField = exports.resourceKey = exports.isTimestamp = exports.isSafeQuantity = exports.isUuidV7 = exports.isIdentifier = exports.hasOnlyKeys = exports.isRecord = exports.compareText = exports.EMPTY_COMMANDS = void 0;
const mmoomm_contracts_1 = require("@teknokomo/mmoomm-contracts");
const productionPolicy_types_1 = require("./productionPolicy.types");
exports.EMPTY_COMMANDS = Object.freeze([]);
const MAX_SAFE_QUANTITY = Number.MAX_SAFE_INTEGER;
const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0);
exports.compareText = compareText;
const isRecord = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};
exports.isRecord = isRecord;
const hasOnlyKeys = (value, keys) => Object.keys(value).every((key) => keys.includes(key));
exports.hasOnlyKeys = hasOnlyKeys;
const isIdentifier = (value) => typeof value === 'string' && value.length <= productionPolicy_types_1.MAX_PRODUCTION_IDENTIFIER_LENGTH && identifierPattern.test(value);
exports.isIdentifier = isIdentifier;
const isUuidV7 = (value) => mmoomm_contracts_1.economyUuidV7Schema.safeParse(value).success;
exports.isUuidV7 = isUuidV7;
const isSafeQuantity = (value, allowZero) => typeof value === 'number' && Number.isSafeInteger(value) && value >= (allowZero ? 0 : 1) && value <= MAX_SAFE_QUANTITY;
exports.isSafeQuantity = isSafeQuantity;
const isTimestamp = (value) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
exports.isTimestamp = isTimestamp;
const resourceKey = (itemId, unitId) => itemId + '|' + unitId;
exports.resourceKey = resourceKey;
const resourceField = (value) => (0, exports.isRecord)(value) && typeof value.itemId === 'string' && typeof value.unitId === 'string' ? (0, exports.resourceKey)(value.itemId, value.unitId) : '';
exports.resourceField = resourceField;
const sortByField = (values, field) => [...values].sort((left, right) => (0, exports.compareText)((0, exports.isRecord)(left) && typeof left[field] === 'string' ? left[field] : '', (0, exports.isRecord)(right) && typeof right[field] === 'string' ? right[field] : ''));
exports.sortByField = sortByField;
const sortByResource = (values) => [...values].sort((left, right) => (0, exports.compareText)((0, exports.resourceField)(left), (0, exports.resourceField)(right)));
exports.sortByResource = sortByResource;
const addExact = (left, right) => {
    const sum = left + right;
    return Number.isSafeInteger(sum) && sum >= 0 ? sum : null;
};
exports.addExact = addExact;
const multiplyExact = (left, right) => {
    const product = left * right;
    return Number.isSafeInteger(product) && product >= 0 ? product : null;
};
exports.multiplyExact = multiplyExact;
const sortedLines = (lines) => Object.freeze([...lines]
    .map((line) => Object.freeze({ itemId: line.itemId, unitId: line.unitId, quantity: line.quantity }))
    .sort((left, right) => (0, exports.compareText)((0, exports.resourceKey)(left.itemId, left.unitId), (0, exports.resourceKey)(right.itemId, right.unitId))));
exports.sortedLines = sortedLines;
const freezePlan = (plan) => Object.freeze({
    steps: Object.freeze(plan.steps
        .map((step) => Object.freeze({
        stepId: step.stepId,
        recipeId: step.recipeId,
        batches: step.batches,
        dependsOnStepIds: Object.freeze([...step.dependsOnStepIds].sort(exports.compareText))
    }))
        .sort((left, right) => (0, exports.compareText)(left.stepId, right.stepId)))
});
exports.freezePlan = freezePlan;
const freezeRecipe = (recipe) => Object.freeze({
    recipeId: recipe.recipeId,
    ownerUserId: recipe.ownerUserId,
    facilityId: recipe.facilityId,
    worldId: recipe.worldId,
    durationMsPerBatch: recipe.durationMsPerBatch,
    inputs: (0, exports.sortedLines)(recipe.inputs),
    outputs: (0, exports.sortedLines)(recipe.outputs)
});
exports.freezeRecipe = freezeRecipe;
const freezeJob = (job) => Object.freeze({
    ...job,
    plan: (0, exports.freezePlan)(job.plan),
    recipes: Object.freeze((0, exports.sortByField)(job.recipes.map(exports.freezeRecipe), 'recipeId')),
    requiredInputs: (0, exports.sortedLines)(job.requiredInputs),
    outputs: (0, exports.sortedLines)(job.outputs)
});
exports.freezeJob = freezeJob;
const freezeOperation = (operation) => Object.freeze({
    operationId: operation.operationId,
    requestFingerprint: operation.requestFingerprint,
    jobId: operation.jobId,
    revision: operation.revision
});
exports.freezeOperation = freezeOperation;
const freezeState = (state) => Object.freeze({
    ownerUserId: state.ownerUserId,
    facilityId: state.facilityId,
    worldId: state.worldId,
    revision: state.revision,
    recipes: Object.freeze((0, exports.sortByField)(state.recipes.map(exports.freezeRecipe), 'recipeId')),
    inventory: (0, exports.sortedLines)(state.inventory),
    jobs: Object.freeze((0, exports.sortByField)(state.jobs.map(exports.freezeJob), 'jobId')),
    operations: Object.freeze(state.operations.map(exports.freezeOperation).sort((left, right) => (0, exports.compareText)(left.operationId, right.operationId)))
});
exports.freezeState = freezeState;
/** Creates a detached immutable snapshot; transitions still validate host-provided snapshots before using them. */
const createMmoommProductionState = (snapshot) => (0, exports.freezeState)({
    ownerUserId: snapshot.ownerUserId,
    facilityId: snapshot.facilityId,
    worldId: snapshot.worldId,
    revision: snapshot.revision ?? 0,
    recipes: snapshot.recipes,
    inventory: snapshot.inventory,
    jobs: snapshot.jobs ?? [],
    operations: snapshot.operations ?? []
});
exports.createMmoommProductionState = createMmoommProductionState;
const isQuantityLine = (value, allowZero) => (0, exports.isRecord)(value) &&
    (0, exports.hasOnlyKeys)(value, ['itemId', 'unitId', 'quantity']) &&
    (0, exports.isIdentifier)(value.itemId) &&
    (0, exports.isIdentifier)(value.unitId) &&
    (0, exports.isSafeQuantity)(value.quantity, allowZero);
exports.isQuantityLine = isQuantityLine;
const registerUnit = (units, itemId, unitId) => {
    const existingUnit = units.get(itemId);
    if (existingUnit !== undefined && existingUnit !== unitId)
        return false;
    units.set(itemId, unitId);
    return true;
};
exports.registerUnit = registerUnit;
const validateLines = (value, allowZero, units, rejectDuplicates) => {
    if (!Array.isArray(value) || value.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE)
        return 'INVALID_STATE';
    const seen = new Set();
    for (const line of value) {
        if (!(0, exports.isQuantityLine)(line, allowZero))
            return 'INVALID_STATE';
        const key = (0, exports.resourceKey)(line.itemId, line.unitId);
        if (rejectDuplicates && seen.has(key))
            return 'DUPLICATE_RECIPE_LINE';
        seen.add(key);
        if (!(0, exports.registerUnit)(units, line.itemId, line.unitId))
            return 'UNIT_MISMATCH';
    }
    return null;
};
exports.validateLines = validateLines;
const isActiveJob = (job) => job.status === 'reserved' || job.status === 'running' || job.status === 'recovering';
exports.isActiveJob = isActiveJob;
const addToMap = (values, key, amount) => {
    const sum = (0, exports.addExact)(values.get(key) ?? 0, amount);
    if (sum === null)
        return false;
    values.set(key, sum);
    return true;
};
exports.addToMap = addToMap;
const linesFromMap = (values) => {
    const lines = [];
    for (const [key, quantity] of values) {
        if (quantity <= 0)
            continue;
        const separator = key.indexOf('|');
        lines.push({ itemId: key.slice(0, separator), unitId: key.slice(separator + 1), quantity });
    }
    return (0, exports.sortedLines)(lines);
};
exports.linesFromMap = linesFromMap;
const sameLines = (left, right) => {
    return JSON.stringify((0, exports.sortedLines)(left)) === JSON.stringify((0, exports.sortedLines)(right));
};
exports.sameLines = sameLines;
const quantityMap = (lines) => new Map(lines.map((line) => [(0, exports.resourceKey)(line.itemId, line.unitId), line.quantity]));
exports.quantityMap = quantityMap;
const updateInventory = (inventory, lines, direction) => {
    const values = (0, exports.quantityMap)(inventory);
    for (const line of lines) {
        const key = (0, exports.resourceKey)(line.itemId, line.unitId);
        const current = values.get(key) ?? 0;
        if (direction < 0 && current < line.quantity)
            return null;
        const next = direction > 0 ? (0, exports.addExact)(current, line.quantity) : current - line.quantity;
        if (next === null || next < 0)
            return null;
        values.set(key, next);
    }
    return (0, exports.linesFromMap)(values);
};
exports.updateInventory = updateInventory;
//# sourceMappingURL=productionPolicy.shared.js.map