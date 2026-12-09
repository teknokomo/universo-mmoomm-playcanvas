import * as z from 'zod';
export declare const MAX_MMOOMM_SHIP_INTEGRITY = 100000;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_DAMAGE = 10000;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_HISTORY = 128;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_TYPES = 16;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_RESOURCE_QUANTITY = 1000000000;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_COOLDOWN_MS: number;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_STATE_CHARACTERS = 131072;
export declare const MAX_MMOOMM_SHIP_INTEGRITY_REQUEST_CHARACTERS = 4096;
/** Zero integrity disables a ship but never deletes its asset; station repair can restore it. */
export declare const MMOOMM_SHIP_ASSET_LOSS_POLICY: "retain-disabled";
declare const eventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"test_hazard_damage">;
    operationId: z.ZodUUID;
    revision: z.ZodNumber;
    actorUserId: z.ZodUUID;
    occurredAtMs: z.ZodNumber;
    hazardId: z.ZodUUID;
    rawDamage: z.ZodNumber;
    damageAfterDefense: z.ZodNumber;
    damageApplied: z.ZodNumber;
    integrityBefore: z.ZodNumber;
    integrityAfter: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"station_repair">;
    operationId: z.ZodUUID;
    revision: z.ZodNumber;
    actorUserId: z.ZodUUID;
    occurredAtMs: z.ZodNumber;
    stationId: z.ZodUUID;
    integrityRestored: z.ZodNumber;
    integrityBefore: z.ZodNumber;
    integrityAfter: z.ZodNumber;
    resourceCosts: z.ZodRecord<z.ZodString, z.ZodNumber>;
}, z.core.$strict>], "type">;
declare const shipIntegritySnapshotSchema: z.ZodObject<{
    shipId: z.ZodUUID;
    ownerUserId: z.ZodUUID;
    maxIntegrity: z.ZodNumber;
    initialIntegrity: z.ZodOptional<z.ZodNumber>;
    defenseRating: z.ZodNumber;
    testHazard: z.ZodObject<{
        hazardId: z.ZodUUID;
        damagePerActivation: z.ZodNumber;
        cooldownMs: z.ZodNumber;
    }, z.core.$strict>;
    repairPolicy: z.ZodObject<{
        resourceCostPerIntegrity: z.ZodRecord<z.ZodString, z.ZodNumber>;
    }, z.core.$strict>;
}, z.core.$strict>;
declare const shipIntegrityStateSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    shipId: z.ZodUUID;
    ownerUserId: z.ZodUUID;
    revision: z.ZodNumber;
    initialIntegrity: z.ZodNumber;
    maxIntegrity: z.ZodNumber;
    integrity: z.ZodNumber;
    defenseRating: z.ZodNumber;
    testHazard: z.ZodObject<{
        hazardId: z.ZodUUID;
        damagePerActivation: z.ZodNumber;
        cooldownMs: z.ZodNumber;
    }, z.core.$strict>;
    repairPolicy: z.ZodObject<{
        resourceCostPerIntegrity: z.ZodRecord<z.ZodString, z.ZodNumber>;
    }, z.core.$strict>;
    assetLossPolicy: z.ZodLiteral<"retain-disabled">;
    lastUpdatedAtMs: z.ZodNumber;
    lastHazardAtMs: z.ZodOptional<z.ZodNumber>;
    events: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"test_hazard_damage">;
        operationId: z.ZodUUID;
        revision: z.ZodNumber;
        actorUserId: z.ZodUUID;
        occurredAtMs: z.ZodNumber;
        hazardId: z.ZodUUID;
        rawDamage: z.ZodNumber;
        damageAfterDefense: z.ZodNumber;
        damageApplied: z.ZodNumber;
        integrityBefore: z.ZodNumber;
        integrityAfter: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"station_repair">;
        operationId: z.ZodUUID;
        revision: z.ZodNumber;
        actorUserId: z.ZodUUID;
        occurredAtMs: z.ZodNumber;
        stationId: z.ZodUUID;
        integrityRestored: z.ZodNumber;
        integrityBefore: z.ZodNumber;
        integrityAfter: z.ZodNumber;
        resourceCosts: z.ZodRecord<z.ZodString, z.ZodNumber>;
    }, z.core.$strict>], "type">>;
    operations: z.ZodArray<z.ZodObject<{
        operationId: z.ZodUUID;
        requestFingerprint: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
declare const shipIntegrityCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"trigger_test_hazard">;
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"repair_at_station">;
    stationId: z.ZodUUID;
    integrityPoints: z.ZodNumber;
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>], "type">;
declare const resolvedAuthorizationSchema: z.ZodObject<{
    actorUserId: z.ZodUUID;
    shipId: z.ZodUUID;
    shipOwnerUserId: z.ZodUUID;
}, z.core.$strict>;
declare const resolvedRepairContextSchema: z.ZodObject<{
    stationId: z.ZodUUID;
    dockedShipId: z.ZodUUID;
    repairServiceEnabled: z.ZodBoolean;
    actorAuthorized: z.ZodBoolean;
    payerBalances: z.ZodRecord<z.ZodString, z.ZodNumber>;
}, z.core.$strict>;
/** Trusted server-authored limits used to seed one ship-integrity aggregate. */
export type MmoommShipIntegritySnapshot = z.infer<typeof shipIntegritySnapshotSchema>;
/** Immutable revisioned state, bounded event history, and non-evicting idempotency receipts. */
export type MmoommShipIntegrityState = z.infer<typeof shipIntegrityStateSchema>;
/** Host-normalized operation. `nowMs` must come from the authoritative server clock. */
export type MmoommShipIntegrityCommand = z.infer<typeof shipIntegrityCommandSchema>;
/** The UUID v7 operationId is also the durable event key; each accepted operation appends exactly one event. */
export type MmoommShipIntegrityEvent = z.infer<typeof eventSchema>;
/** Resolve these values from the authenticated request and current ship record; never accept them from the command body. */
export type MmoommShipIntegrityResolvedAuthorization = z.infer<typeof resolvedAuthorizationSchema>;
/** Resolve station access, docking, service availability, and payer balances on the host before invoking this policy. */
export type MmoommShipIntegrityResolvedRepairContext = z.infer<typeof resolvedRepairContextSchema>;
/** Stable fail-closed outcomes returned by the pure policy. */
export type MmoommShipIntegrityFailureCode = 'INVALID_SNAPSHOT' | 'INVALID_STATE' | 'STATE_TOO_LARGE' | 'INVALID_COMMAND' | 'INVALID_AUTHORIZATION' | 'INVALID_REPAIR_CONTEXT' | 'SHIP_SCOPE_MISMATCH' | 'SHIP_OWNERSHIP_MISMATCH' | 'STALE_REVISION' | 'TIMESTAMP_OUT_OF_ORDER' | 'HAZARD_COOLDOWN' | 'SHIP_DISABLED' | 'OPERATION_ID_CONFLICT' | 'INTEGRITY_HISTORY_FULL' | 'REVISION_EXHAUSTED' | 'SHIP_AT_MAX_INTEGRITY' | 'REPAIR_EXCEEDS_MISSING_INTEGRITY' | 'INVALID_RESOURCE_BALANCES' | 'REPAIR_COST_LIMIT_EXCEEDED' | 'INSUFFICIENT_REPAIR_RESOURCES' | 'STATION_REPAIR_NOT_AUTHORIZED';
/** Apply each intent atomically; repair compares the state revision and the complete payer-balance snapshot. */
export type MmoommShipIntegrityHostCommand = Readonly<{
    type: 'compare_and_set_ship_integrity';
    expectedRevision: number;
    nextState: MmoommShipIntegrityState;
}> | Readonly<{
    type: 'compare_and_set_ship_integrity_and_repair_resources';
    expectedRevision: number;
    actorUserId: string;
    stationId: string;
    expectedPayerBalances: Readonly<Record<string, number>>;
    nextPayerBalances: Readonly<Record<string, number>>;
    nextState: MmoommShipIntegrityState;
}>;
/** Result of validating and freezing initial trusted state. */
export type MmoommShipIntegrityCreateResult = Readonly<{
    ok: true;
    state: MmoommShipIntegrityState;
}> | Readonly<{
    ok: false;
    code: 'INVALID_SNAPSHOT';
}>;
/** A successful result contains a new state/event and host CAS intent; replays carry no host commands. */
export type MmoommShipIntegrityTransitionResult = Readonly<{
    ok: true;
    state: MmoommShipIntegrityState;
    event: MmoommShipIntegrityEvent;
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly MmoommShipIntegrityHostCommand[];
}> | Readonly<{
    ok: false;
    code: MmoommShipIntegrityFailureCode;
    hostCommands: readonly [];
}>;
/** Validates an untrusted persisted aggregate before the host projects it into a runtime snapshot. */
export declare const parseMmoommShipIntegrityState: (input: unknown) => MmoommShipIntegrityState | null;
/** Creates the initial immutable ship-integrity aggregate; no persistence or random IDs are generated here. */
export declare const createMmoommShipIntegrityState: (input: MmoommShipIntegritySnapshot) => MmoommShipIntegrityCreateResult;
/**
 * Applies a trusted test-hazard hit or a station repair without I/O.
 * Authorization, station facts, and payer balances must be resolved by the host, never copied from client input.
 */
export declare const transitionMmoommShipIntegrity: (inputState: MmoommShipIntegrityState, inputCommand: MmoommShipIntegrityCommand, inputAuthorization: MmoommShipIntegrityResolvedAuthorization, inputRepairContext?: MmoommShipIntegrityResolvedRepairContext) => MmoommShipIntegrityTransitionResult;
export {};
//# sourceMappingURL=shipIntegrityPolicy.d.ts.map