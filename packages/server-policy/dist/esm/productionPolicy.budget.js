import { MAX_PRODUCTION_BATCHES, MAX_PRODUCTION_DEPENDENCIES_PER_STEP, MAX_PRODUCTION_INVENTORY_ENTRIES, MAX_PRODUCTION_JOBS, MAX_PRODUCTION_LINES_PER_RECIPE, MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH, MAX_PRODUCTION_OPERATIONS, MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH, MAX_PRODUCTION_RECIPES, MAX_PRODUCTION_STATE_OPERATION_FINGERPRINT_CHARACTERS, MAX_PRODUCTION_STATE_PLAN_CHARACTERS, MAX_PRODUCTION_STATE_PLAN_DEPENDENCIES, MAX_PRODUCTION_STATE_PLAN_STEPS, MAX_PRODUCTION_STATE_RECIPE_LINES, MAX_PRODUCTION_STATE_RESULT_LINES, MAX_PRODUCTION_STEPS } from './productionPolicy.types.js';
import { hasOnlyKeys, isIdentifier, isRecord, isSafeQuantity } from './productionPolicy.shared.js';
const addRecipeLines = (value, budget) => {
    if (!Array.isArray(value) || value.length > MAX_PRODUCTION_RECIPES)
        return false;
    for (const recipe of value) {
        if (!isRecord(recipe) ||
            !Array.isArray(recipe.inputs) ||
            recipe.inputs.length > MAX_PRODUCTION_LINES_PER_RECIPE ||
            !Array.isArray(recipe.outputs) ||
            recipe.outputs.length > MAX_PRODUCTION_LINES_PER_RECIPE) {
            return false;
        }
        budget.recipeLines += recipe.inputs.length + recipe.outputs.length;
        if (budget.recipeLines > MAX_PRODUCTION_STATE_RECIPE_LINES)
            return false;
    }
    return true;
};
const addPlanWork = (value, budget) => {
    if (!isRecord(value) ||
        !hasOnlyKeys(value, ['steps']) ||
        !Array.isArray(value.steps) ||
        value.steps.length === 0 ||
        value.steps.length > MAX_PRODUCTION_STEPS) {
        return false;
    }
    for (const step of value.steps) {
        if (!isRecord(step) ||
            !hasOnlyKeys(step, ['stepId', 'recipeId', 'batches', 'dependsOnStepIds']) ||
            !isIdentifier(step.stepId) ||
            !isIdentifier(step.recipeId) ||
            !isSafeQuantity(step.batches, false) ||
            step.batches > MAX_PRODUCTION_BATCHES ||
            !Array.isArray(step.dependsOnStepIds) ||
            step.dependsOnStepIds.length > MAX_PRODUCTION_DEPENDENCIES_PER_STEP ||
            step.dependsOnStepIds.some((dependency) => !isIdentifier(dependency))) {
            return false;
        }
        budget.planSteps += 1;
        budget.planDependencies += step.dependsOnStepIds.length;
        if (budget.planSteps > MAX_PRODUCTION_STATE_PLAN_STEPS || budget.planDependencies > MAX_PRODUCTION_STATE_PLAN_DEPENDENCIES) {
            return false;
        }
    }
    const serializedLength = JSON.stringify(value).length;
    if (serializedLength > MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH)
        return false;
    budget.planCharacters += serializedLength;
    return budget.planCharacters <= MAX_PRODUCTION_STATE_PLAN_CHARACTERS;
};
/** Bounds aggregate retained-state validation before expensive plan re-analysis. */
export const hasProductionStateAggregateBounds = (value) => {
    if (!isRecord(value) ||
        !Array.isArray(value.recipes) ||
        value.recipes.length > MAX_PRODUCTION_RECIPES ||
        !Array.isArray(value.inventory) ||
        value.inventory.length > MAX_PRODUCTION_INVENTORY_ENTRIES ||
        !Array.isArray(value.jobs) ||
        value.jobs.length > MAX_PRODUCTION_JOBS ||
        !Array.isArray(value.operations) ||
        value.operations.length > MAX_PRODUCTION_OPERATIONS) {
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
        if (!isRecord(job) ||
            !Array.isArray(job.recipes) ||
            job.recipes.length > MAX_PRODUCTION_STEPS ||
            !Array.isArray(job.requiredInputs) ||
            !Array.isArray(job.outputs) ||
            job.requiredInputs.length > MAX_PRODUCTION_LINES_PER_RECIPE * MAX_PRODUCTION_STEPS ||
            job.outputs.length > MAX_PRODUCTION_LINES_PER_RECIPE * MAX_PRODUCTION_STEPS) {
            return false;
        }
        if (!addRecipeLines(job.recipes, budget) || !addPlanWork(job.plan, budget))
            return false;
        budget.resultLines += job.requiredInputs.length + job.outputs.length;
        if (budget.resultLines > MAX_PRODUCTION_STATE_RESULT_LINES)
            return false;
    }
    for (const operation of value.operations) {
        if (!isRecord(operation) || typeof operation.requestFingerprint !== 'string')
            return false;
        if (operation.requestFingerprint.length > MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH)
            return false;
        budget.operationFingerprintCharacters += operation.requestFingerprint.length;
        if (budget.operationFingerprintCharacters > MAX_PRODUCTION_STATE_OPERATION_FINGERPRINT_CHARACTERS)
            return false;
    }
    return true;
};
//# sourceMappingURL=productionPolicy.budget.js.map