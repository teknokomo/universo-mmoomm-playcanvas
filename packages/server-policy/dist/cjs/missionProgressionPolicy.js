"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.transitionMmoommMissionProgression = exports.createMmoommMissionProgressionState = exports.mmoommMissionProgressionCommandSchema = exports.mmoommMissionProgressionStateSchema = exports.mmoommMissionVerifiedHostEventSchema = exports.mmoommMissionDefinitionSchema = exports.mmoommMissionRepeatabilitySchema = exports.mmoommMissionRewardSchema = exports.mmoommMissionObjectiveSchema = exports.mmoommMissionEligibilityContextSchema = exports.mmoommMissionEligibilitySchema = exports.mmoommMissionOwnerScopeSchema = exports.MAX_MMOOMM_MISSION_STATE_JSON_CHARS = exports.MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS = exports.MAX_MMOOMM_MISSION_EVENT_FINGERPRINT_CHARS = exports.MAX_MMOOMM_MISSION_JSON_CHARS = exports.MAX_MMOOMM_MISSION_COOLDOWN_MS = exports.MAX_MMOOMM_MISSION_DURATION_MS = exports.MAX_MMOOMM_MISSION_EVENT_QUANTITY = exports.MAX_MMOOMM_MISSION_TOTAL_OBJECTIVE_COUNT = exports.MAX_MMOOMM_MISSION_OBJECTIVE_COUNT = exports.MAX_MMOOMM_MISSION_ATTEMPTS = exports.MAX_MMOOMM_MISSION_OPERATIONS = exports.MAX_MMOOMM_MISSION_EVENTS = exports.MAX_MMOOMM_MISSION_COMPLETED_PREREQUISITES = exports.MAX_MMOOMM_MISSION_PREREQUISITES = exports.MAX_MMOOMM_MISSION_OBJECTIVES = void 0;
const z = __importStar(require("zod"));
/** Pure mission schemas and deterministic transitions; persistence and authentication remain host responsibilities. */
exports.MAX_MMOOMM_MISSION_OBJECTIVES = 16;
exports.MAX_MMOOMM_MISSION_PREREQUISITES = 32;
exports.MAX_MMOOMM_MISSION_COMPLETED_PREREQUISITES = 128;
exports.MAX_MMOOMM_MISSION_EVENTS = 64;
exports.MAX_MMOOMM_MISSION_OPERATIONS = 128;
exports.MAX_MMOOMM_MISSION_ATTEMPTS = 64;
exports.MAX_MMOOMM_MISSION_OBJECTIVE_COUNT = 1_000_000;
exports.MAX_MMOOMM_MISSION_TOTAL_OBJECTIVE_COUNT = 8_000_000;
exports.MAX_MMOOMM_MISSION_EVENT_QUANTITY = 10_000;
exports.MAX_MMOOMM_MISSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
exports.MAX_MMOOMM_MISSION_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
exports.MAX_MMOOMM_MISSION_JSON_CHARS = 16_384;
exports.MAX_MMOOMM_MISSION_EVENT_FINGERPRINT_CHARS = 4_096;
exports.MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS = 32_768;
exports.MAX_MMOOMM_MISSION_STATE_JSON_CHARS = 2_500_000;
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
const uuidV7Schema = z.uuidv7();
const userIdSchema = z.uuid();
const timestampSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER);
const versionSchema = z.number().int().min(1).max(100_000);
const attemptSchema = z.number().int().min(1).max(exports.MAX_MMOOMM_MISSION_ATTEMPTS);
const objectiveCountSchema = z.number().int().min(1).max(exports.MAX_MMOOMM_MISSION_OBJECTIVE_COUNT);
const missionTerminalStatusSchema = z.enum(['declined', 'abandoned', 'expired', 'reward_claimed']);
const missionStatusSchema = z.enum(['available', 'accepted', 'completed', 'reward_claimed', 'declined', 'abandoned', 'expired']);
exports.mmoommMissionOwnerScopeSchema = z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('system') }),
    z.strictObject({ type: z.literal('organization'), organizationId: uuidV7Schema })
]);
exports.mmoommMissionEligibilitySchema = z
    .strictObject({
    minimumCharacterLevel: z.number().int().min(1).max(1_000),
    requiredCompletedMissionIds: z.array(uuidV7Schema).max(exports.MAX_MMOOMM_MISSION_PREREQUISITES)
})
    .superRefine((eligibility, context) => {
    if (new Set(eligibility.requiredCompletedMissionIds).size !== eligibility.requiredCompletedMissionIds.length) {
        context.addIssue({ code: 'custom', path: ['requiredCompletedMissionIds'], message: 'Duplicate prerequisite mission ID.' });
    }
});
exports.mmoommMissionEligibilityContextSchema = z
    .strictObject({
    characterLevel: z.number().int().min(1).max(1_000),
    completedMissionIds: z.array(uuidV7Schema).max(exports.MAX_MMOOMM_MISSION_COMPLETED_PREREQUISITES)
})
    .superRefine((eligibility, context) => {
    if (new Set(eligibility.completedMissionIds).size !== eligibility.completedMissionIds.length) {
        context.addIssue({ code: 'custom', path: ['completedMissionIds'], message: 'Duplicate completed mission ID.' });
    }
});
const missionObjectiveBase = {
    objectiveId: uuidV7Schema,
    targetCount: objectiveCountSchema
};
/** Strict objective contract used by versioned mission definitions. */
exports.mmoommMissionObjectiveSchema = z.discriminatedUnion('type', [
    z.strictObject({
        ...missionObjectiveBase,
        type: z.literal('npc_defeated'),
        npcDefinitionId: uuidV7Schema
    }),
    z.strictObject({
        ...missionObjectiveBase,
        type: z.literal('item_delivered'),
        itemDefinitionId: uuidV7Schema
    }),
    z.strictObject({
        ...missionObjectiveBase,
        type: z.literal('location_discovered'),
        targetCount: z.literal(1),
        locationId: uuidV7Schema
    }),
    z.strictObject({
        ...missionObjectiveBase,
        type: z.literal('gate_transfer_arrived'),
        targetCount: z.literal(1),
        destinationWorldId: uuidV7Schema
    }),
    z.strictObject({
        ...missionObjectiveBase,
        type: z.literal('trade_settled'),
        marketId: uuidV7Schema
    })
]);
exports.mmoommMissionRewardSchema = z
    .strictObject({
    experience: z.number().int().min(0).max(1_000_000),
    currencies: z
        .array(z.strictObject({
        currencyCode: z
            .string()
            .min(1)
            .max(32)
            .regex(/^[A-Z][A-Z0-9_]{0,31}$/u),
        amount: z.number().int().min(0).max(1_000_000)
    }))
        .max(8),
    items: z
        .array(z.strictObject({
        itemDefinitionId: uuidV7Schema,
        quantity: z.number().int().min(1).max(1_000)
    }))
        .max(16)
})
    .superRefine((reward, context) => {
    if (new Set(reward.currencies.map((entry) => entry.currencyCode)).size !== reward.currencies.length) {
        context.addIssue({ code: 'custom', path: ['currencies'], message: 'Duplicate reward currency.' });
    }
    if (new Set(reward.items.map((entry) => entry.itemDefinitionId)).size !== reward.items.length) {
        context.addIssue({ code: 'custom', path: ['items'], message: 'Duplicate reward item.' });
    }
    const currencyTotal = reward.currencies.reduce((total, entry) => total + entry.amount, 0);
    const itemTotal = reward.items.reduce((total, entry) => total + entry.quantity, 0);
    if (!Number.isSafeInteger(currencyTotal) || currencyTotal > 8_000_000) {
        context.addIssue({ code: 'custom', path: ['currencies'], message: 'Aggregate currency reward exceeds its bound.' });
    }
    if (!Number.isSafeInteger(itemTotal) || itemTotal > 16_000) {
        context.addIssue({ code: 'custom', path: ['items'], message: 'Aggregate item reward exceeds its bound.' });
    }
});
exports.mmoommMissionRepeatabilitySchema = z.discriminatedUnion('mode', [
    z.strictObject({ mode: z.literal('once') }),
    z.strictObject({
        mode: z.literal('repeatable'),
        cooldownMs: z.number().int().min(0).max(exports.MAX_MMOOMM_MISSION_COOLDOWN_MS),
        reofferAfter: z.array(missionTerminalStatusSchema).max(4)
    })
]);
/** Strict, bounded, versioned mission definition contract. */
exports.mmoommMissionDefinitionSchema = z
    .strictObject({
    missionId: uuidV7Schema,
    version: versionSchema,
    ownerScope: exports.mmoommMissionOwnerScopeSchema,
    eligibility: exports.mmoommMissionEligibilitySchema,
    objectives: z.array(exports.mmoommMissionObjectiveSchema).min(1).max(exports.MAX_MMOOMM_MISSION_OBJECTIVES),
    deadlineMs: z.number().int().min(1).max(exports.MAX_MMOOMM_MISSION_DURATION_MS).nullable(),
    repeatability: exports.mmoommMissionRepeatabilitySchema,
    reward: exports.mmoommMissionRewardSchema
})
    .superRefine((definition, context) => {
    const objectiveIds = definition.objectives.map((objective) => objective.objectiveId);
    if (new Set(objectiveIds).size !== objectiveIds.length) {
        context.addIssue({ code: 'custom', path: ['objectives'], message: 'Duplicate objective ID.' });
    }
    if (definition.eligibility.requiredCompletedMissionIds.includes(definition.missionId)) {
        context.addIssue({
            code: 'custom',
            path: ['eligibility', 'requiredCompletedMissionIds'],
            message: 'A mission cannot require itself.'
        });
    }
    if (definition.repeatability.mode === 'repeatable' &&
        new Set(definition.repeatability.reofferAfter).size !== definition.repeatability.reofferAfter.length) {
        context.addIssue({ code: 'custom', path: ['repeatability', 'reofferAfter'], message: 'Duplicate re-offer status.' });
    }
    const totalObjectiveCount = definition.objectives.reduce((total, objective) => total + objective.targetCount, 0);
    if (!Number.isSafeInteger(totalObjectiveCount) || totalObjectiveCount > exports.MAX_MMOOMM_MISSION_TOTAL_OBJECTIVE_COUNT) {
        context.addIssue({ code: 'custom', path: ['objectives'], message: 'Aggregate objective count exceeds its bound.' });
    }
    if (jsonLength(definition) > exports.MAX_MMOOMM_MISSION_JSON_CHARS) {
        context.addIssue({ code: 'custom', message: 'Mission definition exceeds its JSON size bound.' });
    }
});
const verifiedHostEventBase = {
    eventId: uuidV7Schema,
    missionId: uuidV7Schema,
    missionVersion: versionSchema,
    ownerScope: exports.mmoommMissionOwnerScopeSchema,
    subjectUserId: userIdSchema,
    attempt: attemptSchema,
    occurredAtMs: timestampSchema,
    verification: z.strictObject({
        status: z.literal('verified'),
        source: z.literal('authoritative_host'),
        verifiedAtMs: timestampSchema
    })
};
/**
 * A host event is an assertion from the trusted host boundary after it has verified gameplay.
 * This policy checks its strict shape and scope; it does not authenticate the host or accept client claims.
 */
exports.mmoommMissionVerifiedHostEventSchema = z
    .discriminatedUnion('type', [
    z.strictObject({
        ...verifiedHostEventBase,
        type: z.literal('npc_defeated'),
        npcDefinitionId: uuidV7Schema,
        quantity: z.number().int().min(1).max(exports.MAX_MMOOMM_MISSION_EVENT_QUANTITY)
    }),
    z.strictObject({
        ...verifiedHostEventBase,
        type: z.literal('item_delivered'),
        itemDefinitionId: uuidV7Schema,
        quantity: z.number().int().min(1).max(exports.MAX_MMOOMM_MISSION_EVENT_QUANTITY)
    }),
    z.strictObject({
        ...verifiedHostEventBase,
        type: z.literal('location_discovered'),
        locationId: uuidV7Schema
    }),
    z.strictObject({
        ...verifiedHostEventBase,
        type: z.literal('gate_transfer_arrived'),
        destinationWorldId: uuidV7Schema,
        transferId: uuidV7Schema
    }),
    z.strictObject({
        ...verifiedHostEventBase,
        type: z.literal('trade_settled'),
        marketId: uuidV7Schema,
        tradeId: uuidV7Schema
    })
])
    .superRefine((event, context) => {
    if (event.verification.verifiedAtMs < event.occurredAtMs) {
        context.addIssue({
            code: 'custom',
            path: ['verification', 'verifiedAtMs'],
            message: 'Host verification cannot precede the event.'
        });
    }
    if (jsonLength(event) > exports.MAX_MMOOMM_MISSION_JSON_CHARS) {
        context.addIssue({ code: 'custom', message: 'Verified host event exceeds its JSON size bound.' });
    }
});
const missionCounterSchema = z.strictObject({
    objectiveId: uuidV7Schema,
    count: z.number().int().min(0).max(exports.MAX_MMOOMM_MISSION_OBJECTIVE_COUNT)
});
const missionEventRecordSchema = z.strictObject({
    eventId: uuidV7Schema,
    fingerprint: z.string().min(1).max(exports.MAX_MMOOMM_MISSION_EVENT_FINGERPRINT_CHARS),
    attempt: attemptSchema,
    occurredAtMs: timestampSchema
});
const missionOperationRecordSchema = z.strictObject({
    operationId: uuidV7Schema,
    requestFingerprint: z.string().min(1).max(exports.MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS),
    revision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
    attempt: attemptSchema
});
/** Strict persisted snapshot shape with bounded event and operation ledgers. */
exports.mmoommMissionProgressionStateSchema = z
    .strictObject({
    missionId: uuidV7Schema,
    missionVersion: versionSchema,
    ownerScope: exports.mmoommMissionOwnerScopeSchema,
    subjectUserId: userIdSchema,
    revision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
    attempt: attemptSchema,
    status: missionStatusSchema,
    counters: z.array(missionCounterSchema).max(exports.MAX_MMOOMM_MISSION_OBJECTIVES),
    offeredAtMs: timestampSchema,
    acceptedAtMs: timestampSchema.nullable(),
    deadlineAtMs: timestampSchema.nullable(),
    completedAtMs: timestampSchema.nullable(),
    rewardClaimedAtMs: timestampSchema.nullable(),
    terminalAtMs: timestampSchema.nullable(),
    reofferAtMs: timestampSchema.nullable(),
    lastProgressEventAtMs: timestampSchema.nullable(),
    lastTransitionAtMs: timestampSchema,
    events: z.array(missionEventRecordSchema).max(exports.MAX_MMOOMM_MISSION_EVENTS),
    operations: z.array(missionOperationRecordSchema).min(1).max(exports.MAX_MMOOMM_MISSION_OPERATIONS)
})
    .superRefine((state, context) => {
    const counterIds = state.counters.map((counter) => counter.objectiveId);
    if (new Set(counterIds).size !== counterIds.length ||
        counterIds.some((objectiveId, index) => {
            const previous = counterIds[index - 1];
            return previous !== undefined && previous > objectiveId;
        })) {
        context.addIssue({ code: 'custom', path: ['counters'], message: 'Mission counters must be unique and sorted.' });
    }
    if (state.events.some((event) => event.attempt > state.attempt)) {
        context.addIssue({ code: 'custom', path: ['events'], message: 'Event history refers to a future attempt.' });
    }
    if (new Set(state.events.map((event) => event.eventId)).size !== state.events.length) {
        context.addIssue({ code: 'custom', path: ['events'], message: 'Duplicate event ID.' });
    }
    if (new Set(state.operations.map((operation) => operation.operationId)).size !== state.operations.length) {
        context.addIssue({ code: 'custom', path: ['operations'], message: 'Duplicate operation ID.' });
    }
    if (state.operations.length !== state.revision + 1 ||
        state.operations.some((operation, index) => {
            const previous = state.operations[index - 1];
            return (operation.revision !== index ||
                operation.attempt > state.attempt ||
                (previous !== undefined && (operation.attempt < previous.attempt || operation.attempt > previous.attempt + 1)));
        })) {
        context.addIssue({ code: 'custom', path: ['operations'], message: 'Operation history and revision are inconsistent.' });
    }
    if (state.operations[0]?.revision !== 0 || state.operations[0]?.attempt !== 1 || state.lastTransitionAtMs < state.offeredAtMs) {
        context.addIssue({ code: 'custom', path: ['operations'], message: 'Initial mission operation is invalid.' });
    }
    const noAcceptance = state.acceptedAtMs === null && state.deadlineAtMs === null;
    const noCompletion = state.completedAtMs === null;
    const noClaim = state.rewardClaimedAtMs === null;
    const noTerminal = state.terminalAtMs === null && state.reofferAtMs === null;
    const countersAreZero = state.counters.every((counter) => counter.count === 0);
    const statusIsConsistent = (() => {
        switch (state.status) {
            case 'available':
                return noAcceptance && noCompletion && noClaim && noTerminal && countersAreZero && state.lastProgressEventAtMs === null;
            case 'accepted':
                return state.acceptedAtMs !== null && noCompletion && noClaim && noTerminal;
            case 'completed':
                return state.acceptedAtMs !== null && state.completedAtMs !== null && noClaim && noTerminal;
            case 'reward_claimed':
                return (state.acceptedAtMs !== null &&
                    state.completedAtMs !== null &&
                    state.rewardClaimedAtMs !== null &&
                    state.terminalAtMs === state.rewardClaimedAtMs);
            case 'declined':
                return (noAcceptance &&
                    noCompletion &&
                    noClaim &&
                    state.terminalAtMs !== null &&
                    countersAreZero &&
                    state.lastProgressEventAtMs === null);
            case 'abandoned':
            case 'expired':
                return state.acceptedAtMs !== null && noCompletion && noClaim && state.terminalAtMs !== null;
        }
    })();
    if (!statusIsConsistent) {
        context.addIssue({ code: 'custom', path: ['status'], message: 'Mission status fields are inconsistent.' });
    }
    if (state.terminalAtMs !== null && state.terminalAtMs < state.offeredAtMs) {
        context.addIssue({ code: 'custom', path: ['terminalAtMs'], message: 'Terminal time precedes the offer.' });
    }
    if (state.acceptedAtMs !== null && state.acceptedAtMs < state.offeredAtMs) {
        context.addIssue({ code: 'custom', path: ['acceptedAtMs'], message: 'Acceptance precedes the offer.' });
    }
    if (state.completedAtMs !== null && (state.acceptedAtMs === null || state.completedAtMs < state.acceptedAtMs)) {
        context.addIssue({ code: 'custom', path: ['completedAtMs'], message: 'Completion precedes acceptance.' });
    }
    if (state.rewardClaimedAtMs !== null && (state.completedAtMs === null || state.rewardClaimedAtMs < state.completedAtMs)) {
        context.addIssue({ code: 'custom', path: ['rewardClaimedAtMs'], message: 'Reward claim precedes completion.' });
    }
    if (state.lastProgressEventAtMs !== null &&
        (state.acceptedAtMs === null ||
            state.lastProgressEventAtMs < state.acceptedAtMs ||
            state.lastProgressEventAtMs > state.lastTransitionAtMs)) {
        context.addIssue({ code: 'custom', path: ['lastProgressEventAtMs'], message: 'Progress event precedes acceptance.' });
    }
    if (jsonLength(state) > exports.MAX_MMOOMM_MISSION_STATE_JSON_CHARS) {
        context.addIssue({ code: 'custom', message: 'Mission progression state exceeds its JSON size bound.' });
    }
});
const commandBase = {
    operationId: uuidV7Schema,
    missionId: uuidV7Schema,
    missionVersion: versionSchema,
    ownerScope: exports.mmoommMissionOwnerScopeSchema,
    subjectUserId: userIdSchema,
    expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
    nowMs: timestampSchema
};
/** Strict transition command contract accepted by the mission policy. */
exports.mmoommMissionProgressionCommandSchema = z.discriminatedUnion('type', [
    z.strictObject({ ...commandBase, type: z.literal('accept'), eligibility: exports.mmoommMissionEligibilityContextSchema }),
    z.strictObject({ ...commandBase, type: z.literal('decline') }),
    z.strictObject({ ...commandBase, type: z.literal('abandon') }),
    z.strictObject({ ...commandBase, type: z.literal('expire') }),
    z.strictObject({ ...commandBase, type: z.literal('progress'), event: exports.mmoommMissionVerifiedHostEventSchema }),
    z.strictObject({ ...commandBase, type: z.literal('claim_reward') }),
    z.strictObject({ ...commandBase, type: z.literal('reoffer'), eligibility: exports.mmoommMissionEligibilityContextSchema })
]);
const EMPTY_HOST_INTENTS = Object.freeze([]);
const failure = (code) => Object.freeze({ ok: false, code, hostIntents: EMPTY_HOST_INTENTS });
const initializationFailure = (code) => Object.freeze({ ok: false, code, hostIntents: EMPTY_HOST_INTENTS });
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const jsonLength = (value) => {
    try {
        const serialized = JSON.stringify(value);
        return typeof serialized === 'string' ? serialized.length : MAX_SAFE_INTEGER;
    }
    catch {
        return MAX_SAFE_INTEGER;
    }
};
const canonicalize = (value) => {
    if (Array.isArray(value))
        return value.map(canonicalize);
    if (!isRecord(value))
        return value;
    return Object.fromEntries(Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])]));
};
const canonicalJson = (value) => JSON.stringify(canonicalize(value)) ?? '';
const freezeDeep = (value) => {
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
        for (const child of Object.values(value))
            freezeDeep(child);
        Object.freeze(value);
    }
    return value;
};
const ownerScopesMatch = (left, right) => left.type === right.type && (left.type === 'system' || (right.type === 'organization' && left.organizationId === right.organizationId));
const isEligible = (definition, eligibility) => {
    if (eligibility.characterLevel < definition.eligibility.minimumCharacterLevel)
        return false;
    const completed = new Set(eligibility.completedMissionIds);
    return definition.eligibility.requiredCompletedMissionIds.every((missionId) => completed.has(missionId));
};
const addTime = (timestamp, durationMs) => {
    const result = timestamp + durationMs;
    return Number.isSafeInteger(result) && result <= MAX_SAFE_INTEGER ? result : null;
};
const zeroCounters = (definition) => definition.objectives
    .map((objective) => ({ objectiveId: objective.objectiveId, count: 0 }))
    .sort((left, right) => (left.objectiveId < right.objectiveId ? -1 : left.objectiveId > right.objectiveId ? 1 : 0));
const terminalReofferTime = (definition, status, terminalAtMs) => {
    if (definition.repeatability.mode !== 'repeatable' || !definition.repeatability.reofferAfter.includes(status)) {
        return { ok: true, atMs: null };
    }
    const atMs = addTime(terminalAtMs, definition.repeatability.cooldownMs);
    return atMs === null ? { ok: false } : { ok: true, atMs };
};
const validateStateForDefinition = (definition, state) => {
    if (state.missionId !== definition.missionId)
        return 'MISSION_ID_MISMATCH';
    if (state.missionVersion !== definition.version)
        return 'MISSION_VERSION_MISMATCH';
    if (!ownerScopesMatch(state.ownerScope, definition.ownerScope))
        return 'OWNER_SCOPE_MISMATCH';
    const expectedCounters = zeroCounters(definition).map((counter) => counter.objectiveId);
    if (state.counters.length !== expectedCounters.length ||
        state.counters.some((counter, index) => counter.objectiveId !== expectedCounters[index])) {
        return 'INVALID_STATE';
    }
    const objectiveById = new Map(definition.objectives.map((objective) => [objective.objectiveId, objective]));
    if (state.counters.some((counter) => counter.count > (objectiveById.get(counter.objectiveId)?.targetCount ?? -1))) {
        return 'INVALID_STATE';
    }
    const isComplete = state.counters.every((counter) => {
        const objective = objectiveById.get(counter.objectiveId);
        return objective !== undefined && counter.count >= objective.targetCount;
    });
    if (((state.status === 'completed' || state.status === 'reward_claimed') && !isComplete) ||
        ((state.status === 'available' ||
            state.status === 'accepted' ||
            state.status === 'declined' ||
            state.status === 'abandoned' ||
            state.status === 'expired') &&
            isComplete)) {
        return 'INVALID_STATE';
    }
    if (state.acceptedAtMs !== null) {
        const expectedDeadline = definition.deadlineMs === null ? null : addTime(state.acceptedAtMs, definition.deadlineMs);
        if ((definition.deadlineMs !== null && expectedDeadline === null) || state.deadlineAtMs !== expectedDeadline) {
            return 'INVALID_STATE';
        }
    }
    if (state.status === 'expired') {
        if (state.deadlineAtMs === null || state.terminalAtMs === null || state.terminalAtMs <= state.deadlineAtMs) {
            return 'INVALID_STATE';
        }
    }
    if (state.status === 'abandoned' &&
        state.deadlineAtMs !== null &&
        state.terminalAtMs !== null &&
        state.terminalAtMs > state.deadlineAtMs) {
        return 'INVALID_STATE';
    }
    if ((state.status === 'completed' || state.status === 'reward_claimed') &&
        state.deadlineAtMs !== null &&
        state.completedAtMs !== null &&
        state.completedAtMs > state.deadlineAtMs) {
        return 'INVALID_STATE';
    }
    if (state.terminalAtMs !== null) {
        if (state.status !== 'declined' && state.status !== 'abandoned' && state.status !== 'expired' && state.status !== 'reward_claimed') {
            return 'INVALID_STATE';
        }
        const expectedReoffer = terminalReofferTime(definition, state.status, state.terminalAtMs);
        if (!expectedReoffer.ok || state.reofferAtMs !== expectedReoffer.atMs)
            return 'INVALID_STATE';
    }
    else if (state.reofferAtMs !== null) {
        return 'INVALID_STATE';
    }
    return null;
};
const initializationInputSchema = z.strictObject({
    operationId: uuidV7Schema,
    definition: z.unknown(),
    ownerScope: exports.mmoommMissionOwnerScopeSchema,
    subjectUserId: userIdSchema,
    nowMs: timestampSchema,
    eligibility: z.unknown()
});
/**
 * Creates an eligible mission offer. The host persists the returned state using the creation intent.
 * The host must resolve identity and eligibility; this policy performs neither authentication nor persistence.
 */
const createMmoommMissionProgressionState = (input) => {
    const parsedInput = initializationInputSchema.safeParse(input);
    if (!parsedInput.success)
        return initializationFailure('INVALID_COMMAND');
    const parsedDefinition = exports.mmoommMissionDefinitionSchema.safeParse(parsedInput.data.definition);
    if (!parsedDefinition.success)
        return initializationFailure('INVALID_DEFINITION');
    const parsedEligibility = exports.mmoommMissionEligibilityContextSchema.safeParse(parsedInput.data.eligibility);
    if (!parsedEligibility.success)
        return initializationFailure('INVALID_ELIGIBILITY_CONTEXT');
    const definition = parsedDefinition.data;
    const value = parsedInput.data;
    if (!ownerScopesMatch(value.ownerScope, definition.ownerScope)) {
        return initializationFailure('OWNER_SCOPE_MISMATCH');
    }
    if (!isEligible(definition, parsedEligibility.data)) {
        return initializationFailure('MISSION_NOT_ELIGIBLE');
    }
    const requestFingerprint = canonicalJson({
        action: 'create',
        operationId: value.operationId,
        definition,
        ownerScope: value.ownerScope,
        subjectUserId: value.subjectUserId,
        nowMs: value.nowMs,
        eligibility: parsedEligibility.data
    });
    if (requestFingerprint.length > exports.MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS) {
        return initializationFailure('INVALID_DEFINITION');
    }
    const candidate = {
        missionId: definition.missionId,
        missionVersion: definition.version,
        ownerScope: value.ownerScope,
        subjectUserId: value.subjectUserId,
        revision: 0,
        attempt: 1,
        status: 'available',
        counters: zeroCounters(definition),
        offeredAtMs: value.nowMs,
        acceptedAtMs: null,
        deadlineAtMs: null,
        completedAtMs: null,
        rewardClaimedAtMs: null,
        terminalAtMs: null,
        reofferAtMs: null,
        lastProgressEventAtMs: null,
        lastTransitionAtMs: value.nowMs,
        events: [],
        operations: [
            {
                operationId: value.operationId,
                requestFingerprint,
                revision: 0,
                attempt: 1
            }
        ]
    };
    const parsedState = exports.mmoommMissionProgressionStateSchema.safeParse(candidate);
    if (!parsedState.success)
        return initializationFailure('INVALID_STATE');
    const state = freezeDeep(parsedState.data);
    if (validateStateForDefinition(definition, state))
        return initializationFailure('INVALID_STATE');
    const hostIntent = freezeDeep({
        type: 'create_mission_progression',
        operationId: value.operationId,
        state
    });
    return freezeDeep({ ok: true, state, hostIntents: [hostIntent] });
};
exports.createMmoommMissionProgressionState = createMmoommMissionProgressionState;
const commandHasInvalidHostEvent = (input) => {
    if (!isRecord(input) || input.type !== 'progress')
        return false;
    return !exports.mmoommMissionVerifiedHostEventSchema.safeParse(input.event).success;
};
const progressionSuccess = (state, changed, replayed, hostIntents) => freezeDeep({ ok: true, state, changed, replayed, hostIntents });
const commandFingerprint = (command) => canonicalJson(command);
const isObjectiveEventMatch = (objective, event) => {
    if (objective.type === 'npc_defeated' && event.type === 'npc_defeated') {
        return objective.npcDefinitionId === event.npcDefinitionId;
    }
    if (objective.type === 'item_delivered' && event.type === 'item_delivered') {
        return objective.itemDefinitionId === event.itemDefinitionId;
    }
    if (objective.type === 'location_discovered' && event.type === 'location_discovered') {
        return objective.locationId === event.locationId;
    }
    if (objective.type === 'gate_transfer_arrived' && event.type === 'gate_transfer_arrived') {
        return objective.destinationWorldId === event.destinationWorldId;
    }
    if (objective.type === 'trade_settled' && event.type === 'trade_settled') {
        return objective.marketId === event.marketId;
    }
    return false;
};
const eventContribution = (event) => event.type === 'npc_defeated' || event.type === 'item_delivered' ? event.quantity : 1;
const commitTransition = (definition, current, command, fingerprint, patch, eventRecord, grantReward = false) => {
    if (current.revision >= MAX_SAFE_INTEGER)
        return failure('REVISION_EXHAUSTED');
    if (current.operations.length >= exports.MAX_MMOOMM_MISSION_OPERATIONS)
        return failure('OPERATION_LEDGER_FULL');
    if (eventRecord && current.events.length >= exports.MAX_MMOOMM_MISSION_EVENTS)
        return failure('EVENT_LEDGER_FULL');
    const revision = current.revision + 1;
    const operation = {
        operationId: command.operationId,
        requestFingerprint: fingerprint,
        revision,
        attempt: patch.attempt ?? current.attempt
    };
    const candidate = {
        ...current,
        ...patch,
        revision,
        lastTransitionAtMs: command.nowMs,
        events: eventRecord ? [...current.events, eventRecord] : current.events,
        operations: [...current.operations, operation]
    };
    const parsedState = exports.mmoommMissionProgressionStateSchema.safeParse(candidate);
    if (!parsedState.success)
        return failure('INVALID_STATE');
    const nextState = freezeDeep(parsedState.data);
    if (validateStateForDefinition(definition, nextState))
        return failure('INVALID_STATE');
    const hostIntents = [
        Object.freeze({
            type: 'compare_and_set_mission_progression',
            expectedRevision: current.revision,
            nextState
        })
    ];
    if (grantReward) {
        hostIntents.push(freezeDeep({
            type: 'grant_mission_reward',
            idempotencyKey: command.operationId,
            missionId: definition.missionId,
            missionVersion: definition.version,
            ownerScope: definition.ownerScope,
            subjectUserId: current.subjectUserId,
            attempt: current.attempt,
            reward: definition.reward
        }));
    }
    return progressionSuccess(nextState, true, false, Object.freeze(hostIntents));
};
const appendNoopOperation = (definition, current, command, fingerprint) => commitTransition(definition, current, command, fingerprint, {});
const checkCommandIdentity = (definition, state, command) => {
    if (command.missionId !== definition.missionId || command.missionId !== state.missionId)
        return 'MISSION_ID_MISMATCH';
    if (command.missionVersion !== definition.version || command.missionVersion !== state.missionVersion) {
        return 'MISSION_VERSION_MISMATCH';
    }
    if (!ownerScopesMatch(command.ownerScope, definition.ownerScope) || !ownerScopesMatch(command.ownerScope, state.ownerScope)) {
        return 'OWNER_SCOPE_MISMATCH';
    }
    if (command.subjectUserId !== state.subjectUserId)
        return 'SUBJECT_MISMATCH';
    return null;
};
const terminalPatch = (definition, status, nowMs) => {
    const reoffer = terminalReofferTime(definition, status, nowMs);
    if (!reoffer.ok)
        return null;
    return { status, terminalAtMs: nowMs, reofferAtMs: reoffer.atMs };
};
/**
 * Applies one versioned mission operation to a host-owned snapshot.
 * The host must persist each compare-and-set intent atomically and dispatch reward grants through an outbox keyed by the supplied idempotency key.
 */
const transitionMmoommMissionProgression = (definitionInput, stateInput, commandInput) => {
    const parsedDefinition = exports.mmoommMissionDefinitionSchema.safeParse(definitionInput);
    if (!parsedDefinition.success)
        return failure('INVALID_DEFINITION');
    const parsedState = exports.mmoommMissionProgressionStateSchema.safeParse(stateInput);
    if (!parsedState.success)
        return failure('INVALID_STATE');
    if (commandHasInvalidHostEvent(commandInput))
        return failure('INVALID_VERIFIED_HOST_EVENT');
    const parsedCommand = exports.mmoommMissionProgressionCommandSchema.safeParse(commandInput);
    if (!parsedCommand.success)
        return failure('INVALID_COMMAND');
    const definition = parsedDefinition.data;
    const current = freezeDeep(parsedState.data);
    const command = parsedCommand.data;
    const stateError = validateStateForDefinition(definition, current);
    if (stateError)
        return failure(stateError);
    const identityError = checkCommandIdentity(definition, current, command);
    if (identityError)
        return failure(identityError);
    const fingerprint = commandFingerprint(command);
    if (fingerprint.length > exports.MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS)
        return failure('INVALID_COMMAND');
    const existingOperation = current.operations.find((operation) => operation.operationId === command.operationId);
    if (existingOperation) {
        if (existingOperation.requestFingerprint !== fingerprint)
            return failure('OPERATION_ID_CONFLICT');
        return progressionSuccess(current, false, true, EMPTY_HOST_INTENTS);
    }
    if (command.expectedRevision !== current.revision)
        return failure('STALE_REVISION');
    if (command.nowMs < current.lastTransitionAtMs)
        return failure('TIMESTAMP_OUT_OF_ORDER');
    if (command.type === 'accept') {
        if (current.status !== 'available')
            return failure('INVALID_TRANSITION');
        if (!isEligible(definition, command.eligibility))
            return failure('MISSION_NOT_ELIGIBLE');
        const deadlineAtMs = definition.deadlineMs === null ? null : addTime(command.nowMs, definition.deadlineMs);
        if (definition.deadlineMs !== null && deadlineAtMs === null)
            return failure('TIME_OVERFLOW');
        return commitTransition(definition, current, command, fingerprint, {
            status: 'accepted',
            acceptedAtMs: command.nowMs,
            deadlineAtMs
        });
    }
    if (command.type === 'decline') {
        if (current.status !== 'available')
            return failure('INVALID_TRANSITION');
        const patch = terminalPatch(definition, 'declined', command.nowMs);
        if (!patch)
            return failure('TIME_OVERFLOW');
        return commitTransition(definition, current, command, fingerprint, patch);
    }
    if (command.type === 'abandon') {
        if (current.status !== 'accepted')
            return failure('INVALID_TRANSITION');
        if (current.deadlineAtMs !== null && command.nowMs > current.deadlineAtMs) {
            return failure('MISSION_DEADLINE_EXCEEDED');
        }
        const patch = terminalPatch(definition, 'abandoned', command.nowMs);
        if (!patch)
            return failure('TIME_OVERFLOW');
        return commitTransition(definition, current, command, fingerprint, patch);
    }
    if (command.type === 'expire') {
        if (current.status !== 'accepted')
            return failure('INVALID_TRANSITION');
        if (current.deadlineAtMs === null)
            return failure('DEADLINE_NOT_CONFIGURED');
        if (command.nowMs <= current.deadlineAtMs)
            return failure('DEADLINE_NOT_REACHED');
        const patch = terminalPatch(definition, 'expired', command.nowMs);
        if (!patch)
            return failure('TIME_OVERFLOW');
        return commitTransition(definition, current, command, fingerprint, patch);
    }
    if (command.type === 'progress') {
        const event = command.event;
        if (event.missionId !== definition.missionId || event.missionId !== current.missionId) {
            return failure('MISSION_ID_MISMATCH');
        }
        if (event.missionVersion !== definition.version || event.missionVersion !== current.missionVersion) {
            return failure('MISSION_VERSION_MISMATCH');
        }
        if (!ownerScopesMatch(event.ownerScope, definition.ownerScope) || !ownerScopesMatch(event.ownerScope, current.ownerScope)) {
            return failure('OWNER_SCOPE_MISMATCH');
        }
        if (event.subjectUserId !== current.subjectUserId)
            return failure('SUBJECT_MISMATCH');
        const eventFingerprint = canonicalJson(event);
        if (eventFingerprint.length > exports.MAX_MMOOMM_MISSION_EVENT_FINGERPRINT_CHARS) {
            return failure('INVALID_VERIFIED_HOST_EVENT');
        }
        const existingEvent = current.events.find((record) => record.eventId === event.eventId);
        if (existingEvent) {
            if (existingEvent.fingerprint !== eventFingerprint)
                return failure('EVENT_ID_CONFLICT');
            return appendNoopOperation(definition, current, command, fingerprint);
        }
        if (current.status !== 'accepted' || current.acceptedAtMs === null)
            return failure('INVALID_TRANSITION');
        if (event.attempt !== current.attempt)
            return failure('MISSION_ATTEMPT_MISMATCH');
        if (event.verification.verifiedAtMs > command.nowMs)
            return failure('EVENT_NOT_YET_VERIFIED');
        if (event.occurredAtMs < current.acceptedAtMs)
            return failure('EVENT_TIMESTAMP_INVALID');
        if (current.deadlineAtMs !== null && event.occurredAtMs > current.deadlineAtMs) {
            return failure('MISSION_DEADLINE_EXCEEDED');
        }
        if (current.lastProgressEventAtMs !== null && event.occurredAtMs < current.lastProgressEventAtMs) {
            return failure('EVENT_TIMESTAMP_OUT_OF_ORDER');
        }
        const matchingObjectives = definition.objectives.filter((objective) => isObjectiveEventMatch(objective, event));
        if (matchingObjectives.length === 0)
            return failure('OBJECTIVE_EVENT_UNMATCHED');
        const contribution = eventContribution(event);
        const counters = current.counters.map((counter) => {
            const objective = matchingObjectives.find((candidate) => candidate.objectiveId === counter.objectiveId);
            if (!objective)
                return counter;
            return {
                objectiveId: counter.objectiveId,
                count: Math.min(objective.targetCount, counter.count + contribution)
            };
        });
        const objectiveById = new Map(definition.objectives.map((objective) => [objective.objectiveId, objective]));
        const completed = counters.every((counter) => {
            const objective = objectiveById.get(counter.objectiveId);
            return objective !== undefined && counter.count >= objective.targetCount;
        });
        const eventRecord = {
            eventId: event.eventId,
            fingerprint: eventFingerprint,
            attempt: event.attempt,
            occurredAtMs: event.occurredAtMs
        };
        return commitTransition(definition, current, command, fingerprint, {
            counters,
            status: completed ? 'completed' : 'accepted',
            completedAtMs: completed ? event.occurredAtMs : null,
            lastProgressEventAtMs: event.occurredAtMs
        }, eventRecord);
    }
    if (command.type === 'claim_reward') {
        if (current.status === 'reward_claimed')
            return failure('REWARD_ALREADY_CLAIMED');
        if (current.status !== 'completed')
            return failure('INVALID_TRANSITION');
        const patch = terminalPatch(definition, 'reward_claimed', command.nowMs);
        if (!patch)
            return failure('TIME_OVERFLOW');
        return commitTransition(definition, current, command, fingerprint, { ...patch, rewardClaimedAtMs: command.nowMs }, undefined, true);
    }
    if (command.type === 'reoffer') {
        if (current.status !== 'declined' &&
            current.status !== 'abandoned' &&
            current.status !== 'expired' &&
            current.status !== 'reward_claimed') {
            return failure('REOFFER_NOT_ALLOWED');
        }
        if (definition.repeatability.mode !== 'repeatable' || !definition.repeatability.reofferAfter.includes(current.status)) {
            return failure('REOFFER_NOT_ALLOWED');
        }
        if (current.reofferAtMs === null)
            return failure('REOFFER_NOT_ALLOWED');
        if (command.nowMs < current.reofferAtMs)
            return failure('COOLDOWN_ACTIVE');
        if (current.attempt >= exports.MAX_MMOOMM_MISSION_ATTEMPTS)
            return failure('ATTEMPT_LIMIT_REACHED');
        if (!isEligible(definition, command.eligibility))
            return failure('MISSION_NOT_ELIGIBLE');
        return commitTransition(definition, current, command, fingerprint, {
            attempt: current.attempt + 1,
            status: 'available',
            counters: zeroCounters(definition),
            offeredAtMs: command.nowMs,
            acceptedAtMs: null,
            deadlineAtMs: null,
            completedAtMs: null,
            rewardClaimedAtMs: null,
            terminalAtMs: null,
            reofferAtMs: null,
            lastProgressEventAtMs: null
        });
    }
    return failure('INVALID_COMMAND');
};
exports.transitionMmoommMissionProgression = transitionMmoommMissionProgression;
//# sourceMappingURL=missionProgressionPolicy.js.map