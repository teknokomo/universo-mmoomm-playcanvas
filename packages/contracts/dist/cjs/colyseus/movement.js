"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommMovementIntentSchema = exports.mmoommMovementCommandSchema = void 0;
const zod_1 = require("zod");
const mmoommVector3Schema = zod_1.z
    .object({
    x: zod_1.z.number().finite(),
    y: zod_1.z.number().finite(),
    z: zod_1.z.number().finite()
})
    .strict();
const movementSequenceSchema = zod_1.z.number().int().min(1).max(2147483647);
const controllerIdSchema = zod_1.z.string().trim().min(1).max(128);
const fencingTokenSchema = zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
exports.mmoommMovementCommandSchema = zod_1.z.discriminatedUnion('type', [
    zod_1.z.object({ type: zod_1.z.literal('move_to_point'), target: mmoommVector3Schema }).strict(),
    zod_1.z.object({ type: zod_1.z.literal('move_to_object'), objectId: zod_1.z.string().trim().min(1).max(128) }).strict(),
    zod_1.z.object({ type: zod_1.z.literal('stop') }).strict()
]);
exports.mmoommMovementIntentSchema = zod_1.z.discriminatedUnion('type', [
    zod_1.z
        .object({
        type: zod_1.z.literal('move_to_point'),
        target: mmoommVector3Schema,
        seq: movementSequenceSchema,
        controllerId: controllerIdSchema,
        fencingToken: fencingTokenSchema
    })
        .strict(),
    zod_1.z
        .object({
        type: zod_1.z.literal('move_to_object'),
        objectId: zod_1.z.string().trim().min(1).max(128),
        seq: movementSequenceSchema,
        controllerId: controllerIdSchema,
        fencingToken: fencingTokenSchema
    })
        .strict(),
    zod_1.z
        .object({
        type: zod_1.z.literal('stop'),
        seq: movementSequenceSchema,
        controllerId: controllerIdSchema,
        fencingToken: fencingTokenSchema
    })
        .strict()
]);
//# sourceMappingURL=movement.js.map