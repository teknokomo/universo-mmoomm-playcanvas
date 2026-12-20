"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasCapacityForActiveJobs = exports.inputAvailabilityError = exports.validateState = exports.createMmoommProductionState = void 0;
const productionPolicy_types_1 = require("./productionPolicy.types");
const productionPolicy_plan_1 = require("./productionPolicy.plan");
const productionPolicy_budget_1 = require("./productionPolicy.budget");
const productionPolicy_shared_1 = require("./productionPolicy.shared");
const createMmoommProductionState = (snapshot) => (0, productionPolicy_shared_1.freezeState)({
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
const validateRecipeSnapshots = (recipes, state, units) => {
    if (!Array.isArray(recipes) || recipes.length > productionPolicy_types_1.MAX_PRODUCTION_RECIPES)
        return 'INVALID_STATE';
    const recipeIds = new Set();
    for (const recipe of recipes) {
        if (!(0, productionPolicy_shared_1.isRecord)(recipe) ||
            !(0, productionPolicy_shared_1.hasOnlyKeys)(recipe, ['recipeId', 'ownerUserId', 'facilityId', 'worldId', 'durationMsPerBatch', 'inputs', 'outputs']) ||
            !(0, productionPolicy_shared_1.isIdentifier)(recipe.recipeId) ||
            !(0, productionPolicy_shared_1.isIdentifier)(recipe.ownerUserId) ||
            !(0, productionPolicy_shared_1.isIdentifier)(recipe.facilityId) ||
            !(0, productionPolicy_shared_1.isIdentifier)(recipe.worldId) ||
            !(0, productionPolicy_shared_1.isSafeQuantity)(recipe.durationMsPerBatch, false) ||
            recipe.durationMsPerBatch > productionPolicy_types_1.MAX_PRODUCTION_JOB_DURATION_MS ||
            !Array.isArray(recipe.inputs) ||
            recipe.inputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE ||
            !Array.isArray(recipe.outputs) ||
            recipe.outputs.length === 0 ||
            recipe.outputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE) {
            return 'INVALID_STATE';
        }
        if (recipe.ownerUserId !== state.ownerUserId || recipe.facilityId !== state.facilityId || recipe.worldId !== state.worldId) {
            return 'RECIPE_SCOPE_MISMATCH';
        }
        if (recipeIds.has(recipe.recipeId))
            return 'DUPLICATE_RECIPE_ID';
        recipeIds.add(recipe.recipeId);
        const linesError = (0, productionPolicy_shared_1.validateLines)(recipe.inputs, false, units, true) ?? (0, productionPolicy_shared_1.validateLines)(recipe.outputs, false, units, true);
        if (linesError)
            return linesError;
    }
    return null;
};
const validateJobShape = (value, state) => {
    if (!(0, productionPolicy_shared_1.isRecord)(value) ||
        !(0, productionPolicy_shared_1.hasOnlyKeys)(value, [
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
        !(0, productionPolicy_shared_1.isUuidV7)(value.jobId) ||
        value.ownerUserId !== state.ownerUserId ||
        value.facilityId !== state.facilityId ||
        value.worldId !== state.worldId ||
        (value.status !== 'reserved' &&
            value.status !== 'running' &&
            value.status !== 'recovering' &&
            value.status !== 'completed' &&
            value.status !== 'cancelled') ||
        (value.assumptionsVersion !== undefined && value.assumptionsVersion !== productionPolicy_types_1.MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION) ||
        !Array.isArray(value.recipes) ||
        value.recipes.length === 0 ||
        value.recipes.length > productionPolicy_types_1.MAX_PRODUCTION_STEPS ||
        !Array.isArray(value.requiredInputs) ||
        !Array.isArray(value.outputs) ||
        value.requiredInputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE * productionPolicy_types_1.MAX_PRODUCTION_STEPS ||
        value.outputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE * productionPolicy_types_1.MAX_PRODUCTION_STEPS ||
        !(0, productionPolicy_shared_1.isSafeQuantity)(value.durationMs, false) ||
        value.durationMs > productionPolicy_types_1.MAX_PRODUCTION_JOB_DURATION_MS ||
        !(0, productionPolicy_shared_1.isSafeQuantity)(value.productionSpeedBonusBps, true) ||
        value.productionSpeedBonusBps > 10_000 ||
        !(0, productionPolicy_shared_1.isTimestamp)(value.reservedAtMs) ||
        !(0, productionPolicy_shared_1.isTimestamp)(value.reservationExpiresAtMs)) {
        return false;
    }
    const expectedExpiry = (0, productionPolicy_shared_1.addExact)(value.reservedAtMs, productionPolicy_types_1.MAX_PRODUCTION_RESERVATION_WINDOW_MS);
    if (expectedExpiry === null || expectedExpiry !== value.reservationExpiresAtMs)
        return false;
    if (value.outputs.length === 0)
        return false;
    if ([...value.requiredInputs, ...value.outputs].some((line) => !(0, productionPolicy_shared_1.isQuantityLine)(line, false)))
        return false;
    if ([value.startedAtMs, value.deadlineAtMs, value.recoveredAtMs, value.completedAtMs, value.cancelledAtMs].some((timestamp) => timestamp !== undefined && !(0, productionPolicy_shared_1.isTimestamp)(timestamp))) {
        return false;
    }
    const startedAtMs = value.startedAtMs;
    const deadlineAtMs = value.deadlineAtMs;
    const recoveredAtMs = value.recoveredAtMs;
    const completedAtMs = value.completedAtMs;
    const cancelledAtMs = value.cancelledAtMs;
    if (startedAtMs !== undefined && (startedAtMs < value.reservedAtMs || startedAtMs >= value.reservationExpiresAtMs)) {
        return false;
    }
    if (value.status === 'reserved') {
        return (startedAtMs === undefined &&
            deadlineAtMs === undefined &&
            recoveredAtMs === undefined &&
            completedAtMs === undefined &&
            cancelledAtMs === undefined);
    }
    if (value.status === 'cancelled') {
        if (cancelledAtMs === undefined || cancelledAtMs < value.reservedAtMs || completedAtMs !== undefined) {
            return false;
        }
        if (startedAtMs === undefined)
            return deadlineAtMs === undefined && recoveredAtMs === undefined;
        return (deadlineAtMs === (0, productionPolicy_shared_1.addExact)(startedAtMs, productionPolicy_types_1.MAX_PRODUCTION_JOB_DURATION_MS) &&
            cancelledAtMs >= startedAtMs &&
            (recoveredAtMs === undefined || (recoveredAtMs >= startedAtMs && recoveredAtMs <= deadlineAtMs && recoveredAtMs <= cancelledAtMs)));
    }
    if (startedAtMs === undefined || deadlineAtMs === undefined)
        return false;
    if (deadlineAtMs !== (0, productionPolicy_shared_1.addExact)(startedAtMs, productionPolicy_types_1.MAX_PRODUCTION_JOB_DURATION_MS) ||
        (recoveredAtMs !== undefined && (recoveredAtMs < startedAtMs || recoveredAtMs > deadlineAtMs)) ||
        cancelledAtMs !== undefined) {
        return false;
    }
    if (value.status === 'running')
        return completedAtMs === undefined;
    if (value.status === 'recovering')
        return recoveredAtMs !== undefined && completedAtMs === undefined;
    return (value.status === 'completed' &&
        completedAtMs !== undefined &&
        completedAtMs >= startedAtMs &&
        completedAtMs <= deadlineAtMs &&
        (recoveredAtMs === undefined || recoveredAtMs <= completedAtMs));
};
const validateState = (input, planBudget = (0, productionPolicy_plan_1.createPlanAnalysisBudget)()) => {
    if (!(0, productionPolicy_shared_1.isRecord)(input) ||
        !(0, productionPolicy_shared_1.hasOnlyKeys)(input, ['ownerUserId', 'facilityId', 'worldId', 'revision', 'recipes', 'inventory', 'jobs', 'operations']) ||
        !(0, productionPolicy_shared_1.isIdentifier)(input.ownerUserId) ||
        !(0, productionPolicy_shared_1.isIdentifier)(input.facilityId) ||
        !(0, productionPolicy_shared_1.isIdentifier)(input.worldId) ||
        !(0, productionPolicy_shared_1.isSafeQuantity)(input.revision, true) ||
        !Array.isArray(input.recipes) ||
        input.recipes.length > productionPolicy_types_1.MAX_PRODUCTION_RECIPES ||
        !Array.isArray(input.inventory) ||
        input.inventory.length > productionPolicy_types_1.MAX_PRODUCTION_INVENTORY_ENTRIES ||
        !Array.isArray(input.jobs) ||
        input.jobs.length > productionPolicy_types_1.MAX_PRODUCTION_JOBS ||
        !Array.isArray(input.operations) ||
        input.operations.length > productionPolicy_types_1.MAX_PRODUCTION_OPERATIONS) {
        return 'INVALID_STATE';
    }
    if (!(0, productionPolicy_budget_1.hasProductionStateAggregateBounds)(input))
        return 'INVALID_STATE';
    const state = input;
    const units = new Map();
    const recipeError = validateRecipeSnapshots(state.recipes, state, units);
    if (recipeError)
        return recipeError;
    const inventoryKeys = new Set();
    const inventory = (0, productionPolicy_shared_1.sortByResource)(state.inventory);
    for (const line of inventory) {
        if (!(0, productionPolicy_shared_1.isQuantityLine)(line, true))
            return 'INVALID_STATE';
        const key = (0, productionPolicy_shared_1.resourceKey)(line.itemId, line.unitId);
        if (inventoryKeys.has(key))
            return 'DUPLICATE_INVENTORY_ENTRY';
        inventoryKeys.add(key);
        if (!(0, productionPolicy_shared_1.registerUnit)(units, line.itemId, line.unitId))
            return 'UNIT_MISMATCH';
    }
    const jobIds = new Set();
    const jobs = (0, productionPolicy_shared_1.sortByField)(state.jobs, 'jobId');
    for (const candidate of jobs) {
        const rawJob = candidate;
        if (!validateJobShape(rawJob, state)) {
            if ((0, productionPolicy_shared_1.isRecord)(rawJob) &&
                (rawJob.ownerUserId !== state.ownerUserId || rawJob.facilityId !== state.facilityId || rawJob.worldId !== state.worldId)) {
                return 'JOB_SCOPE_MISMATCH';
            }
            return 'INVALID_STATE';
        }
        const job = rawJob;
        if (jobIds.has(job.jobId))
            return 'DUPLICATE_JOB_ID';
        jobIds.add(job.jobId);
        const jobRecipeError = validateRecipeSnapshots(job.recipes, state, units);
        if (jobRecipeError)
            return jobRecipeError;
        const plan = (0, productionPolicy_plan_1.analyzePlan)({ ...state, recipes: job.recipes }, job.plan, planBudget, job.productionSpeedBonusBps);
        if (!plan.ok ||
            plan.durationMs !== job.durationMs ||
            !(0, productionPolicy_shared_1.sameLines)(plan.requiredInputs, job.requiredInputs) ||
            !(0, productionPolicy_shared_1.sameLines)(plan.outputs, job.outputs)) {
            return 'INVALID_STATE';
        }
        const referencedRecipes = new Set(plan.plan.steps.map((step) => step.recipeId));
        if (referencedRecipes.size !== job.recipes.length || job.recipes.some((recipe) => !referencedRecipes.has(recipe.recipeId))) {
            return 'INVALID_STATE';
        }
        for (const line of [...job.requiredInputs, ...job.outputs]) {
            if (!(0, productionPolicy_shared_1.registerUnit)(units, line.itemId, line.unitId))
                return 'UNIT_MISMATCH';
        }
    }
    const operationIds = new Set();
    const operationRevisions = new Set();
    for (const operation of state.operations) {
        if (!(0, productionPolicy_shared_1.isRecord)(operation) ||
            !(0, productionPolicy_shared_1.hasOnlyKeys)(operation, ['operationId', 'requestFingerprint', 'jobId', 'revision']) ||
            !(0, productionPolicy_shared_1.isUuidV7)(operation.operationId) ||
            typeof operation.requestFingerprint !== 'string' ||
            operation.requestFingerprint.length === 0 ||
            operation.requestFingerprint.length > productionPolicy_types_1.MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH ||
            !(0, productionPolicy_shared_1.isUuidV7)(operation.jobId) ||
            !(0, productionPolicy_shared_1.isSafeQuantity)(operation.revision, false) ||
            operation.revision > state.revision ||
            !jobIds.has(operation.jobId)) {
            return 'INVALID_STATE';
        }
        if (operationIds.has(operation.operationId))
            return 'DUPLICATE_OPERATION_ID';
        if (operationRevisions.has(operation.revision))
            return 'INVALID_STATE';
        operationIds.add(operation.operationId);
        operationRevisions.add(operation.revision);
    }
    if (!(0, exports.hasCapacityForActiveJobs)(state))
        return 'QUANTITY_OVERFLOW';
    return null;
};
exports.validateState = validateState;
const inputAvailabilityError = (inventory, requiredInputs) => {
    const stock = (0, productionPolicy_shared_1.quantityMap)(inventory);
    for (const required of requiredInputs) {
        if ((stock.get((0, productionPolicy_shared_1.resourceKey)(required.itemId, required.unitId)) ?? 0) < required.quantity)
            return 'INSUFFICIENT_INPUT';
    }
    return null;
};
exports.inputAvailabilityError = inputAvailabilityError;
const hasCapacityForActiveJobs = (state) => {
    const held = new Map();
    for (const job of state.jobs) {
        if (!(0, productionPolicy_shared_1.isActiveJob)(job))
            continue;
        const inputs = (0, productionPolicy_shared_1.quantityMap)(job.requiredInputs);
        const outputs = (0, productionPolicy_shared_1.quantityMap)(job.outputs);
        for (const key of new Set([...inputs.keys(), ...outputs.keys()])) {
            if (!(0, productionPolicy_shared_1.addToMap)(held, key, Math.max(inputs.get(key) ?? 0, outputs.get(key) ?? 0)))
                return false;
        }
    }
    const available = (0, productionPolicy_shared_1.quantityMap)(state.inventory);
    for (const [key, quantity] of held) {
        if ((0, productionPolicy_shared_1.addExact)(available.get(key) ?? 0, quantity) === null)
            return false;
    }
    return true;
};
exports.hasCapacityForActiveJobs = hasCapacityForActiveJobs;
//# sourceMappingURL=productionPolicy.state.js.map