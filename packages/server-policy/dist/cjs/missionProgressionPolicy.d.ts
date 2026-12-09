import * as z from 'zod';
/** Pure mission schemas and deterministic transitions; persistence and authentication remain host responsibilities. */
export declare const MAX_MMOOMM_MISSION_OBJECTIVES = 16;
export declare const MAX_MMOOMM_MISSION_PREREQUISITES = 32;
export declare const MAX_MMOOMM_MISSION_COMPLETED_PREREQUISITES = 128;
export declare const MAX_MMOOMM_MISSION_EVENTS = 64;
export declare const MAX_MMOOMM_MISSION_OPERATIONS = 128;
export declare const MAX_MMOOMM_MISSION_ATTEMPTS = 64;
export declare const MAX_MMOOMM_MISSION_OBJECTIVE_COUNT = 1000000;
export declare const MAX_MMOOMM_MISSION_TOTAL_OBJECTIVE_COUNT = 8000000;
export declare const MAX_MMOOMM_MISSION_EVENT_QUANTITY = 10000;
export declare const MAX_MMOOMM_MISSION_DURATION_MS: number;
export declare const MAX_MMOOMM_MISSION_COOLDOWN_MS: number;
export declare const MAX_MMOOMM_MISSION_JSON_CHARS = 16384;
export declare const MAX_MMOOMM_MISSION_EVENT_FINGERPRINT_CHARS = 4096;
export declare const MAX_MMOOMM_MISSION_OPERATION_FINGERPRINT_CHARS = 32768;
export declare const MAX_MMOOMM_MISSION_STATE_JSON_CHARS = 2500000;
export declare const mmoommMissionOwnerScopeSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"system">;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"organization">;
    organizationId: z.ZodUUID;
}, z.core.$strict>], "type">;
export type MmoommMissionOwnerScope = z.infer<typeof mmoommMissionOwnerScopeSchema>;
export declare const mmoommMissionEligibilitySchema: z.ZodObject<{
    minimumCharacterLevel: z.ZodNumber;
    requiredCompletedMissionIds: z.ZodArray<z.ZodUUID>;
}, z.core.$strict>;
export declare const mmoommMissionEligibilityContextSchema: z.ZodObject<{
    characterLevel: z.ZodNumber;
    completedMissionIds: z.ZodArray<z.ZodUUID>;
}, z.core.$strict>;
export type MmoommMissionEligibilityContext = z.infer<typeof mmoommMissionEligibilityContextSchema>;
/** Strict objective contract used by versioned mission definitions. */
export declare const mmoommMissionObjectiveSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"npc_defeated">;
    npcDefinitionId: z.ZodUUID;
    objectiveId: z.ZodUUID;
    targetCount: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"item_delivered">;
    itemDefinitionId: z.ZodUUID;
    objectiveId: z.ZodUUID;
    targetCount: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"location_discovered">;
    targetCount: z.ZodLiteral<1>;
    locationId: z.ZodUUID;
    objectiveId: z.ZodUUID;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"gate_transfer_arrived">;
    targetCount: z.ZodLiteral<1>;
    destinationWorldId: z.ZodUUID;
    objectiveId: z.ZodUUID;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"trade_settled">;
    marketId: z.ZodUUID;
    objectiveId: z.ZodUUID;
    targetCount: z.ZodNumber;
}, z.core.$strict>], "type">;
export type MmoommMissionObjective = z.infer<typeof mmoommMissionObjectiveSchema>;
export declare const mmoommMissionRewardSchema: z.ZodObject<{
    experience: z.ZodNumber;
    currencies: z.ZodArray<z.ZodObject<{
        currencyCode: z.ZodString;
        amount: z.ZodNumber;
    }, z.core.$strict>>;
    items: z.ZodArray<z.ZodObject<{
        itemDefinitionId: z.ZodUUID;
        quantity: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommMissionReward = z.infer<typeof mmoommMissionRewardSchema>;
export declare const mmoommMissionRepeatabilitySchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    mode: z.ZodLiteral<"once">;
}, z.core.$strict>, z.ZodObject<{
    mode: z.ZodLiteral<"repeatable">;
    cooldownMs: z.ZodNumber;
    reofferAfter: z.ZodArray<z.ZodEnum<{
        expired: "expired";
        declined: "declined";
        abandoned: "abandoned";
        reward_claimed: "reward_claimed";
    }>>;
}, z.core.$strict>], "mode">;
export type MmoommMissionRepeatability = z.infer<typeof mmoommMissionRepeatabilitySchema>;
/** Strict, bounded, versioned mission definition contract. */
export declare const mmoommMissionDefinitionSchema: z.ZodObject<{
    missionId: z.ZodUUID;
    version: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    eligibility: z.ZodObject<{
        minimumCharacterLevel: z.ZodNumber;
        requiredCompletedMissionIds: z.ZodArray<z.ZodUUID>;
    }, z.core.$strict>;
    objectives: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"npc_defeated">;
        npcDefinitionId: z.ZodUUID;
        objectiveId: z.ZodUUID;
        targetCount: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"item_delivered">;
        itemDefinitionId: z.ZodUUID;
        objectiveId: z.ZodUUID;
        targetCount: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"location_discovered">;
        targetCount: z.ZodLiteral<1>;
        locationId: z.ZodUUID;
        objectiveId: z.ZodUUID;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"gate_transfer_arrived">;
        targetCount: z.ZodLiteral<1>;
        destinationWorldId: z.ZodUUID;
        objectiveId: z.ZodUUID;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"trade_settled">;
        marketId: z.ZodUUID;
        objectiveId: z.ZodUUID;
        targetCount: z.ZodNumber;
    }, z.core.$strict>], "type">>;
    deadlineMs: z.ZodNullable<z.ZodNumber>;
    repeatability: z.ZodDiscriminatedUnion<[z.ZodObject<{
        mode: z.ZodLiteral<"once">;
    }, z.core.$strict>, z.ZodObject<{
        mode: z.ZodLiteral<"repeatable">;
        cooldownMs: z.ZodNumber;
        reofferAfter: z.ZodArray<z.ZodEnum<{
            expired: "expired";
            declined: "declined";
            abandoned: "abandoned";
            reward_claimed: "reward_claimed";
        }>>;
    }, z.core.$strict>], "mode">;
    reward: z.ZodObject<{
        experience: z.ZodNumber;
        currencies: z.ZodArray<z.ZodObject<{
            currencyCode: z.ZodString;
            amount: z.ZodNumber;
        }, z.core.$strict>>;
        items: z.ZodArray<z.ZodObject<{
            itemDefinitionId: z.ZodUUID;
            quantity: z.ZodNumber;
        }, z.core.$strict>>;
    }, z.core.$strict>;
}, z.core.$strict>;
export type MmoommMissionDefinition = z.infer<typeof mmoommMissionDefinitionSchema>;
/**
 * A host event is an assertion from the trusted host boundary after it has verified gameplay.
 * This policy checks its strict shape and scope; it does not authenticate the host or accept client claims.
 */
export declare const mmoommMissionVerifiedHostEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"npc_defeated">;
    npcDefinitionId: z.ZodUUID;
    quantity: z.ZodNumber;
    eventId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    attempt: z.ZodNumber;
    occurredAtMs: z.ZodNumber;
    verification: z.ZodObject<{
        status: z.ZodLiteral<"verified">;
        source: z.ZodLiteral<"authoritative_host">;
        verifiedAtMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"item_delivered">;
    itemDefinitionId: z.ZodUUID;
    quantity: z.ZodNumber;
    eventId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    attempt: z.ZodNumber;
    occurredAtMs: z.ZodNumber;
    verification: z.ZodObject<{
        status: z.ZodLiteral<"verified">;
        source: z.ZodLiteral<"authoritative_host">;
        verifiedAtMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"location_discovered">;
    locationId: z.ZodUUID;
    eventId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    attempt: z.ZodNumber;
    occurredAtMs: z.ZodNumber;
    verification: z.ZodObject<{
        status: z.ZodLiteral<"verified">;
        source: z.ZodLiteral<"authoritative_host">;
        verifiedAtMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"gate_transfer_arrived">;
    destinationWorldId: z.ZodUUID;
    transferId: z.ZodUUID;
    eventId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    attempt: z.ZodNumber;
    occurredAtMs: z.ZodNumber;
    verification: z.ZodObject<{
        status: z.ZodLiteral<"verified">;
        source: z.ZodLiteral<"authoritative_host">;
        verifiedAtMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"trade_settled">;
    marketId: z.ZodUUID;
    tradeId: z.ZodUUID;
    eventId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    attempt: z.ZodNumber;
    occurredAtMs: z.ZodNumber;
    verification: z.ZodObject<{
        status: z.ZodLiteral<"verified">;
        source: z.ZodLiteral<"authoritative_host">;
        verifiedAtMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>], "type">;
export type MmoommMissionVerifiedHostEvent = z.infer<typeof mmoommMissionVerifiedHostEventSchema>;
/** Strict persisted snapshot shape with bounded event and operation ledgers. */
export declare const mmoommMissionProgressionStateSchema: z.ZodObject<{
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    revision: z.ZodNumber;
    attempt: z.ZodNumber;
    status: z.ZodEnum<{
        completed: "completed";
        accepted: "accepted";
        expired: "expired";
        declined: "declined";
        abandoned: "abandoned";
        reward_claimed: "reward_claimed";
        available: "available";
    }>;
    counters: z.ZodArray<z.ZodObject<{
        objectiveId: z.ZodUUID;
        count: z.ZodNumber;
    }, z.core.$strict>>;
    offeredAtMs: z.ZodNumber;
    acceptedAtMs: z.ZodNullable<z.ZodNumber>;
    deadlineAtMs: z.ZodNullable<z.ZodNumber>;
    completedAtMs: z.ZodNullable<z.ZodNumber>;
    rewardClaimedAtMs: z.ZodNullable<z.ZodNumber>;
    terminalAtMs: z.ZodNullable<z.ZodNumber>;
    reofferAtMs: z.ZodNullable<z.ZodNumber>;
    lastProgressEventAtMs: z.ZodNullable<z.ZodNumber>;
    lastTransitionAtMs: z.ZodNumber;
    events: z.ZodArray<z.ZodObject<{
        eventId: z.ZodUUID;
        fingerprint: z.ZodString;
        attempt: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
    }, z.core.$strict>>;
    operations: z.ZodArray<z.ZodObject<{
        operationId: z.ZodUUID;
        requestFingerprint: z.ZodString;
        revision: z.ZodNumber;
        attempt: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommMissionProgressionState = z.infer<typeof mmoommMissionProgressionStateSchema>;
/** Strict transition command contract accepted by the mission policy. */
export declare const mmoommMissionProgressionCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"accept">;
    eligibility: z.ZodObject<{
        characterLevel: z.ZodNumber;
        completedMissionIds: z.ZodArray<z.ZodUUID>;
    }, z.core.$strict>;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"decline">;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"abandon">;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"expire">;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"progress">;
    event: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"npc_defeated">;
        npcDefinitionId: z.ZodUUID;
        quantity: z.ZodNumber;
        eventId: z.ZodUUID;
        missionId: z.ZodUUID;
        missionVersion: z.ZodNumber;
        ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"system">;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"organization">;
            organizationId: z.ZodUUID;
        }, z.core.$strict>], "type">;
        subjectUserId: z.ZodUUID;
        attempt: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
        verification: z.ZodObject<{
            status: z.ZodLiteral<"verified">;
            source: z.ZodLiteral<"authoritative_host">;
            verifiedAtMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"item_delivered">;
        itemDefinitionId: z.ZodUUID;
        quantity: z.ZodNumber;
        eventId: z.ZodUUID;
        missionId: z.ZodUUID;
        missionVersion: z.ZodNumber;
        ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"system">;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"organization">;
            organizationId: z.ZodUUID;
        }, z.core.$strict>], "type">;
        subjectUserId: z.ZodUUID;
        attempt: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
        verification: z.ZodObject<{
            status: z.ZodLiteral<"verified">;
            source: z.ZodLiteral<"authoritative_host">;
            verifiedAtMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"location_discovered">;
        locationId: z.ZodUUID;
        eventId: z.ZodUUID;
        missionId: z.ZodUUID;
        missionVersion: z.ZodNumber;
        ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"system">;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"organization">;
            organizationId: z.ZodUUID;
        }, z.core.$strict>], "type">;
        subjectUserId: z.ZodUUID;
        attempt: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
        verification: z.ZodObject<{
            status: z.ZodLiteral<"verified">;
            source: z.ZodLiteral<"authoritative_host">;
            verifiedAtMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"gate_transfer_arrived">;
        destinationWorldId: z.ZodUUID;
        transferId: z.ZodUUID;
        eventId: z.ZodUUID;
        missionId: z.ZodUUID;
        missionVersion: z.ZodNumber;
        ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"system">;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"organization">;
            organizationId: z.ZodUUID;
        }, z.core.$strict>], "type">;
        subjectUserId: z.ZodUUID;
        attempt: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
        verification: z.ZodObject<{
            status: z.ZodLiteral<"verified">;
            source: z.ZodLiteral<"authoritative_host">;
            verifiedAtMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"trade_settled">;
        marketId: z.ZodUUID;
        tradeId: z.ZodUUID;
        eventId: z.ZodUUID;
        missionId: z.ZodUUID;
        missionVersion: z.ZodNumber;
        ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"system">;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"organization">;
            organizationId: z.ZodUUID;
        }, z.core.$strict>], "type">;
        subjectUserId: z.ZodUUID;
        attempt: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
        verification: z.ZodObject<{
            status: z.ZodLiteral<"verified">;
            source: z.ZodLiteral<"authoritative_host">;
            verifiedAtMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>], "type">;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"claim_reward">;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"reoffer">;
    eligibility: z.ZodObject<{
        characterLevel: z.ZodNumber;
        completedMissionIds: z.ZodArray<z.ZodUUID>;
    }, z.core.$strict>;
    operationId: z.ZodUUID;
    missionId: z.ZodUUID;
    missionVersion: z.ZodNumber;
    ownerScope: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"system">;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"organization">;
        organizationId: z.ZodUUID;
    }, z.core.$strict>], "type">;
    subjectUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>], "type">;
export type MmoommMissionProgressionCommand = z.infer<typeof mmoommMissionProgressionCommandSchema>;
export type MmoommMissionHostIntent = Readonly<{
    type: 'create_mission_progression';
    operationId: string;
    state: MmoommMissionProgressionState;
}> | Readonly<{
    type: 'compare_and_set_mission_progression';
    expectedRevision: number;
    nextState: MmoommMissionProgressionState;
}> | Readonly<{
    type: 'grant_mission_reward';
    idempotencyKey: string;
    missionId: string;
    missionVersion: number;
    ownerScope: MmoommMissionOwnerScope;
    subjectUserId: string;
    attempt: number;
    reward: MmoommMissionReward;
}>;
export type MmoommMissionProgressionFailureCode = 'INVALID_DEFINITION' | 'INVALID_STATE' | 'INVALID_COMMAND' | 'INVALID_ELIGIBILITY_CONTEXT' | 'INVALID_VERIFIED_HOST_EVENT' | 'MISSION_ID_MISMATCH' | 'MISSION_VERSION_MISMATCH' | 'OWNER_SCOPE_MISMATCH' | 'SUBJECT_MISMATCH' | 'MISSION_NOT_ELIGIBLE' | 'INVALID_TRANSITION' | 'STALE_REVISION' | 'REVISION_EXHAUSTED' | 'OPERATION_ID_CONFLICT' | 'EVENT_ID_CONFLICT' | 'MISSION_ATTEMPT_MISMATCH' | 'EVENT_NOT_YET_VERIFIED' | 'EVENT_TIMESTAMP_OUT_OF_ORDER' | 'EVENT_TIMESTAMP_INVALID' | 'OBJECTIVE_EVENT_UNMATCHED' | 'EVENT_LEDGER_FULL' | 'OPERATION_LEDGER_FULL' | 'MISSION_DEADLINE_EXCEEDED' | 'DEADLINE_NOT_REACHED' | 'DEADLINE_NOT_CONFIGURED' | 'REOFFER_NOT_ALLOWED' | 'COOLDOWN_ACTIVE' | 'ATTEMPT_LIMIT_REACHED' | 'REWARD_ALREADY_CLAIMED' | 'TIMESTAMP_OUT_OF_ORDER' | 'TIME_OVERFLOW';
export type MmoommMissionProgressionResult = Readonly<{
    ok: true;
    state: MmoommMissionProgressionState;
    changed: boolean;
    replayed: boolean;
    hostIntents: readonly MmoommMissionHostIntent[];
}> | Readonly<{
    ok: false;
    code: MmoommMissionProgressionFailureCode;
    hostIntents: readonly [];
}>;
export type MmoommMissionProgressionInitializationResult = Readonly<{
    ok: true;
    state: MmoommMissionProgressionState;
    hostIntents: readonly MmoommMissionHostIntent[];
}> | Readonly<{
    ok: false;
    code: MmoommMissionProgressionFailureCode;
    hostIntents: readonly [];
}>;
/**
 * Creates an eligible mission offer. The host persists the returned state using the creation intent.
 * The host must resolve identity and eligibility; this policy performs neither authentication nor persistence.
 */
export declare const createMmoommMissionProgressionState: (input: unknown) => MmoommMissionProgressionInitializationResult;
/**
 * Applies one versioned mission operation to a host-owned snapshot.
 * The host must persist each compare-and-set intent atomically and dispatch reward grants through an outbox keyed by the supplied idempotency key.
 */
export declare const transitionMmoommMissionProgression: (definitionInput: unknown, stateInput: unknown, commandInput: unknown) => MmoommMissionProgressionResult;
//# sourceMappingURL=missionProgressionPolicy.d.ts.map