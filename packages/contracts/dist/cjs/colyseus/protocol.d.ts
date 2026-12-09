export declare const MMOOMM_PRODUCT_ID: "universo-mmoomm";
export declare const MMOOMM_PRODUCT_VERSION: "0.1.0";
export declare const MMOOMM_PROTOCOL_VERSION: 2;
export declare const MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE: "runtime.host.controller-lease-applied";
export declare const MMOOMM_SCHEMA_DESCRIPTOR: "fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number";
export declare const MMOOMM_SCHEMA_FINGERPRINT: "mmoomm:fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number";
export declare const MMOOMM_RUNTIME_ADAPTER_MANIFEST: {
    readonly productId: "universo-mmoomm";
    readonly productVersion: "0.1.0";
    readonly protocolVersion: 2;
    readonly schemaFingerprint: "mmoomm:fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number";
};
export interface MmoommVector3 {
    x: number;
    y: number;
    z: number;
}
export interface MmoommRoomHandshake {
    protocolVersion: typeof MMOOMM_PROTOCOL_VERSION;
    schemaFingerprint: typeof MMOOMM_SCHEMA_FINGERPRINT;
    applicationId: string;
    workspaceId: string;
    productVersion: string;
}
export declare class MmoommCompatibilityError extends Error {
    readonly code: 'MMOOMM_PROTOCOL_MISMATCH' | 'MMOOMM_SCHEMA_MISMATCH';
    constructor(code: MmoommCompatibilityError['code']);
}
export declare const assertMmoommCompatibleHandshake: (input: unknown, expected: Pick<MmoommRoomHandshake, "protocolVersion" | "schemaFingerprint">) => asserts input is MmoommRoomHandshake;
//# sourceMappingURL=protocol.d.ts.map