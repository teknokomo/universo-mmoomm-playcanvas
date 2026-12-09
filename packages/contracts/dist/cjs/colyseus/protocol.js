"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertMmoommCompatibleHandshake = exports.MmoommCompatibilityError = exports.MMOOMM_RUNTIME_ADAPTER_MANIFEST = exports.MMOOMM_SCHEMA_FINGERPRINT = exports.MMOOMM_SCHEMA_DESCRIPTOR = exports.MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE = exports.MMOOMM_PROTOCOL_VERSION = exports.MMOOMM_PRODUCT_VERSION = exports.MMOOMM_PRODUCT_ID = void 0;
const zod_1 = require("zod");
exports.MMOOMM_PRODUCT_ID = 'universo-mmoomm';
exports.MMOOMM_PRODUCT_VERSION = '0.1.0';
exports.MMOOMM_PROTOCOL_VERSION = 2;
exports.MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE = 'runtime.host.controller-lease-applied';
exports.MMOOMM_SCHEMA_DESCRIPTOR = 'fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number';
exports.MMOOMM_SCHEMA_FINGERPRINT = `mmoomm:${exports.MMOOMM_SCHEMA_DESCRIPTOR}`;
exports.MMOOMM_RUNTIME_ADAPTER_MANIFEST = {
    productId: exports.MMOOMM_PRODUCT_ID,
    productVersion: exports.MMOOMM_PRODUCT_VERSION,
    protocolVersion: exports.MMOOMM_PROTOCOL_VERSION,
    schemaFingerprint: exports.MMOOMM_SCHEMA_FINGERPRINT
};
const mmoommRoomHandshakeEnvelopeSchema = zod_1.z
    .object({
    protocolVersion: zod_1.z.number().int(),
    schemaFingerprint: zod_1.z.string().min(1),
    applicationId: zod_1.z.string().min(1),
    workspaceId: zod_1.z.string().min(1),
    productVersion: zod_1.z.string().min(1)
})
    .strict();
class MmoommCompatibilityError extends Error {
    code;
    constructor(code) {
        super(code);
        this.name = 'MmoommCompatibilityError';
        this.code = code;
    }
}
exports.MmoommCompatibilityError = MmoommCompatibilityError;
const assertMmoommCompatibleHandshake = (input, expected) => {
    const envelope = mmoommRoomHandshakeEnvelopeSchema.safeParse(input);
    if (!envelope.success)
        throw new MmoommCompatibilityError('MMOOMM_PROTOCOL_MISMATCH');
    const candidate = envelope.data;
    if (candidate.protocolVersion !== expected.protocolVersion) {
        throw new MmoommCompatibilityError('MMOOMM_PROTOCOL_MISMATCH');
    }
    if (candidate.schemaFingerprint !== expected.schemaFingerprint) {
        throw new MmoommCompatibilityError('MMOOMM_SCHEMA_MISMATCH');
    }
};
exports.assertMmoommCompatibleHandshake = assertMmoommCompatibleHandshake;
//# sourceMappingURL=protocol.js.map