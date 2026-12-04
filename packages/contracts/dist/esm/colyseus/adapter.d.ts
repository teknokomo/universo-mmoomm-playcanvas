/** Schema-only contract factory; the root adapter composes this with server policy. */
export declare const createMmoommSchemaAdapter: () => {
    manifest: {
        readonly productId: "universo-mmoomm";
        readonly productVersion: "0.1.0";
        readonly protocolVersion: 1;
        readonly schemaFingerprint: "mmoomm:fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number";
    };
    createSchemaClasses: (SchemaBase: new () => object, MapSchemaBase: new () => import("./schema.d.ts").MmoommFixedTickSceneState["ships"], defineTypes: (type: unknown, fields: Record<string, unknown>) => void) => import("./schema.d.ts").MmoommSchemaFactoryResult;
};
//# sourceMappingURL=adapter.d.ts.map