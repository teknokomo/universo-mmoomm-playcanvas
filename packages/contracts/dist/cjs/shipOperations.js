"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommShipOperationsCommandResponseSchema = exports.mmoommShipFitCalculationSchema = exports.mmoommShipOperationsFailureCodeSchema = exports.mmoommShipOperationsCommandSchema = exports.mmoommShipOperationsSnapshotSchema = exports.mmoommShipOperationsPresetSchema = exports.mmoommShipFittingEntrySchema = exports.mmoommShipCargoEntrySchema = exports.mmoommShipModelSchema = exports.mmoommShipSlotSchema = exports.mmoommShipItemDefinitionSchema = exports.mmoommShipOperationsUuidV7Schema = exports.MMOOMM_SHIP_OPERATIONS_COMMAND_NAMES = void 0;
const zod_1 = require("zod");
exports.MMOOMM_SHIP_OPERATIONS_COMMAND_NAMES = [
    'mmoomm.ship.operations.snapshot',
    'mmoomm.ship.inventory.transfer',
    'mmoomm.ship.fitting.preview',
    'mmoomm.ship.fitting.apply',
    'mmoomm.ship.fitting.preset.save',
    'mmoomm.ship.fitting.preset.apply'
];
exports.mmoommShipOperationsUuidV7Schema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
const codeSchema = zod_1.z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z][A-Za-z0-9_-]*$/u);
const localizedNameSchema = zod_1.z.object({ en: zod_1.z.string().min(1).max(120), ru: zod_1.z.string().min(1).max(120) }).strict();
const quantitySchema = zod_1.z.number().int().min(1).max(1_000_000);
exports.mmoommShipItemDefinitionSchema = zod_1.z
    .object({
    itemCode: codeSchema,
    name: localizedNameSchema,
    category: zod_1.z.enum(['ore', 'component', 'fuel', 'goods', 'equipment']),
    unitCode: codeSchema,
    massGrams: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    volumeMilliliters: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    isStackable: zod_1.z.boolean(),
    compatibleSlotKinds: zod_1.z.array(codeSchema).max(16),
    allowedShipModelCodes: zod_1.z.array(codeSchema).max(64),
    powerDraw: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    cargoMassBonusGrams: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    cargoVolumeBonusMilliliters: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
})
    .strict();
exports.mmoommShipSlotSchema = zod_1.z
    .object({
    code: codeSchema,
    kind: codeSchema,
    name: localizedNameSchema,
    maxPowerDraw: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
})
    .strict();
exports.mmoommShipModelSchema = zod_1.z
    .object({
    modelCode: codeSchema,
    name: localizedNameSchema,
    cargoMassCapacityGrams: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    cargoVolumeCapacityMilliliters: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    powerCapacity: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    slots: zod_1.z.array(exports.mmoommShipSlotSchema).min(1).max(16)
})
    .strict();
exports.mmoommShipCargoEntrySchema = zod_1.z.object({ itemCode: codeSchema, quantity: quantitySchema }).strict();
exports.mmoommShipFittingEntrySchema = zod_1.z
    .object({
    slotCode: codeSchema,
    slotName: localizedNameSchema,
    itemCode: codeSchema.nullable(),
    itemName: localizedNameSchema.nullable()
})
    .strict();
exports.mmoommShipOperationsPresetSchema = zod_1.z
    .object({ presetId: exports.mmoommShipOperationsUuidV7Schema, name: zod_1.z.string().trim().min(1).max(80) })
    .strict();
exports.mmoommShipOperationsSnapshotSchema = zod_1.z
    .object({
    shipId: exports.mmoommShipOperationsUuidV7Schema,
    shipName: localizedNameSchema,
    model: exports.mmoommShipModelSchema,
    items: zod_1.z.array(exports.mmoommShipItemDefinitionSchema).max(500),
    cargo: zod_1.z.array(exports.mmoommShipCargoEntrySchema).max(500),
    fitting: zod_1.z.array(exports.mmoommShipFittingEntrySchema).max(16),
    presets: zod_1.z.array(exports.mmoommShipOperationsPresetSchema).max(20),
    capacity: zod_1.z
        .object({
        massGrams: zod_1.z.number().int().nonnegative(),
        massCapacityGrams: zod_1.z.number().int().positive(),
        volumeMilliliters: zod_1.z.number().int().nonnegative(),
        volumeCapacityMilliliters: zod_1.z.number().int().positive()
    })
        .strict(),
    power: zod_1.z.object({ used: zod_1.z.number().int().nonnegative(), capacity: zod_1.z.number().int().nonnegative() }).strict(),
    nearbyStations: zod_1.z
        .array(zod_1.z
        .object({
        stationId: exports.mmoommShipOperationsUuidV7Schema,
        name: localizedNameSchema,
        inventory: zod_1.z.array(exports.mmoommShipCargoEntrySchema).max(500)
    })
        .strict())
        .max(20)
})
    .strict();
const fitAssignmentSchema = zod_1.z
    .object({ slotCode: codeSchema, itemCode: codeSchema.nullable() })
    .strict()
    .array()
    .min(1)
    .max(16)
    .refine((assignments) => new Set(assignments.map((entry) => entry.slotCode)).size === assignments.length);
const payloadByCommand = {
    'mmoomm.ship.operations.snapshot': zod_1.z.object({ shipId: exports.mmoommShipOperationsUuidV7Schema }).strict(),
    'mmoomm.ship.inventory.transfer': zod_1.z
        .object({
        shipId: exports.mmoommShipOperationsUuidV7Schema,
        stationId: exports.mmoommShipOperationsUuidV7Schema,
        direction: zod_1.z.enum(['to_ship', 'to_station']),
        itemCode: codeSchema,
        quantity: quantitySchema
    })
        .strict(),
    'mmoomm.ship.fitting.preview': zod_1.z.object({ shipId: exports.mmoommShipOperationsUuidV7Schema, assignments: fitAssignmentSchema }).strict(),
    'mmoomm.ship.fitting.apply': zod_1.z.object({ shipId: exports.mmoommShipOperationsUuidV7Schema, assignments: fitAssignmentSchema }).strict(),
    'mmoomm.ship.fitting.preset.save': zod_1.z
        .object({ shipId: exports.mmoommShipOperationsUuidV7Schema, name: zod_1.z.string().trim().min(1).max(80), assignments: fitAssignmentSchema })
        .strict(),
    'mmoomm.ship.fitting.preset.apply': zod_1.z
        .object({ shipId: exports.mmoommShipOperationsUuidV7Schema, presetId: exports.mmoommShipOperationsUuidV7Schema })
        .strict()
};
const shipOperationsCommandBase = {
    contractVersion: zod_1.z.literal(1),
    operationId: exports.mmoommShipOperationsUuidV7Schema,
    scope: zod_1.z.literal('runtime')
};
exports.mmoommShipOperationsCommandSchema = zod_1.z.discriminatedUnion('commandName', [
    zod_1.z
        .object({
        ...shipOperationsCommandBase,
        commandName: zod_1.z.literal('mmoomm.ship.operations.snapshot'),
        payload: payloadByCommand['mmoomm.ship.operations.snapshot']
    })
        .strict(),
    zod_1.z
        .object({
        ...shipOperationsCommandBase,
        commandName: zod_1.z.literal('mmoomm.ship.inventory.transfer'),
        payload: payloadByCommand['mmoomm.ship.inventory.transfer']
    })
        .strict(),
    zod_1.z
        .object({
        ...shipOperationsCommandBase,
        commandName: zod_1.z.literal('mmoomm.ship.fitting.preview'),
        payload: payloadByCommand['mmoomm.ship.fitting.preview']
    })
        .strict(),
    zod_1.z
        .object({
        ...shipOperationsCommandBase,
        commandName: zod_1.z.literal('mmoomm.ship.fitting.apply'),
        payload: payloadByCommand['mmoomm.ship.fitting.apply']
    })
        .strict(),
    zod_1.z
        .object({
        ...shipOperationsCommandBase,
        commandName: zod_1.z.literal('mmoomm.ship.fitting.preset.save'),
        payload: payloadByCommand['mmoomm.ship.fitting.preset.save']
    })
        .strict(),
    zod_1.z
        .object({
        ...shipOperationsCommandBase,
        commandName: zod_1.z.literal('mmoomm.ship.fitting.preset.apply'),
        payload: payloadByCommand['mmoomm.ship.fitting.preset.apply']
    })
        .strict()
]);
exports.mmoommShipOperationsFailureCodeSchema = zod_1.z.enum([
    'INVALID_COMMAND',
    'SHIP_NOT_FOUND',
    'SHIP_NOT_OWNED',
    'CATALOG_UNAVAILABLE',
    'SHIP_STATE_CONFLICT',
    'ITEM_UNAVAILABLE',
    'INSUFFICIENT_STOCK',
    'CARGO_MASS_LIMIT',
    'CARGO_VOLUME_LIMIT',
    'INVALID_SLOT',
    'INCOMPATIBLE_ITEM',
    'INSUFFICIENT_POWER',
    'INSUFFICIENT_SLOT_POWER',
    'PRESET_NOT_FOUND',
    'PRESET_NAME_TAKEN',
    'INVALID_PRESET_NAME',
    'INVALID_QUANTITY',
    'STATION_UNAVAILABLE',
    'STATION_OUT_OF_RANGE',
    'STATION_ACCESS_DENIED',
    'STORAGE_UNAVAILABLE'
]);
exports.mmoommShipFitCalculationSchema = zod_1.z
    .object({
    massGrams: zod_1.z.number().int().nonnegative(),
    massCapacityGrams: zod_1.z.number().int().positive(),
    volumeMilliliters: zod_1.z.number().int().nonnegative(),
    volumeCapacityMilliliters: zod_1.z.number().int().positive(),
    powerUsed: zod_1.z.number().int().nonnegative(),
    powerCapacity: zod_1.z.number().int().nonnegative()
})
    .strict();
exports.mmoommShipOperationsCommandResponseSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: exports.mmoommShipOperationsUuidV7Schema,
    status: zod_1.z.literal('completed'),
    result: zod_1.z.discriminatedUnion('kind', [
        zod_1.z.object({ kind: zod_1.z.literal('snapshot'), snapshot: exports.mmoommShipOperationsSnapshotSchema }).strict(),
        zod_1.z.object({ kind: zod_1.z.literal('transfer'), snapshot: exports.mmoommShipOperationsSnapshotSchema }).strict(),
        zod_1.z
            .object({
            kind: zod_1.z.literal('fit-preview'),
            valid: zod_1.z.boolean(),
            code: exports.mmoommShipOperationsFailureCodeSchema.optional(),
            calculation: exports.mmoommShipFitCalculationSchema
        })
            .strict(),
        zod_1.z.object({ kind: zod_1.z.literal('fit-applied'), snapshot: exports.mmoommShipOperationsSnapshotSchema }).strict(),
        zod_1.z.object({ kind: zod_1.z.literal('preset-saved'), snapshot: exports.mmoommShipOperationsSnapshotSchema }).strict(),
        zod_1.z.object({ kind: zod_1.z.literal('preset-applied'), snapshot: exports.mmoommShipOperationsSnapshotSchema }).strict()
    ])
})
    .strict();
//# sourceMappingURL=shipOperations.js.map