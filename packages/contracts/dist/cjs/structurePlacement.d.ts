import { z } from 'zod';
export declare const MMOOMM_STRUCTURE_PLACEMENT_COMMAND_NAMES: readonly ["mmoomm.structure-placement.snapshot", "mmoomm.structure-placement.place"];
export declare const MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE: "mmoomm_structure_placement_updated";
export declare const mmoommStructurePlacementPayloadByCommand: {
    readonly 'mmoomm.structure-placement.snapshot': z.ZodObject<{}, z.core.$strict>;
    readonly 'mmoomm.structure-placement.place': z.ZodObject<{
        blueprintCode: z.ZodString;
    }, z.core.$strict>;
};
export declare const mmoommStructurePlacementRuntimeCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.structure-placement.snapshot">;
    payload: z.ZodObject<{}, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.structure-placement.place">;
    payload: z.ZodObject<{
        blueprintCode: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>], "commandName">;
export type MmoommStructurePlacementRuntimeCommand = z.infer<typeof mmoommStructurePlacementRuntimeCommandSchema>;
export declare const mmoommStructurePlacementSnapshotSchema: z.ZodObject<{
    revision: z.ZodNumber;
    serverNowMs: z.ZodNumber;
    worldName: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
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
        availableAtCurrentPosition: z.ZodBoolean;
        costs: z.ZodArray<z.ZodObject<{
            itemName: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            requiredQuantity: z.ZodNumber;
            availableQuantity: z.ZodNumber;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    placements: z.ZodArray<z.ZodObject<{
        placementId: z.ZodString;
        blueprintCode: z.ZodString;
        zoneCode: z.ZodString;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        collisionRadiusMm: z.ZodNumber;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        placedAtMs: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommStructurePlacementSnapshot = z.infer<typeof mmoommStructurePlacementSnapshotSchema>;
export declare const mmoommStructurePlacementUpdatedMessageSchema: z.ZodObject<{
    operationId: z.ZodString;
    revision: z.ZodNumber;
    placement: z.ZodObject<{
        placementId: z.ZodString;
        blueprintCode: z.ZodString;
        zoneCode: z.ZodString;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        collisionRadiusMm: z.ZodNumber;
        placedAtMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>;
export type MmoommStructurePlacementUpdatedMessage = z.infer<typeof mmoommStructurePlacementUpdatedMessageSchema>;
//# sourceMappingURL=structurePlacement.d.ts.map