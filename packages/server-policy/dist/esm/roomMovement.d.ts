import type { MmoommRoomMovementPrimitives } from './roomSimulation.d.ts';
export interface Vector3Like {
    x: number;
    y: number;
    z: number;
}
export interface AabbLike {
    center: Vector3Like;
    halfExtents: Vector3Like;
}
export interface FixedTickMovementState {
    position: Vector3Like;
    velocity: Vector3Like;
    target: Vector3Like | null;
    speed: number;
}
export interface FixedTickMovementOptions {
    cruiseSpeed: number;
    acceleration: number;
    deceleration: number;
    arrivalRadius: number;
    guards?: readonly AabbLike[];
    controlledHalfExtents?: Vector3Like;
    occupiedEntities?: readonly OccupiedEntityLike[];
    bodyRadius?: number;
    collisionSafetyMargin?: number;
}
export interface FixedTickMovementResult {
    state: FixedTickMovementState;
    arrived: boolean;
    blocked: boolean;
}
export interface OccupiedEntityLike {
    position: Vector3Like;
    radius: number;
    halfExtents?: Vector3Like;
    heading?: Vector3Like;
}
export interface SweptOrientedBodyContactOptions {
    leftFrom: Vector3Like;
    leftTo: Vector3Like;
    leftHalfExtents: Vector3Like;
    leftHeading: Vector3Like;
    rightFrom: Vector3Like;
    rightTo: Vector3Like;
    rightHalfExtents: Vector3Like;
    rightHeading: Vector3Like;
    clearance?: number;
}
export interface SweptOrientedBodyContactResult {
    left: Vector3Like;
    right: Vector3Like;
    contactTime: number;
}
export interface SpawnSearchOptions {
    origin: Vector3Like;
    blockers?: readonly AabbLike[];
    occupiedEntities?: readonly OccupiedEntityLike[];
    bodyRadius: number;
    safetyMargin: number;
    maxAttempts: number;
    ringSpacing: number;
}
export declare const cloneVector3: (value: Vector3Like) => Vector3Like;
export declare const createVector3: (x?: number, y?: number, z?: number) => Vector3Like;
export declare const addVector3: (a: Vector3Like, b: Vector3Like) => Vector3Like;
export declare const subtractVector3: (a: Vector3Like, b: Vector3Like) => Vector3Like;
export declare const scaleVector3: (value: Vector3Like, scale: number) => Vector3Like;
export declare const dotVector3: (a: Vector3Like, b: Vector3Like) => number;
export declare const crossVector3: (a: Vector3Like, b: Vector3Like) => Vector3Like;
export declare const vector3Length: (value: Vector3Like) => number;
export declare const vector3BoundingRadius: (value: Vector3Like) => number;
export declare const normalizeVector3: (value: Vector3Like) => Vector3Like;
export declare const distanceVector3: (a: Vector3Like, b: Vector3Like) => number;
export declare const isPointInsideAabb: (point: Vector3Like, box: AabbLike) => boolean;
export declare const distanceToAabbSurface: (point: Vector3Like, box: AabbLike) => number;
export declare const expandAabb: (box: AabbLike, halfExtents: Vector3Like | undefined) => AabbLike;
export declare const resolveOrientedBodyHalfExtents: (halfExtents: Vector3Like | undefined, direction: Vector3Like | undefined) => Vector3Like | undefined;
export declare const orientedBodyBoxesOverlap: (leftCenter: Vector3Like, leftHalfExtents: Vector3Like, leftHeading: Vector3Like | undefined, rightCenter: Vector3Like, rightHalfExtents: Vector3Like, rightHeading: Vector3Like | undefined) => boolean;
export declare const resolveSweptOrientedBodyContact: (options: SweptOrientedBodyContactOptions) => SweptOrientedBodyContactResult | null;
export declare const expandAabbForOrientedBody: (box: AabbLike, halfExtents: Vector3Like | undefined, direction: Vector3Like | undefined) => AabbLike;
export declare const resolveOccupiedEntityAabb: (occupied: OccupiedEntityLike) => AabbLike | null;
export declare const isBodyClearOfAabb: (position: Vector3Like, bodyRadius: number, blocker: AabbLike, safetyMargin?: number) => boolean;
export declare const isBodyClearOfOccupiedEntity: (position: Vector3Like, bodyRadius: number, occupied: OccupiedEntityLike, safetyMargin?: number) => boolean;
export declare const distancePointToSegment: (point: Vector3Like, from: Vector3Like, to: Vector3Like) => number;
export declare const segmentIntersectsOccupiedEntity: (from: Vector3Like, to: Vector3Like, bodyRadius: number, occupied: OccupiedEntityLike, safetyMargin?: number, bodyHalfExtents?: Vector3Like) => boolean;
export declare const isSpawnPositionFree: (position: Vector3Like, options: Omit<SpawnSearchOptions, "origin" | "maxAttempts" | "ringSpacing">) => boolean;
export declare const findFreeSpawnPosition: (options: SpawnSearchOptions) => Vector3Like | null;
export declare const segmentIntersectsAabb: (from: Vector3Like, to: Vector3Like, box: AabbLike) => boolean;
export declare const rayAabbEntryDistance: (from: Vector3Like, target: Vector3Like, box: AabbLike) => number | null;
export declare const resolveSafeTargetOutsideGuards: (from: Vector3Like, target: Vector3Like, guards: readonly AabbLike[] | undefined, controlledHalfExtents?: Vector3Like, clearance?: number) => Vector3Like;
export declare const resolveSafeTargetOutsideOccupiedEntities: (from: Vector3Like, target: Vector3Like, occupiedEntities: readonly OccupiedEntityLike[] | undefined, controlledHalfExtents?: Vector3Like, bodyRadius?: number, clearance?: number) => Vector3Like;
export declare const createStoppedMovementState: (position: Vector3Like) => FixedTickMovementState;
export declare const applyMoveToPointIntent: (state: FixedTickMovementState, target: Vector3Like) => FixedTickMovementState;
export declare const applyStopIntent: (state: FixedTickMovementState) => FixedTickMovementState;
export declare const stepFixedTickMovement: (state: FixedTickMovementState, deltaSeconds: number, options: FixedTickMovementOptions) => FixedTickMovementResult;
/** Product-owned movement, spawn, and collision primitives used by the room policy. */
export declare const createMmoommRoomMovementPrimitives: () => MmoommRoomMovementPrimitives;
//# sourceMappingURL=roomMovement.d.ts.map