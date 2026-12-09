"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommShipIntegrityUpdatedMessageSchema = exports.MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE = void 0;
const zod_1 = require("zod");
exports.MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE = 'mmoomm_ship_integrity_updated';
const uuidV7Schema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
exports.mmoommShipIntegrityUpdatedMessageSchema = zod_1.z
    .strictObject({
    operationId: uuidV7Schema,
    shipId: uuidV7Schema,
    revision: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    integrity: zod_1.z.number().int().min(0).max(100_000),
    maxIntegrity: zod_1.z.number().int().min(1).max(100_000),
    disabled: zod_1.z.boolean()
})
    .refine((message) => message.integrity <= message.maxIntegrity && message.disabled === (message.integrity === 0));
//# sourceMappingURL=shipIntegrity.js.map