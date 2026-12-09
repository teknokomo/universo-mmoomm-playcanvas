import * as z from 'zod';
export declare const MAX_REMOTE_FACTORY_QUANTITY = 1000000000;
export declare const MAX_REMOTE_FACTORY_RESOURCE_TYPES = 32;
export declare const MAX_REMOTE_FACTORY_CYCLES_PER_HOUR = 1000000;
export declare const MAX_REMOTE_FACTORY_OFFLINE_PROGRESS_MS: number;
export declare const MAX_REMOTE_FACTORY_OPERATIONS = 1024;
export declare const MAX_REMOTE_FACTORY_OPERATION_FINGERPRINT_LENGTH = 4096;
export declare const remoteFactoryConfigSchema: z.ZodObject<{
    recipe: z.ZodObject<{
        inputPerCycle: z.ZodRecord<z.ZodString, z.ZodNumber>;
        outputResourceId: z.ZodString;
        outputUnitsPerCycle: z.ZodNumber;
        powerPerCycle: z.ZodNumber;
        fuelPerCycle: z.ZodNumber;
        productionCyclesPerHour: z.ZodNumber;
    }, z.core.$strict>;
    limits: z.ZodObject<{
        inputBufferCapacityUnits: z.ZodNumber;
        powerCapacityUnits: z.ZodNumber;
        fuelCapacityUnits: z.ZodNumber;
        outputBufferCapacityUnits: z.ZodNumber;
        maxQueuedCycles: z.ZodNumber;
        maxOfflineProgressMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>;
export type RemoteFactoryConfig = z.infer<typeof remoteFactoryConfigSchema>;
export type RemoteFactoryStatus = 'configured' | 'running' | 'paused' | 'exhausted' | 'full';
/** Persist these receipts with the factory state; never evict an accepted operation ID. */
export type RemoteFactoryOperationReceipt = Readonly<{
    operationId: string;
    requestFingerprint: string;
    revision: number;
}>;
export declare const remoteFactoryStateSchema: z.ZodObject<{
    factoryId: z.ZodUUID;
    ownerUserId: z.ZodUUID;
    location: z.ZodObject<{
        worldCode: z.ZodString;
        planetCode: z.ZodString;
        mode: z.ZodLiteral<"orbital">;
    }, z.core.$strict>;
    revision: z.ZodNumber;
    status: z.ZodEnum<{
        running: "running";
        configured: "configured";
        paused: "paused";
        exhausted: "exhausted";
        full: "full";
    }>;
    config: z.ZodObject<{
        recipe: z.ZodObject<{
            inputPerCycle: z.ZodRecord<z.ZodString, z.ZodNumber>;
            outputResourceId: z.ZodString;
            outputUnitsPerCycle: z.ZodNumber;
            powerPerCycle: z.ZodNumber;
            fuelPerCycle: z.ZodNumber;
            productionCyclesPerHour: z.ZodNumber;
        }, z.core.$strict>;
        limits: z.ZodObject<{
            inputBufferCapacityUnits: z.ZodNumber;
            powerCapacityUnits: z.ZodNumber;
            fuelCapacityUnits: z.ZodNumber;
            outputBufferCapacityUnits: z.ZodNumber;
            maxQueuedCycles: z.ZodNumber;
            maxOfflineProgressMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>;
    resources: z.ZodRecord<z.ZodString, z.ZodNumber>;
    powerUnits: z.ZodNumber;
    fuelUnits: z.ZodNumber;
    outputBufferUnits: z.ZodNumber;
    queuedCycles: z.ZodNumber;
    productionRemainder: z.ZodNumber;
    lastAdvancedAtMs: z.ZodNumber;
    operations: z.ZodReadonly<z.ZodArray<z.ZodObject<{
        operationId: z.ZodUUID;
        requestFingerprint: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>>;
}, z.core.$strict>;
export type RemoteFactoryState = z.infer<typeof remoteFactoryStateSchema>;
export declare const remoteFactoryOperationSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"enqueue">;
    cycles: z.ZodNumber;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"start">;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"pause">;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"resume">;
    supply: z.ZodOptional<z.ZodObject<{
        resources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        powerUnits: z.ZodOptional<z.ZodNumber>;
        fuelUnits: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>>;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"recover">;
    supply: z.ZodOptional<z.ZodObject<{
        resources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        powerUnits: z.ZodOptional<z.ZodNumber>;
        fuelUnits: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>>;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"restart">;
    supply: z.ZodOptional<z.ZodObject<{
        resources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        powerUnits: z.ZodOptional<z.ZodNumber>;
        fuelUnits: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>>;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"collect">;
    units: z.ZodNumber;
    operationId: z.ZodUUID;
    factoryId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>], "type">;
export type RemoteFactoryOperation = z.infer<typeof remoteFactoryOperationSchema>;
export declare const remoteFactoryAuthorizationSchema: z.ZodObject<{
    factoryId: z.ZodUUID;
    role: z.ZodEnum<{
        owner: "owner";
        operator: "operator";
        denied: "denied";
    }>;
}, z.core.$strict>;
export type RemoteFactoryAuthorization = z.infer<typeof remoteFactoryAuthorizationSchema>;
export declare const remoteFactoryOperationInputSchema: z.ZodObject<{
    operation: z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"enqueue">;
        cycles: z.ZodNumber;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"start">;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"pause">;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"resume">;
        supply: z.ZodOptional<z.ZodObject<{
            resources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
            powerUnits: z.ZodOptional<z.ZodNumber>;
            fuelUnits: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strict>>;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"recover">;
        supply: z.ZodOptional<z.ZodObject<{
            resources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
            powerUnits: z.ZodOptional<z.ZodNumber>;
            fuelUnits: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strict>>;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"restart">;
        supply: z.ZodOptional<z.ZodObject<{
            resources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
            powerUnits: z.ZodOptional<z.ZodNumber>;
            fuelUnits: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strict>>;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"collect">;
        units: z.ZodNumber;
        operationId: z.ZodUUID;
        factoryId: z.ZodUUID;
        expectedRevision: z.ZodNumber;
        nowMs: z.ZodNumber;
    }, z.core.$strict>], "type">;
    authorization: z.ZodObject<{
        factoryId: z.ZodUUID;
        role: z.ZodEnum<{
            owner: "owner";
            operator: "operator";
            denied: "denied";
        }>;
    }, z.core.$strict>;
}, z.core.$strict>;
export type RemoteFactoryOperationInput = z.infer<typeof remoteFactoryOperationInputSchema>;
export declare const remoteFactoryAdvanceInputSchema: z.ZodObject<{
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>;
export type RemoteFactoryAdvanceInput = z.infer<typeof remoteFactoryAdvanceInputSchema>;
export declare const remoteFactoryCreateInputSchema: z.ZodObject<{
    factoryId: z.ZodUUID;
    ownerUserId: z.ZodUUID;
    location: z.ZodObject<{
        worldCode: z.ZodString;
        planetCode: z.ZodString;
        mode: z.ZodLiteral<"orbital">;
    }, z.core.$strict>;
    config: z.ZodObject<{
        recipe: z.ZodObject<{
            inputPerCycle: z.ZodRecord<z.ZodString, z.ZodNumber>;
            outputResourceId: z.ZodString;
            outputUnitsPerCycle: z.ZodNumber;
            powerPerCycle: z.ZodNumber;
            fuelPerCycle: z.ZodNumber;
            productionCyclesPerHour: z.ZodNumber;
        }, z.core.$strict>;
        limits: z.ZodObject<{
            inputBufferCapacityUnits: z.ZodNumber;
            powerCapacityUnits: z.ZodNumber;
            fuelCapacityUnits: z.ZodNumber;
            outputBufferCapacityUnits: z.ZodNumber;
            maxQueuedCycles: z.ZodNumber;
            maxOfflineProgressMs: z.ZodNumber;
        }, z.core.$strict>;
    }, z.core.$strict>;
    initialResources: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
    initialPowerUnits: z.ZodOptional<z.ZodNumber>;
    initialFuelUnits: z.ZodOptional<z.ZodNumber>;
    nowMs: z.ZodNumber;
}, z.core.$strict>;
export type RemoteFactoryCreateInput = z.infer<typeof remoteFactoryCreateInputSchema>;
export type RemoteFactoryFailureCode = 'INVALID_STATE' | 'INVALID_INPUT' | 'INVALID_CONFIGURATION' | 'INVALID_OPERATION' | 'INVALID_AUTHORIZATION' | 'FACTORY_SCOPE_MISMATCH' | 'UNAUTHORIZED' | 'INVALID_TIMESTAMP' | 'TIMESTAMP_OUT_OF_ORDER' | 'REVISION_CONFLICT' | 'REVISION_EXHAUSTED' | 'ADVANCE_REQUIRED' | 'INVALID_TRANSITION' | 'OPERATION_ID_CONFLICT' | 'OPERATION_LOG_FULL' | 'QUEUE_EMPTY' | 'QUEUE_LIMIT_REACHED' | 'OUTPUT_UNAVAILABLE' | 'OUTPUT_BUFFER_FULL' | 'INPUT_BUFFER_FULL' | 'POWER_BUFFER_FULL' | 'FUEL_BUFFER_FULL' | 'INSUFFICIENT_INPUT' | 'INSUFFICIENT_POWER' | 'INSUFFICIENT_FUEL' | 'QUANTITY_OVERFLOW';
/** The host must commit all returned commands in one transaction. */
export type RemoteFactoryHostCommand = Readonly<{
    type: 'compare_and_set_remote_factory_state';
    expectedRevision: number;
    nextState: RemoteFactoryState;
}> | Readonly<{
    type: 'credit_owner_factory_output';
    operationId: string;
    factoryId: string;
    ownerUserId: string;
    resourceId: string;
    units: number;
}> | Readonly<{
    type: 'debit_owner_factory_supplies';
    operationId: string;
    factoryId: string;
    ownerUserId: string;
    resources: Readonly<Record<string, number>>;
    powerUnits: number;
    fuelUnits: number;
}>;
export type RemoteFactoryPolicyResult = Readonly<{
    ok: true;
    code: 'APPLIED' | 'OPERATION_REPLAYED' | 'ADVANCED' | 'NO_CHANGE';
    state: RemoteFactoryState;
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly RemoteFactoryHostCommand[];
}> | Readonly<{
    ok: false;
    code: RemoteFactoryFailureCode;
    hostCommands: readonly [];
}>;
export type RemoteFactoryCreateResult = Readonly<{
    ok: true;
    state: RemoteFactoryState;
}> | Readonly<{
    ok: false;
    code: RemoteFactoryFailureCode;
}>;
/** Creates a portable orbital factory state. No scene, landing, or robot-model data is stored. */
export declare const createRemoteFactoryState: (input: RemoteFactoryCreateInput) => RemoteFactoryCreateResult;
/**
 * Applies an owner/operator command. Authorization and supplies must be resolved by the trusted host,
 * never copied from browser input; host commands and state CAS must commit atomically.
 */
export declare const applyRemoteFactoryOperation: (inputState: RemoteFactoryState, input: RemoteFactoryOperationInput) => RemoteFactoryPolicyResult;
/**
 * Advances host-authoritative production by at most the configured offline window.
 * Excess elapsed time is discarded because the watermark moves to nowMs. Call only from trusted host scheduling.
 */
export declare const advanceRemoteFactory: (inputState: RemoteFactoryState, input: RemoteFactoryAdvanceInput) => RemoteFactoryPolicyResult;
//# sourceMappingURL=remoteFactoryPolicy.d.ts.map