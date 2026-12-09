import { z } from 'zod';
export const MMOOMM_PRODUCT_ID = 'universo-mmoomm';
export const MMOOMM_PRODUCT_VERSION = '0.1.0';
export const MMOOMM_PROTOCOL_VERSION = 2;
export const MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE = 'runtime.host.controller-lease-applied';
export const MMOOMM_SCHEMA_DESCRIPTOR = 'fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number';
export const MMOOMM_SCHEMA_FINGERPRINT = `mmoomm:${MMOOMM_SCHEMA_DESCRIPTOR}`;
export const MMOOMM_RUNTIME_ADAPTER_MANIFEST = {
    productId: MMOOMM_PRODUCT_ID,
    productVersion: MMOOMM_PRODUCT_VERSION,
    protocolVersion: MMOOMM_PROTOCOL_VERSION,
    schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT
};
const mmoommRoomHandshakeEnvelopeSchema = z
    .object({
    protocolVersion: z.number().int(),
    schemaFingerprint: z.string().min(1),
    applicationId: z.string().min(1),
    workspaceId: z.string().min(1),
    productVersion: z.string().min(1)
})
    .strict();
export class MmoommCompatibilityError extends Error {
    code;
    constructor(code) {
        super(code);
        this.name = 'MmoommCompatibilityError';
        this.code = code;
    }
}
export const assertMmoommCompatibleHandshake = (input, expected) => {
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
//# sourceMappingURL=protocol.js.map