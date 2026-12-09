"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMmoommGateTravelDestinations = exports.mmoommGateDirectoryGateSchema = exports.mmoommGateDirectoryWorldSchema = exports.mmoommGateTravelCommandResponseSchema = exports.mmoommGateTravelCommandResultSchema = exports.mmoommGateTravelCommandSchema = exports.mmoommGateTransferStatusSchema = exports.mmoommGateTravelUuidV7Schema = exports.MMOOMM_GATE_TRANSFER_STATUSES = exports.MMOOMM_GATE_TRAVEL_COMMAND_NAMES = void 0;
const zod_1 = require("zod");
exports.MMOOMM_GATE_TRAVEL_COMMAND_NAMES = [
    'mmoomm.gate.reserve',
    'mmoomm.gate.commit',
    'mmoomm.gate.arrive',
    'mmoomm.gate.cancel',
    'mmoomm.gate.recover'
];
exports.MMOOMM_GATE_TRANSFER_STATUSES = ['reserved', 'committed', 'recovering', 'arrived', 'cancelled'];
exports.mmoommGateTravelUuidV7Schema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
exports.mmoommGateTransferStatusSchema = zod_1.z.enum(exports.MMOOMM_GATE_TRANSFER_STATUSES);
const reservePayloadSchema = zod_1.z
    .object({
    sourceGateId: exports.mmoommGateTravelUuidV7Schema,
    destinationGateId: exports.mmoommGateTravelUuidV7Schema
})
    .strict()
    .refine((value) => value.sourceGateId !== value.destinationGateId);
const transferPayloadSchema = zod_1.z.object({ transferId: exports.mmoommGateTravelUuidV7Schema }).strict();
const commandBaseSchema = {
    contractVersion: zod_1.z.literal(1),
    operationId: exports.mmoommGateTravelUuidV7Schema,
    scope: zod_1.z.literal('runtime')
};
exports.mmoommGateTravelCommandSchema = zod_1.z.discriminatedUnion('commandName', [
    zod_1.z
        .object({
        ...commandBaseSchema,
        commandName: zod_1.z.literal('mmoomm.gate.reserve'),
        payload: reservePayloadSchema
    })
        .strict(),
    zod_1.z
        .object({
        ...commandBaseSchema,
        commandName: zod_1.z.literal('mmoomm.gate.commit'),
        payload: transferPayloadSchema
    })
        .strict(),
    zod_1.z
        .object({
        ...commandBaseSchema,
        commandName: zod_1.z.literal('mmoomm.gate.arrive'),
        payload: transferPayloadSchema
    })
        .strict(),
    zod_1.z
        .object({
        ...commandBaseSchema,
        commandName: zod_1.z.literal('mmoomm.gate.cancel'),
        payload: transferPayloadSchema
    })
        .strict(),
    zod_1.z
        .object({
        ...commandBaseSchema,
        commandName: zod_1.z.literal('mmoomm.gate.recover'),
        payload: transferPayloadSchema
    })
        .strict()
]);
exports.mmoommGateTravelCommandResultSchema = zod_1.z
    .object({
    transferId: exports.mmoommGateTravelUuidV7Schema,
    shipId: exports.mmoommGateTravelUuidV7Schema,
    status: exports.mmoommGateTransferStatusSchema,
    sourceWorldId: exports.mmoommGateTravelUuidV7Schema.optional(),
    sourceGateId: exports.mmoommGateTravelUuidV7Schema.optional(),
    destinationWorldId: exports.mmoommGateTravelUuidV7Schema.optional(),
    destinationGateId: exports.mmoommGateTravelUuidV7Schema.optional()
})
    .strict();
exports.mmoommGateTravelCommandResponseSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: exports.mmoommGateTravelUuidV7Schema,
    status: zod_1.z.literal('completed'),
    result: exports.mmoommGateTravelCommandResultSchema
})
    .strict();
const directoryNameSchema = zod_1.z.string().trim().min(1).max(160);
exports.mmoommGateDirectoryWorldSchema = zod_1.z
    .object({
    worldId: exports.mmoommGateTravelUuidV7Schema,
    code: zod_1.z.string().trim().min(1).max(64),
    nameEn: directoryNameSchema,
    nameRu: directoryNameSchema
})
    .strict();
exports.mmoommGateDirectoryGateSchema = zod_1.z
    .object({
    gateId: exports.mmoommGateTravelUuidV7Schema,
    code: zod_1.z.string().trim().min(1).max(128),
    nameEn: directoryNameSchema,
    nameRu: directoryNameSchema,
    routeCode: zod_1.z.string().trim().min(1).max(128),
    worldId: exports.mmoommGateTravelUuidV7Schema,
    destinationWorldId: exports.mmoommGateTravelUuidV7Schema
})
    .strict();
const TRAVEL_WORLD_CODES = new Set(['SOL', 'FRONTIER']);
/** Pairs only reciprocal, authorized gate rows and keeps the first travel loop scoped to Sol/Frontier. */
const buildMmoommGateTravelDestinations = (gates, worlds) => {
    const worldById = new Map(worlds.map((world) => [world.worldId, world]));
    const destinations = [];
    const seenPairs = new Set();
    for (const sourceGate of gates) {
        const sourceWorld = worldById.get(sourceGate.worldId);
        const destinationWorld = worldById.get(sourceGate.destinationWorldId);
        if (!sourceWorld ||
            !destinationWorld ||
            sourceWorld.worldId === destinationWorld.worldId ||
            !TRAVEL_WORLD_CODES.has(sourceWorld.code.toUpperCase()) ||
            !TRAVEL_WORLD_CODES.has(destinationWorld.code.toUpperCase())) {
            continue;
        }
        for (const destinationGate of gates) {
            if (destinationGate.worldId !== destinationWorld.worldId ||
                destinationGate.destinationWorldId !== sourceWorld.worldId ||
                destinationGate.routeCode !== sourceGate.routeCode ||
                destinationGate.gateId === sourceGate.gateId) {
                continue;
            }
            const pairKey = sourceGate.gateId + ':' + destinationGate.gateId;
            if (seenPairs.has(pairKey))
                continue;
            seenPairs.add(pairKey);
            destinations.push({
                sourceGateId: sourceGate.gateId,
                destinationGateId: destinationGate.gateId,
                sourceWorldId: sourceWorld.worldId,
                destinationWorldId: destinationWorld.worldId,
                routeCode: sourceGate.routeCode,
                sourceWorldCode: sourceWorld.code,
                destinationWorldCode: destinationWorld.code,
                sourceWorldNameEn: sourceWorld.nameEn,
                sourceWorldNameRu: sourceWorld.nameRu,
                destinationWorldNameEn: destinationWorld.nameEn,
                destinationWorldNameRu: destinationWorld.nameRu,
                sourceGateNameEn: sourceGate.nameEn,
                sourceGateNameRu: sourceGate.nameRu,
                destinationGateNameEn: destinationGate.nameEn,
                destinationGateNameRu: destinationGate.nameRu
            });
        }
    }
    return destinations.sort((left, right) => {
        const byDestination = left.destinationWorldCode.localeCompare(right.destinationWorldCode);
        if (byDestination !== 0)
            return byDestination;
        const bySource = left.sourceWorldCode.localeCompare(right.sourceWorldCode);
        if (bySource !== 0)
            return bySource;
        return left.destinationGateId.localeCompare(right.destinationGateId);
    });
};
exports.buildMmoommGateTravelDestinations = buildMmoommGateTravelDestinations;
//# sourceMappingURL=gateTravel.js.map