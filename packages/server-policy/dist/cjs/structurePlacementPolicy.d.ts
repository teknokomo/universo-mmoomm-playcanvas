import * as z from 'zod';
export declare const MAX_MMOOMM_STRUCTURE_BLUEPRINTS = 64;
export declare const MAX_MMOOMM_STRUCTURE_ZONES = 64;
export declare const MAX_MMOOMM_STRUCTURE_COST_LINES = 32;
export declare const MAX_MMOOMM_STRUCTURE_PLACEMENTS = 500;
export declare const MAX_MMOOMM_STRUCTURE_OPERATIONS = 1024;
export declare const MAX_MMOOMM_STRUCTURE_COORDINATE_MM = 1000000000;
export declare const MAX_MMOOMM_STRUCTURE_RADIUS_MM = 1000000;
declare const positionSchema: z.ZodObject<{
    x: z.ZodNumber;
    y: z.ZodNumber;
    z: z.ZodNumber;
}, z.core.$strict>;
declare const structureBlueprintSchema: z.ZodObject<{
    blueprintCode: z.ZodString;
    name: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    description: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    allowedZoneTypes: z.ZodArray<z.ZodEnum<{
        orbital: "orbital";
        surface: "surface";
        industrial: "industrial";
    }>>;
    collisionRadiusMm: z.ZodNumber;
    costs: z.ZodArray<z.ZodObject<{
        itemCode: z.ZodString;
        quantity: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const mmoommStructurePlacementRulesSchema: z.ZodObject<{
    rulesVersion: z.ZodNumber;
    zones: z.ZodArray<z.ZodObject<{
        zoneCode: z.ZodString;
        zoneType: z.ZodEnum<{
            orbital: "orbital";
            surface: "surface";
            industrial: "industrial";
        }>;
        center: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        radiusMm: z.ZodNumber;
    }, z.core.$strict>>;
    blueprints: z.ZodArray<z.ZodObject<{
        blueprintCode: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        description: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        allowedZoneTypes: z.ZodArray<z.ZodEnum<{
            orbital: "orbital";
            surface: "surface";
            industrial: "industrial";
        }>>;
        collisionRadiusMm: z.ZodNumber;
        costs: z.ZodArray<z.ZodObject<{
            itemCode: z.ZodString;
            quantity: z.ZodNumber;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommStructurePlacementRules = z.infer<typeof mmoommStructurePlacementRulesSchema>;
export type MmoommStructurePlacementBlueprint = z.infer<typeof structureBlueprintSchema>;
export type MmoommStructurePosition = z.infer<typeof positionSchema>;
export declare const mmoommStructurePlacementStateSchema: z.ZodObject<{
    worldId: z.ZodUUID;
    rulesVersion: z.ZodNumber;
    revision: z.ZodNumber;
    updatedAtMs: z.ZodNumber;
    placements: z.ZodReadonly<z.ZodArray<z.ZodObject<{
        placementId: z.ZodUUID;
        ownerUserId: z.ZodUUID;
        blueprintCode: z.ZodString;
        zoneCode: z.ZodString;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        collisionRadiusMm: z.ZodNumber;
        placedAtMs: z.ZodNumber;
    }, z.core.$strict>>>;
    operations: z.ZodReadonly<z.ZodArray<z.ZodObject<{
        operationId: z.ZodUUID;
        actorUserId: z.ZodUUID;
        placementId: z.ZodUUID;
        requestFingerprint: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>>;
}, z.core.$strict>;
export type MmoommStructurePlacementState = z.infer<typeof mmoommStructurePlacementStateSchema>;
export declare const mmoommStructurePlacementOperationSchema: z.ZodObject<{
    type: z.ZodLiteral<"place">;
    operationId: z.ZodUUID;
    actorUserId: z.ZodUUID;
    placementId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
    blueprintCode: z.ZodString;
    position: z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>;
export type MmoommStructurePlacementOperation = z.infer<typeof mmoommStructurePlacementOperationSchema>;
export declare const mmoommStructurePlacementAuthorizationSchema: z.ZodObject<{
    actorUserId: z.ZodUUID;
    worldId: z.ZodUUID;
    role: z.ZodEnum<{
        operator: "operator";
        denied: "denied";
    }>;
}, z.core.$strict>;
export type MmoommStructurePlacementAuthorization = z.infer<typeof mmoommStructurePlacementAuthorizationSchema>;
export type MmoommStructurePlacementFailureCode = 'INVALID_RULES' | 'INVALID_STATE' | 'INVALID_OPERATION' | 'RULES_VERSION_MISMATCH' | 'WORLD_SCOPE_MISMATCH' | 'UNAUTHORIZED' | 'REVISION_CONFLICT' | 'REVISION_EXHAUSTED' | 'OPERATION_ID_CONFLICT' | 'OPERATION_LOG_FULL' | 'BLUEPRINT_UNAVAILABLE' | 'ZONE_NOT_ALLOWED' | 'INSUFFICIENT_STOCK' | 'STRUCTURE_LIMIT_REACHED' | 'PLACEMENT_COLLISION' | 'DUPLICATE_PLACEMENT' | 'TIMESTAMP_OUT_OF_ORDER';
export type MmoommStructurePlacementResult = Readonly<{
    ok: true;
    state: MmoommStructurePlacementState;
    placement: MmoommStructurePlacementState['placements'][number];
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly MmoommStructurePlacementHostCommand[];
}> | Readonly<{
    ok: false;
    code: MmoommStructurePlacementFailureCode;
}>;
export type MmoommStructurePlacementPolicyResult<T> = Readonly<{
    ok: true;
    value: T;
}> | Readonly<{
    ok: false;
    code: MmoommStructurePlacementFailureCode;
}>;
export type MmoommStructurePlacementHostCommand = Readonly<{
    type: 'compare_and_set_structure_placement_state';
    expectedRevision: number;
    nextState: MmoommStructurePlacementState;
    inventoryDebits: readonly Readonly<{
        itemCode: string;
        quantity: number;
    }>[];
}>;
export declare const createMmoommStructurePlacementState: (input: Readonly<{
    worldId: string;
    rules: unknown;
    nowMs: number;
}>) => MmoommStructurePlacementPolicyResult<MmoommStructurePlacementState>;
export declare const transitionMmoommStructurePlacement: (input: Readonly<{
    state: unknown;
    rules: unknown;
    operation: unknown;
    authorization: unknown;
    inventory: unknown;
}>) => MmoommStructurePlacementResult;
export {};
//# sourceMappingURL=structurePlacementPolicy.d.ts.map