"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommStructurePlacementUpdatedMessageSchema = exports.mmoommStructurePlacementSnapshotSchema = exports.mmoommStructurePlacementRuntimeCommandSchema = exports.mmoommStructurePlacementPayloadByCommand = exports.MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE = exports.MMOOMM_STRUCTURE_PLACEMENT_COMMAND_NAMES = void 0;
const zod_1 = require("zod");
exports.MMOOMM_STRUCTURE_PLACEMENT_COMMAND_NAMES = ['mmoomm.structure-placement.snapshot', 'mmoomm.structure-placement.place'];
exports.MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE = 'mmoomm_structure_placement_updated';
const uuidV7Schema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
const codeSchema = zod_1.z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u);
const coordinateSchema = zod_1.z.number().int().min(-1_000_000_000).max(1_000_000_000);
const localizedTextSchema = zod_1.z.strictObject({
    en: zod_1.z.string().trim().min(1).max(120),
    ru: zod_1.z.string().trim().min(1).max(120)
});
exports.mmoommStructurePlacementPayloadByCommand = {
    'mmoomm.structure-placement.snapshot': zod_1.z.strictObject({}),
    'mmoomm.structure-placement.place': zod_1.z.strictObject({ blueprintCode: codeSchema })
};
const structurePlacementRuntimeCommandBase = {
    contractVersion: zod_1.z.literal(1),
    operationId: uuidV7Schema,
    scope: zod_1.z.literal('runtime')
};
exports.mmoommStructurePlacementRuntimeCommandSchema = zod_1.z.discriminatedUnion('commandName', [
    zod_1.z.strictObject({
        ...structurePlacementRuntimeCommandBase,
        commandName: zod_1.z.literal('mmoomm.structure-placement.snapshot'),
        payload: exports.mmoommStructurePlacementPayloadByCommand['mmoomm.structure-placement.snapshot']
    }),
    zod_1.z.strictObject({
        ...structurePlacementRuntimeCommandBase,
        commandName: zod_1.z.literal('mmoomm.structure-placement.place'),
        payload: exports.mmoommStructurePlacementPayloadByCommand['mmoomm.structure-placement.place']
    })
]);
const structureCostSnapshotSchema = zod_1.z.strictObject({
    itemName: localizedTextSchema,
    requiredQuantity: zod_1.z.number().int().min(1).max(1_000_000_000),
    availableQuantity: zod_1.z.number().int().min(0).max(1_000_000_000)
});
const structureBlueprintSnapshotSchema = zod_1.z.strictObject({
    blueprintCode: codeSchema,
    name: localizedTextSchema,
    description: localizedTextSchema,
    availableAtCurrentPosition: zod_1.z.boolean(),
    costs: zod_1.z.array(structureCostSnapshotSchema).min(1).max(32)
});
exports.mmoommStructurePlacementSnapshotSchema = zod_1.z.strictObject({
    revision: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    serverNowMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    worldName: localizedTextSchema,
    blueprints: zod_1.z.array(structureBlueprintSnapshotSchema).max(64),
    placements: zod_1.z
        .array(zod_1.z.strictObject({
        placementId: uuidV7Schema,
        blueprintCode: codeSchema,
        zoneCode: codeSchema,
        position: zod_1.z.strictObject({ x: coordinateSchema, y: coordinateSchema, z: coordinateSchema }),
        collisionRadiusMm: zod_1.z.number().int().min(1).max(1_000_000),
        name: localizedTextSchema,
        placedAtMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
    }))
        .max(500)
});
const structurePlacementUpdatedSchema = zod_1.z.strictObject({
    operationId: uuidV7Schema,
    revision: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    placement: zod_1.z.strictObject({
        placementId: uuidV7Schema,
        blueprintCode: codeSchema,
        zoneCode: codeSchema,
        position: zod_1.z.strictObject({ x: coordinateSchema, y: coordinateSchema, z: coordinateSchema }),
        collisionRadiusMm: zod_1.z.number().int().min(1).max(1_000_000),
        placedAtMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
    })
});
exports.mmoommStructurePlacementUpdatedMessageSchema = structurePlacementUpdatedSchema;
//# sourceMappingURL=structurePlacement.js.map