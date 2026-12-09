"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasProductionStateAggregateBounds = void 0;
const productionPolicy_types_1 = require("./productionPolicy.types");
const productionPolicy_shared_1 = require("./productionPolicy.shared");
const addRecipeLines = (value, budget) => {
    if (!Array.isArray(value) || value.length > productionPolicy_types_1.MAX_PRODUCTION_RECIPES)
        return false;
    for (const recipe of value) {
        if (!(0, productionPolicy_shared_1.isRecord)(recipe) ||
            !Array.isArray(recipe.inputs) ||
            recipe.inputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE ||
            !Array.isArray(recipe.outputs) ||
            recipe.outputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE) {
            return false;
        }
        budget.recipeLines += recipe.inputs.length + recipe.outputs.length;
        if (budget.recipeLines > productionPolicy_types_1.MAX_PRODUCTION_STATE_RECIPE_LINES)
            return false;
    }
    return true;
};
const addPlanWork = (value, budget) => {
    if (!(0, productionPolicy_shared_1.isRecord)(value) ||
        !(0, productionPolicy_shared_1.hasOnlyKeys)(value, ['steps']) ||
        !Array.isArray(value.steps) ||
        value.steps.length === 0 ||
        value.steps.length > productionPolicy_types_1.MAX_PRODUCTION_STEPS) {
        return false;
    }
    for (const step of value.steps) {
        if (!(0, productionPolicy_shared_1.isRecord)(step) ||
            !(0, productionPolicy_shared_1.hasOnlyKeys)(step, ['stepId', 'recipeId', 'batches', 'dependsOnStepIds']) ||
            !(0, productionPolicy_shared_1.isIdentifier)(step.stepId) ||
            !(0, productionPolicy_shared_1.isIdentifier)(step.recipeId) ||
            !(0, productionPolicy_shared_1.isSafeQuantity)(step.batches, false) ||
            step.batches > productionPolicy_types_1.MAX_PRODUCTION_BATCHES ||
            !Array.isArray(step.dependsOnStepIds) ||
            step.dependsOnStepIds.length > productionPolicy_types_1.MAX_PRODUCTION_DEPENDENCIES_PER_STEP ||
            step.dependsOnStepIds.some((dependency) => !(0, productionPolicy_shared_1.isIdentifier)(dependency))) {
            return false;
        }
        budget.planSteps += 1;
        budget.planDependencies += step.dependsOnStepIds.length;
        if (budget.planSteps > productionPolicy_types_1.MAX_PRODUCTION_STATE_PLAN_STEPS || budget.planDependencies > productionPolicy_types_1.MAX_PRODUCTION_STATE_PLAN_DEPENDENCIES) {
            return false;
        }
    }
    const serializedLength = JSON.stringify(value).length;
    if (serializedLength > productionPolicy_types_1.MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH)
        return false;
    budget.planCharacters += serializedLength;
    return budget.planCharacters <= productionPolicy_types_1.MAX_PRODUCTION_STATE_PLAN_CHARACTERS;
};
/** Bounds aggregate retained-state validation before expensive plan re-analysis. */
const hasProductionStateAggregateBounds = (value) => {
    if (!(0, productionPolicy_shared_1.isRecord)(value) ||
        !Array.isArray(value.recipes) ||
        value.recipes.length > productionPolicy_types_1.MAX_PRODUCTION_RECIPES ||
        !Array.isArray(value.inventory) ||
        value.inventory.length > productionPolicy_types_1.MAX_PRODUCTION_INVENTORY_ENTRIES ||
        !Array.isArray(value.jobs) ||
        value.jobs.length > productionPolicy_types_1.MAX_PRODUCTION_JOBS ||
        !Array.isArray(value.operations) ||
        value.operations.length > productionPolicy_types_1.MAX_PRODUCTION_OPERATIONS) {
        return false;
    }
    const budget = {
        planSteps: 0,
        planDependencies: 0,
        planCharacters: 0,
        recipeLines: 0,
        resultLines: 0,
        operationFingerprintCharacters: 0
    };
    if (!addRecipeLines(value.recipes, budget))
        return false;
    for (const job of value.jobs) {
        if (!(0, productionPolicy_shared_1.isRecord)(job) ||
            !Array.isArray(job.recipes) ||
            job.recipes.length > productionPolicy_types_1.MAX_PRODUCTION_STEPS ||
            !Array.isArray(job.requiredInputs) ||
            !Array.isArray(job.outputs) ||
            job.requiredInputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE * productionPolicy_types_1.MAX_PRODUCTION_STEPS ||
            job.outputs.length > productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE * productionPolicy_types_1.MAX_PRODUCTION_STEPS) {
            return false;
        }
        if (!addRecipeLines(job.recipes, budget) || !addPlanWork(job.plan, budget))
            return false;
        budget.resultLines += job.requiredInputs.length + job.outputs.length;
        if (budget.resultLines > productionPolicy_types_1.MAX_PRODUCTION_STATE_RESULT_LINES)
            return false;
    }
    for (const operation of value.operations) {
        if (!(0, productionPolicy_shared_1.isRecord)(operation) || typeof operation.requestFingerprint !== 'string')
            return false;
        if (operation.requestFingerprint.length > productionPolicy_types_1.MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH)
            return false;
        budget.operationFingerprintCharacters += operation.requestFingerprint.length;
        if (budget.operationFingerprintCharacters > productionPolicy_types_1.MAX_PRODUCTION_STATE_OPERATION_FINGERPRINT_CHARACTERS)
            return false;
    }
    return true;
};
exports.hasProductionStateAggregateBounds = hasProductionStateAggregateBounds;
//# sourceMappingURL=productionPolicy.budget.js.map