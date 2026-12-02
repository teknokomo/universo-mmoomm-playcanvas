export interface MmoommVector3 {
    x: number;
    y: number;
    z: number;
}
export interface MmoommAabbBox {
    center: MmoommVector3;
    halfExtents: MmoommVector3;
}
export interface MmoommOccupiedEntity {
    position: MmoommVector3;
    radius: number;
    halfExtents?: MmoommVector3;
    heading?: MmoommVector3;
}
export interface MmoommOccupiedSphere extends MmoommOccupiedEntity {
    code: string;
}
export interface MmoommMovementIntent {
    readonly type: 'move_to_point' | 'move_to_object' | 'stop';
    readonly seq: number;
    readonly target?: MmoommVector3;
    readonly objectId?: string;
}
export interface MmoommMovementState {
    position: MmoommVector3;
    velocity: MmoommVector3;
    target: MmoommVector3 | null;
    speed: number;
}
export interface MmoommMovementCommandState {
    type: MmoommMovementIntent['type'];
    objectId: string;
}
export interface MmoommRoomSimulationOptions {
    initialPosition: MmoommVector3;
    targetObjects: Readonly<Record<string, MmoommVector3>>;
    guardBoxes: readonly MmoommAabbBox[];
    occupiedSpheres: readonly MmoommOccupiedSphere[];
    controlledHalfExtents: MmoommVector3;
    spawnSafetyMargin: number;
    spawnMaxAttempts: number;
    spawnRingSpacing: number;
    cruiseSpeed: number;
    acceleration: number;
    deceleration: number;
    arrivalRadius: number;
}
export interface MmoommSpawnSearchOptions {
    origin: MmoommVector3;
    blockers?: readonly MmoommAabbBox[];
    occupiedEntities?: readonly MmoommOccupiedEntity[];
    bodyRadius: number;
    safetyMargin: number;
    maxAttempts: number;
    ringSpacing: number;
}
export interface MmoommFixedTickMovementOptions {
    cruiseSpeed: number;
    acceleration: number;
    deceleration: number;
    arrivalRadius: number;
    guards: readonly MmoommAabbBox[];
    occupiedEntities: readonly MmoommOccupiedEntity[];
    bodyRadius: number;
    controlledHalfExtents: MmoommVector3;
}
export interface MmoommFixedTickMovementResult {
    state: MmoommMovementState;
    arrived: boolean;
    blocked: boolean;
}
export interface MmoommSweptBodyContactOptions {
    leftFrom: MmoommVector3;
    leftTo: MmoommVector3;
    leftHalfExtents: MmoommVector3;
    leftHeading: MmoommVector3;
    rightFrom: MmoommVector3;
    rightTo: MmoommVector3;
    rightHalfExtents: MmoommVector3;
    rightHeading: MmoommVector3;
}
export interface MmoommSweptBodyContact {
    left: MmoommVector3;
    right: MmoommVector3;
    contactTime: number;
}
/** Generic movement operations supplied by the trusted host adapter boundary. */
export interface MmoommRoomMovementPrimitives {
    applyMoveToPointIntent(state: MmoommMovementState, target: MmoommVector3): MmoommMovementState;
    applyStopIntent(state: MmoommMovementState): MmoommMovementState;
    createStoppedMovementState(position: MmoommVector3): MmoommMovementState;
    findFreeSpawnPosition(options: MmoommSpawnSearchOptions): MmoommVector3 | null;
    resolveSafeTargetOutsideGuards(from: MmoommVector3, target: MmoommVector3, guards: readonly MmoommAabbBox[], controlledHalfExtents: MmoommVector3, clearance: number): MmoommVector3;
    resolveSafeTargetOutsideOccupiedEntities(from: MmoommVector3, target: MmoommVector3, occupiedEntities: readonly MmoommOccupiedEntity[], controlledHalfExtents: MmoommVector3, bodyRadius: number): MmoommVector3;
    stepFixedTickMovement(state: MmoommMovementState, deltaSeconds: number, options: MmoommFixedTickMovementOptions): MmoommFixedTickMovementResult;
    orientedBodyBoxesOverlap(leftPosition: MmoommVector3, leftHalfExtents: MmoommVector3, leftHeading: MmoommVector3, rightPosition: MmoommVector3, rightHalfExtents: MmoommVector3, rightHeading: MmoommVector3): boolean;
    resolveSweptOrientedBodyContact(options: MmoommSweptBodyContactOptions): MmoommSweptBodyContact | null;
}
export interface MmoommRoomSimulationShipRuntime {
    shipId: string;
    movement: MmoommMovementState;
    heading: MmoommVector3;
    currentCommand: MmoommMovementCommandState;
    inputQueue: MmoommMovementIntent[];
    reconnectingUntil: number | null;
}
export interface MmoommRoomSimulationShipState {
    shipId: string;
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
export interface MmoommRoomSimulationState {
    ships: {
        get(shipId: string): MmoommRoomSimulationShipState | undefined;
    };
    serverTick: number;
}
export interface MmoommRoomSimulationTick {
    ships: Map<string, MmoommRoomSimulationShipRuntime>;
    state: MmoommRoomSimulationState;
    deltaMs: number;
}
export interface MmoommRoomSimulation {
    resolveSpawnPosition(ships: ReadonlyMap<string, MmoommRoomSimulationShipRuntime>): MmoommVector3 | null;
    simulateTick(tick: MmoommRoomSimulationTick): void;
}
export declare const createMmoommRoomSimulation: (options: MmoommRoomSimulationOptions, primitives: MmoommRoomMovementPrimitives) => MmoommRoomSimulation;
//# sourceMappingURL=roomSimulation.d.ts.map