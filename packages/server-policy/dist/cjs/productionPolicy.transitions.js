"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transitionMmoommProductionJob = void 0;
const productionPolicy_types_1 = require("./productionPolicy.types");
const productionPolicy_plan_1 = require("./productionPolicy.plan");
const productionPolicy_state_1 = require("./productionPolicy.state");
const productionPolicy_budget_1 = require("./productionPolicy.budget");
const productionPolicy_shared_1 = require("./productionPolicy.shared");
const failure = (code) => Object.freeze({ ok: false, code, hostCommands: productionPolicy_shared_1.EMPTY_COMMANDS });
const isValidCommand = (value) => {
    if (!(0, productionPolicy_shared_1.isRecord)(value))
        return false;
    const baseKeys = ['type', 'operationId', 'actorUserId', 'facilityId', 'worldId', 'expectedRevision', 'nowMs'];
    const isBaseValid = (0, productionPolicy_shared_1.isUuidV7)(value.operationId) &&
        (0, productionPolicy_shared_1.isIdentifier)(value.actorUserId) &&
        (0, productionPolicy_shared_1.isIdentifier)(value.facilityId) &&
        (0, productionPolicy_shared_1.isIdentifier)(value.worldId) &&
        (0, productionPolicy_shared_1.isSafeQuantity)(value.expectedRevision, true);
    if (!isBaseValid)
        return false;
    if (value.type === 'reserve') {
        return (0, productionPolicy_shared_1.hasOnlyKeys)(value, [...baseKeys, 'jobId', 'plan']) && (0, productionPolicy_shared_1.isUuidV7)(value.jobId);
    }
    return ((value.type === 'start' || value.type === 'complete' || value.type === 'cancel' || value.type === 'recover') &&
        (0, productionPolicy_shared_1.hasOnlyKeys)(value, [...baseKeys, 'jobId']) &&
        (0, productionPolicy_shared_1.isUuidV7)(value.jobId));
};
const commandFingerprint = (command, plan, pilotSkillEffects, assumptionsVersion) => JSON.stringify({
    type: command.type,
    operationId: command.operationId,
    actorUserId: command.actorUserId,
    facilityId: command.facilityId,
    worldId: command.worldId,
    expectedRevision: command.expectedRevision,
    nowMs: command.nowMs,
    jobId: command.jobId,
    ...(command.type === 'reserve'
        ? {
            plan,
            ...(assumptionsVersion !== undefined ? { assumptionsVersion } : {}),
            ...(pilotSkillEffects ? { productionSpeedBonusBps: pilotSkillEffects.productionSpeedBonusBps } : {})
        }
        : {})
});
const successfulResult = (state, job, changed, replayed, hostCommands) => Object.freeze({ ok: true, state, job, changed, replayed, hostCommands });
const commitTransition = (current, inventory, jobs, operationId, requestFingerprint, jobId) => {
    if (current.revision === Number.MAX_SAFE_INTEGER)
        return failure('REVISION_EXHAUSTED');
    const revision = current.revision + 1;
    const operation = {
        operationId,
        requestFingerprint,
        jobId,
        revision
    };
    const nextState = (0, productionPolicy_shared_1.freezeState)({
        ...current,
        revision,
        inventory,
        jobs,
        operations: [...current.operations, operation]
    });
    if (!(0, productionPolicy_budget_1.hasProductionStateAggregateBounds)(nextState))
        return failure('INVALID_STATE');
    const job = nextState.jobs.find((candidate) => candidate.jobId === jobId);
    if (!job)
        return failure('INVALID_STATE');
    const hostCommand = Object.freeze({
        type: 'compare_and_set_production_state',
        expectedRevision: current.revision,
        nextState
    });
    return successfulResult(nextState, job, true, false, Object.freeze([hostCommand]));
};
const replaceJob = (current, updatedJob, inventory, command, fingerprint) => {
    if (inventory.length > productionPolicy_types_1.MAX_PRODUCTION_INVENTORY_ENTRIES)
        return failure('INVENTORY_LIMIT_REACHED');
    const jobs = current.jobs.map((job) => (job.jobId === updatedJob.jobId ? updatedJob : job));
    const candidate = { ...current, inventory, jobs };
    if (!(0, productionPolicy_state_1.hasCapacityForActiveJobs)(candidate))
        return failure('QUANTITY_OVERFLOW');
    return commitTransition(current, inventory, jobs, command.operationId, fingerprint, updatedJob.jobId);
};
const reserveJob = (current, command, plan, fingerprint, productionSpeedBonusBps) => {
    if (current.jobs.some((job) => job.jobId === command.jobId))
        return failure('JOB_ID_CONFLICT');
    if (current.jobs.length >= productionPolicy_types_1.MAX_PRODUCTION_JOBS)
        return failure('JOB_LIMIT_REACHED');
    const stockError = (0, productionPolicy_state_1.inputAvailabilityError)(current.inventory, plan.requiredInputs);
    if (stockError)
        return failure(stockError);
    const inventory = (0, productionPolicy_shared_1.updateInventory)(current.inventory, plan.requiredInputs, -1);
    if (!inventory)
        return failure('INSUFFICIENT_INPUT');
    const reservationExpiresAtMs = (0, productionPolicy_shared_1.addExact)(command.nowMs, productionPolicy_types_1.MAX_PRODUCTION_RESERVATION_WINDOW_MS);
    if (reservationExpiresAtMs === null)
        return failure('JOB_TIME_OVERFLOW');
    const job = {
        jobId: command.jobId,
        ownerUserId: current.ownerUserId,
        facilityId: current.facilityId,
        worldId: current.worldId,
        status: 'reserved',
        assumptionsVersion: productionPolicy_types_1.MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION,
        plan: plan.plan,
        recipes: current.recipes.filter((recipe) => plan.plan.steps.some((step) => step.recipeId === recipe.recipeId)),
        requiredInputs: plan.requiredInputs,
        outputs: plan.outputs,
        durationMs: plan.durationMs,
        productionSpeedBonusBps,
        reservedAtMs: command.nowMs,
        reservationExpiresAtMs
    };
    const jobs = [...current.jobs, job];
    if (!(0, productionPolicy_state_1.hasCapacityForActiveJobs)({ ...current, inventory, jobs }))
        return failure('QUANTITY_OVERFLOW');
    return commitTransition(current, inventory, jobs, command.operationId, fingerprint, command.jobId);
};
const applyJobCommand = (current, command, fingerprint) => {
    const job = current.jobs.find((candidate) => candidate.jobId === command.jobId);
    if (!job)
        return failure('JOB_NOT_FOUND');
    const nowMs = command.nowMs;
    if (command.type === 'start') {
        if (job.status === 'reserved') {
            if (nowMs < job.reservedAtMs)
                return failure('TIMESTAMP_OUT_OF_ORDER');
            if (nowMs >= job.reservationExpiresAtMs)
                return failure('JOB_RESERVATION_EXPIRED');
            const deadlineAtMs = (0, productionPolicy_shared_1.addExact)(nowMs, productionPolicy_types_1.MAX_PRODUCTION_JOB_DURATION_MS);
            if (deadlineAtMs === null)
                return failure('JOB_TIME_OVERFLOW');
            return replaceJob(current, { ...job, status: 'running', startedAtMs: nowMs, deadlineAtMs }, current.inventory, command, fingerprint);
        }
        if (job.status === 'recovering') {
            if (job.recoveredAtMs === undefined || job.deadlineAtMs === undefined)
                return failure('INVALID_STATE');
            if (nowMs < job.recoveredAtMs)
                return failure('TIMESTAMP_OUT_OF_ORDER');
            if (nowMs > job.deadlineAtMs)
                return failure('JOB_DEADLINE_EXCEEDED');
            return replaceJob(current, { ...job, status: 'running' }, current.inventory, command, fingerprint);
        }
        return failure('INVALID_TRANSITION');
    }
    if (command.type === 'complete') {
        if (job.status !== 'running' || job.startedAtMs === undefined || job.deadlineAtMs === undefined) {
            return failure('INVALID_TRANSITION');
        }
        if (nowMs < job.startedAtMs)
            return failure('TIMESTAMP_OUT_OF_ORDER');
        if (job.recoveredAtMs !== undefined && nowMs < job.recoveredAtMs)
            return failure('TIMESTAMP_OUT_OF_ORDER');
        if (nowMs > job.deadlineAtMs)
            return failure('JOB_DEADLINE_EXCEEDED');
        const earliestCompletionAtMs = (0, productionPolicy_shared_1.addExact)(job.startedAtMs, job.durationMs);
        if (earliestCompletionAtMs === null)
            return failure('JOB_TIME_OVERFLOW');
        if (nowMs < earliestCompletionAtMs)
            return failure('JOB_NOT_READY');
        const inventory = (0, productionPolicy_shared_1.updateInventory)(current.inventory, job.outputs, 1);
        if (!inventory)
            return failure('QUANTITY_OVERFLOW');
        return replaceJob(current, { ...job, status: 'completed', completedAtMs: nowMs }, inventory, command, fingerprint);
    }
    if (command.type === 'cancel') {
        if (job.status !== 'reserved' && job.status !== 'recovering')
            return failure('INVALID_TRANSITION');
        if (nowMs < job.reservedAtMs || (job.recoveredAtMs !== undefined && nowMs < job.recoveredAtMs)) {
            return failure('TIMESTAMP_OUT_OF_ORDER');
        }
        const inventory = (0, productionPolicy_shared_1.updateInventory)(current.inventory, job.requiredInputs, 1);
        if (!inventory)
            return failure('QUANTITY_OVERFLOW');
        return replaceJob(current, { ...job, status: 'cancelled', cancelledAtMs: nowMs }, inventory, command, fingerprint);
    }
    if (job.status === 'reserved') {
        if (nowMs < job.reservedAtMs)
            return failure('TIMESTAMP_OUT_OF_ORDER');
        if (nowMs < job.reservationExpiresAtMs)
            return failure('JOB_RESERVATION_ACTIVE');
        const inventory = (0, productionPolicy_shared_1.updateInventory)(current.inventory, job.requiredInputs, 1);
        if (!inventory)
            return failure('QUANTITY_OVERFLOW');
        return replaceJob(current, { ...job, status: 'cancelled', cancelledAtMs: nowMs }, inventory, command, fingerprint);
    }
    if (job.status === 'running') {
        if (job.startedAtMs === undefined || job.deadlineAtMs === undefined)
            return failure('INVALID_STATE');
        if (nowMs < job.startedAtMs)
            return failure('TIMESTAMP_OUT_OF_ORDER');
        if (nowMs > job.deadlineAtMs) {
            const inventory = (0, productionPolicy_shared_1.updateInventory)(current.inventory, job.requiredInputs, 1);
            if (!inventory)
                return failure('QUANTITY_OVERFLOW');
            return replaceJob(current, { ...job, status: 'cancelled', cancelledAtMs: nowMs }, inventory, command, fingerprint);
        }
        return replaceJob(current, { ...job, status: 'recovering', recoveredAtMs: nowMs }, current.inventory, command, fingerprint);
    }
    return failure('INVALID_TRANSITION');
};
/** Validates a bounded production DAG and calculates its exact external inputs and remaining outputs. */
const transitionMmoommProductionJob = (input, command, pilotSkillEffects) => {
    const stateError = (0, productionPolicy_state_1.validateState)(input);
    if (stateError)
        return failure(stateError);
    if (!(0, productionPolicy_shared_1.isRecord)(command))
        return failure('INVALID_COMMAND');
    if (!(0, productionPolicy_shared_1.isTimestamp)(command.nowMs))
        return failure('INVALID_TIMESTAMP');
    if (!isValidCommand(command))
        return failure('INVALID_COMMAND');
    const current = (0, productionPolicy_shared_1.freezeState)(input);
    if (command.actorUserId !== current.ownerUserId)
        return failure('OWNER_MISMATCH');
    if (command.facilityId !== current.facilityId)
        return failure('FACILITY_SCOPE_MISMATCH');
    if (command.worldId !== current.worldId)
        return failure('WORLD_SCOPE_MISMATCH');
    const existingOperation = current.operations.find((operation) => operation.operationId === command.operationId);
    if (existingOperation) {
        const existingJob = current.jobs.find((job) => job.jobId === existingOperation.jobId);
        if (!existingJob)
            return failure('INVALID_STATE');
        let replayPlan;
        if (command.type === 'reserve') {
            replayPlan = (0, productionPolicy_plan_1.analyzePlan)({ ...current, recipes: existingJob.recipes }, command.plan, undefined, pilotSkillEffects?.productionSpeedBonusBps ?? 0);
            if (!replayPlan.ok)
                return failure('OPERATION_ID_CONFLICT');
        }
        const replayFingerprint = commandFingerprint(command, replayPlan?.ok ? replayPlan.plan : undefined, pilotSkillEffects, existingJob.assumptionsVersion);
        if (replayFingerprint.length > productionPolicy_types_1.MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH ||
            existingOperation.requestFingerprint !== replayFingerprint) {
            return failure('OPERATION_ID_CONFLICT');
        }
        return successfulResult(current, existingJob, false, true, productionPolicy_shared_1.EMPTY_COMMANDS);
    }
    let plan;
    if (command.type === 'reserve') {
        plan = (0, productionPolicy_plan_1.analyzePlan)(current, command.plan, undefined, pilotSkillEffects?.productionSpeedBonusBps ?? 0);
        if (!plan.ok)
            return failure(plan.code);
    }
    const fingerprint = commandFingerprint(command, plan?.ok ? plan.plan : undefined, pilotSkillEffects, command.type === 'reserve' ? productionPolicy_types_1.MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION : undefined);
    if (fingerprint.length > productionPolicy_types_1.MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH)
        return failure('INVALID_COMMAND');
    if (command.expectedRevision !== current.revision)
        return failure('STALE_REVISION');
    if (current.operations.length >= productionPolicy_types_1.MAX_PRODUCTION_OPERATIONS)
        return failure('OPERATION_LOG_FULL');
    if (command.type === 'reserve') {
        if (!plan?.ok)
            return failure('INVALID_PLAN');
        return reserveJob(current, command, plan, fingerprint, pilotSkillEffects?.productionSpeedBonusBps ?? 0);
    }
    return applyJobCommand(current, command, fingerprint);
};
exports.transitionMmoommProductionJob = transitionMmoommProductionJob;
//# sourceMappingURL=productionPolicy.transitions.js.map