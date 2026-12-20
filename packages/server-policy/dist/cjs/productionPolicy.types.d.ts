export declare const MAX_PRODUCTION_RECIPES = 256;
export declare const MAX_PRODUCTION_STEPS = 128;
export declare const MAX_PRODUCTION_LINES_PER_RECIPE = 64;
export declare const MAX_PRODUCTION_DEPENDENCIES_PER_STEP = 128;
export declare const MAX_PRODUCTION_INVENTORY_ENTRIES = 4096;
export declare const MAX_PRODUCTION_JOBS = 2048;
export declare const MAX_PRODUCTION_OPERATIONS = 1024;
export declare const MAX_PRODUCTION_STATE_PLAN_STEPS = 8192;
export declare const MAX_PRODUCTION_STATE_PLAN_DEPENDENCIES = 65536;
export declare const MAX_PRODUCTION_STATE_PLAN_CHARACTERS = 4194304;
export declare const MAX_PRODUCTION_STATE_RECIPE_LINES = 65536;
export declare const MAX_PRODUCTION_STATE_RESULT_LINES = 65536;
export declare const MAX_PRODUCTION_STATE_OPERATION_FINGERPRINT_CHARACTERS = 4194304;
export declare const MAX_PRODUCTION_BATCHES = 1000000;
export declare const MAX_PRODUCTION_IDENTIFIER_LENGTH = 128;
export declare const MAX_PRODUCTION_JOB_DURATION_MS: number;
export declare const MAX_PRODUCTION_RESERVATION_WINDOW_MS: number;
export declare const MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH = 60000;
export declare const MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH = 65536;
/** Version of the recipe-DAG resource allocation and duration assumptions used for reservations. */
export declare const MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION = 1;
export type MmoommProductionQuantity = Readonly<{
    itemId: string;
    unitId: string;
    quantity: number;
}>;
export type MmoommProductionScope = Readonly<{
    ownerUserId: string;
    facilityId: string;
    worldId: string;
}>;
export type MmoommProductionRecipeSnapshot = MmoommProductionScope & Readonly<{
    recipeId: string;
    durationMsPerBatch: number;
    inputs: readonly MmoommProductionQuantity[];
    outputs: readonly MmoommProductionQuantity[];
}>;
export type MmoommProductionStep = Readonly<{
    stepId: string;
    recipeId: string;
    batches: number;
    dependsOnStepIds: readonly string[];
}>;
export type MmoommProductionPlan = Readonly<{
    steps: readonly MmoommProductionStep[];
}>;
export type MmoommProductionJobStatus = 'reserved' | 'running' | 'recovering' | 'completed' | 'cancelled';
export type MmoommProductionJob = MmoommProductionScope & Readonly<{
    jobId: string;
    status: MmoommProductionJobStatus;
    assumptionsVersion?: number;
    plan: MmoommProductionPlan;
    recipes: readonly MmoommProductionRecipeSnapshot[];
    requiredInputs: readonly MmoommProductionQuantity[];
    outputs: readonly MmoommProductionQuantity[];
    durationMs: number;
    productionSpeedBonusBps: number;
    reservedAtMs: number;
    reservationExpiresAtMs: number;
    startedAtMs?: number;
    deadlineAtMs?: number;
    recoveredAtMs?: number;
    completedAtMs?: number;
    cancelledAtMs?: number;
}>;
export type MmoommProductionOperation = Readonly<{
    operationId: string;
    requestFingerprint: string;
    jobId: string;
    revision: number;
}>;
export type MmoommProductionState = MmoommProductionScope & Readonly<{
    revision: number;
    recipes: readonly MmoommProductionRecipeSnapshot[];
    inventory: readonly MmoommProductionQuantity[];
    jobs: readonly MmoommProductionJob[];
    operations: readonly MmoommProductionOperation[];
}>;
export type MmoommProductionSnapshot = MmoommProductionScope & Readonly<{
    revision?: number;
    recipes: readonly MmoommProductionRecipeSnapshot[];
    inventory: readonly MmoommProductionQuantity[];
    jobs?: readonly MmoommProductionJob[];
    operations?: readonly MmoommProductionOperation[];
}>;
type MmoommProductionCommandBase = Readonly<{
    operationId: string;
    actorUserId: string;
    facilityId: string;
    worldId: string;
    expectedRevision: number;
    nowMs: number;
}>;
export type MmoommProductionReserveCommand = MmoommProductionCommandBase & Readonly<{
    type: 'reserve';
    jobId: string;
    plan: MmoommProductionPlan;
}>;
export type MmoommProductionJobCommand = MmoommProductionCommandBase & Readonly<{
    type: 'start' | 'complete' | 'cancel' | 'recover';
    jobId: string;
}>;
export type MmoommProductionCommand = MmoommProductionReserveCommand | MmoommProductionJobCommand;
export type MmoommProductionFailureCode = 'INVALID_STATE' | 'INVALID_COMMAND' | 'INVALID_PLAN' | 'INVALID_TIMESTAMP' | 'INVALID_TRANSITION' | 'RECIPE_SCOPE_MISMATCH' | 'JOB_SCOPE_MISMATCH' | 'OWNER_MISMATCH' | 'FACILITY_SCOPE_MISMATCH' | 'WORLD_SCOPE_MISMATCH' | 'UNIT_MISMATCH' | 'DUPLICATE_RECIPE_ID' | 'DUPLICATE_INVENTORY_ENTRY' | 'DUPLICATE_RECIPE_LINE' | 'DUPLICATE_STEP_ID' | 'DUPLICATE_DEPENDENCY' | 'DUPLICATE_JOB_ID' | 'DUPLICATE_OPERATION_ID' | 'MISSING_DEPENDENCY' | 'DEPENDENCY_CYCLE' | 'RECIPE_NOT_FOUND' | 'JOB_NOT_FOUND' | 'JOB_ID_CONFLICT' | 'OPERATION_ID_CONFLICT' | 'STALE_REVISION' | 'REVISION_EXHAUSTED' | 'OPERATION_LOG_FULL' | 'JOB_LIMIT_REACHED' | 'INSUFFICIENT_INPUT' | 'QUANTITY_OVERFLOW' | 'JOB_DURATION_OUT_OF_BOUNDS' | 'JOB_TIME_OVERFLOW' | 'TIMESTAMP_OUT_OF_ORDER' | 'JOB_RESERVATION_ACTIVE' | 'JOB_RESERVATION_EXPIRED' | 'JOB_DEADLINE_EXCEEDED' | 'JOB_NOT_READY' | 'INVENTORY_LIMIT_REACHED' | 'PLAN_TOO_LARGE' | 'FLOW_WORK_LIMIT';
export type MmoommProductionChain = Readonly<{
    plan: MmoommProductionPlan;
    orderedStepIds: readonly string[];
    requiredInputs: readonly MmoommProductionQuantity[];
    outputs: readonly MmoommProductionQuantity[];
    durationMs: number;
}>;
export type MmoommProductionChainResult = Readonly<{
    ok: true;
    chain: MmoommProductionChain;
}> | Readonly<{
    ok: false;
    code: MmoommProductionFailureCode;
}>;
export type MmoommProductionHostCommand = Readonly<{
    type: 'compare_and_set_production_state';
    expectedRevision: number;
    nextState: MmoommProductionState;
}>;
export type MmoommProductionTransitionResult = Readonly<{
    ok: true;
    state: MmoommProductionState;
    job: MmoommProductionJob;
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly MmoommProductionHostCommand[];
}> | Readonly<{
    ok: false;
    code: MmoommProductionFailureCode;
    hostCommands: readonly [];
}>;
export type ResourceKey = string;
export {};
//# sourceMappingURL=productionPolicy.types.d.ts.map