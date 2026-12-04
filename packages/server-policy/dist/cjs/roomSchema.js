"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommSchemaClasses = void 0;
/** MMOOMM-owned Schema factory; field names, order, and wire types are stable. */
const createMmoommSchemaClasses = (SchemaBase, MapSchemaBase, defineTypes) => {
    class Vector3State extends SchemaBase {
        constructor() {
            super();
            this.x = 0;
            this.y = 0;
            this.z = 0;
        }
    }
    defineTypes(Vector3State, { x: 'number', y: 'number', z: 'number' });
    class ShipState extends SchemaBase {
        constructor() {
            super();
            this.shipId = '';
            this.displayName = '';
            this.connected = true;
            this.currentCommand = 'stop';
            this.currentCommandObjectId = '';
            this.lastProcessedInputSeq = 0;
            this.lastServerTick = 0;
            this.position = new Vector3State();
            this.velocity = new Vector3State();
            this.heading = new Vector3State();
            this.target = new Vector3State();
            this.hasTarget = false;
            this.speed = 0;
        }
    }
    defineTypes(ShipState, {
        shipId: 'string',
        displayName: 'string',
        connected: 'boolean',
        currentCommand: 'string',
        currentCommandObjectId: 'string',
        lastProcessedInputSeq: 'number',
        lastServerTick: 'number',
        position: Vector3State,
        velocity: Vector3State,
        heading: Vector3State,
        target: Vector3State,
        hasTarget: 'boolean',
        speed: 'number'
    });
    class FixedTickSceneState extends SchemaBase {
        constructor() {
            super();
            this.ships = new MapSchemaBase();
            this.serverTick = 0;
        }
    }
    defineTypes(FixedTickSceneState, { ships: { map: ShipState }, serverTick: 'number' });
    return { Vector3State, ShipState, FixedTickSceneState };
};
exports.createMmoommSchemaClasses = createMmoommSchemaClasses;
//# sourceMappingURL=roomSchema.js.map