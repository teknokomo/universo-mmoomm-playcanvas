"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommNavigationSnapshotResponseSchema = exports.mmoommNavigationSnapshotResultSchema = exports.mmoommNavigationGateSchema = exports.mmoommNavigationTransferSchema = exports.mmoommNavigationWorldSchema = exports.mmoommNavigationCommandSchema = exports.mmoommNavigationUuidV7Schema = exports.MMOOMM_NAVIGATION_COMMAND_NAME = void 0;
const zod_1 = require("zod");
exports.MMOOMM_NAVIGATION_COMMAND_NAME = 'mmoomm.navigation.snapshot';
exports.mmoommNavigationUuidV7Schema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
const localizedNameSchema = zod_1.z.object({ en: zod_1.z.string().trim().min(1).max(256), ru: zod_1.z.string().trim().min(1).max(256) }).strict();
exports.mmoommNavigationCommandSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: exports.mmoommNavigationUuidV7Schema,
    scope: zod_1.z.literal('runtime'),
    commandName: zod_1.z.literal(exports.MMOOMM_NAVIGATION_COMMAND_NAME),
    payload: zod_1.z.object({}).strict()
})
    .strict();
exports.mmoommNavigationWorldSchema = zod_1.z
    .object({
    id: exports.mmoommNavigationUuidV7Schema,
    code: zod_1.z.string().trim().min(1).max(64),
    name: localizedNameSchema,
    isCurrent: zod_1.z.boolean()
})
    .strict();
exports.mmoommNavigationTransferSchema = zod_1.z
    .object({
    id: exports.mmoommNavigationUuidV7Schema,
    sourceGateId: exports.mmoommNavigationUuidV7Schema,
    destinationGateId: exports.mmoommNavigationUuidV7Schema,
    status: zod_1.z.enum(['reserved', 'committed', 'recovering'])
})
    .strict();
exports.mmoommNavigationGateSchema = zod_1.z
    .object({
    id: exports.mmoommNavigationUuidV7Schema,
    name: localizedNameSchema,
    routeCode: zod_1.z.string().trim().min(1).max(64),
    destinationGateId: exports.mmoommNavigationUuidV7Schema,
    destinationWorldId: exports.mmoommNavigationUuidV7Schema,
    destinationWorldName: localizedNameSchema,
    distance: zod_1.z.number().finite().min(0).max(300_000),
    interactionRange: zod_1.z.number().finite().positive().max(300_000),
    inRange: zod_1.z.boolean()
})
    .strict();
const navigationBaseSchema = {
    shipName: localizedNameSchema,
    currentWorld: exports.mmoommNavigationWorldSchema,
    worlds: zod_1.z.array(exports.mmoommNavigationWorldSchema).min(1).max(64),
    activeTransfer: exports.mmoommNavigationTransferSchema.nullable(),
    hasPilotControl: zod_1.z.boolean()
};
const noShipResultSchema = zod_1.z
    .object({ status: zod_1.z.literal('ship_required'), worlds: zod_1.z.array(exports.mmoommNavigationWorldSchema).min(1).max(64), gates: zod_1.z.tuple([]) })
    .strict();
const sessionUnavailableResultSchema = zod_1.z
    .object({
    ...navigationBaseSchema,
    status: zod_1.z.literal('session_unavailable'),
    gates: zod_1.z.tuple([])
})
    .strict();
const readyResultSchema = zod_1.z
    .object({
    ...navigationBaseSchema,
    status: zod_1.z.literal('ready'),
    gates: zod_1.z.array(exports.mmoommNavigationGateSchema).max(256)
})
    .strict();
exports.mmoommNavigationSnapshotResultSchema = zod_1.z.discriminatedUnion('status', [
    noShipResultSchema,
    sessionUnavailableResultSchema,
    readyResultSchema
]);
exports.mmoommNavigationSnapshotResponseSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: exports.mmoommNavigationUuidV7Schema,
    status: zod_1.z.literal('completed'),
    result: exports.mmoommNavigationSnapshotResultSchema
})
    .strict();
//# sourceMappingURL=navigation.js.map