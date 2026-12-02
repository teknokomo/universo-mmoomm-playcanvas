import type { MmoommVector3 } from './protocol.d.ts';
export type MmoommVector3State = MmoommVector3;
export interface MmoommShipState {
    shipId: string;
    displayName: string;
    connected: boolean;
    currentCommand: string;
    currentCommandObjectId: string;
    lastProcessedInputSeq: number;
    lastServerTick: number;
    position: MmoommVector3State;
    velocity: MmoommVector3State;
    heading: MmoommVector3State;
    target: MmoommVector3State;
    hasTarget: boolean;
    speed: number;
}
export interface MmoommFixedTickSceneState {
    ships: Map<string, MmoommShipState>;
    serverTick: number;
}
export interface MmoommSchemaFactoryResult {
    Vector3State: new () => MmoommVector3State;
    ShipState: new () => MmoommShipState;
    FixedTickSceneState: new () => MmoommFixedTickSceneState;
}
export declare const createMmoommSchemaClasses: (SchemaBase: new () => object, MapSchemaBase: new () => MmoommFixedTickSceneState["ships"], defineTypes: (type: unknown, fields: Record<string, unknown>) => void) => MmoommSchemaFactoryResult;
//# sourceMappingURL=schema.d.ts.map