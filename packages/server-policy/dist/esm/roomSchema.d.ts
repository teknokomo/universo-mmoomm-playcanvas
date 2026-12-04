import type { MmoommVector3 } from './roomSimulation.d.ts';
export interface MmoommRoomShipState {
    shipId: string;
    displayName: string;
    connected: boolean;
    currentCommand: string;
    currentCommandObjectId: string;
    lastProcessedInputSeq: number;
    lastServerTick: number;
    position: MmoommVector3;
    velocity: MmoommVector3;
    heading: MmoommVector3;
    target: MmoommVector3;
    hasTarget: boolean;
    speed: number;
}
export interface MmoommRoomState {
    ships: Map<string, MmoommRoomShipState>;
    serverTick: number;
}
/** MMOOMM-owned Schema factory; field names, order, and wire types are stable. */
export declare const createMmoommSchemaClasses: (SchemaBase: new () => object, MapSchemaBase: new () => unknown, defineTypes: (type: unknown, fields: Record<string, unknown>) => void) => {
    Vector3State: {
        new (): {
            x: number;
            y: number;
            z: number;
        };
    };
    ShipState: {
        new (): {
            shipId: string;
            displayName: string;
            connected: boolean;
            currentCommand: string;
            currentCommandObjectId: string;
            lastProcessedInputSeq: number;
            lastServerTick: number;
            position: MmoommVector3;
            velocity: MmoommVector3;
            heading: MmoommVector3;
            target: MmoommVector3;
            hasTarget: boolean;
            speed: number;
        };
    };
    FixedTickSceneState: {
        new (): {
            ships: Map<string, MmoommRoomShipState>;
            serverTick: number;
        };
    };
};
//# sourceMappingURL=roomSchema.d.ts.map