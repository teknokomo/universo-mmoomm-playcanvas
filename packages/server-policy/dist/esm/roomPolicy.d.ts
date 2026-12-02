import { type MmoommMovementIntent, type MmoommRoomMovementPrimitives, type MmoommRoomSimulationOptions, type MmoommRoomSimulationShipRuntime, type MmoommRoomSimulationTick, type MmoommVector3 } from './roomSimulation.d.ts';
export type { MmoommAabbBox, MmoommFixedTickMovementOptions, MmoommFixedTickMovementResult, MmoommMovementIntent, MmoommMovementState, MmoommOccupiedEntity, MmoommOccupiedSphere, MmoommRoomMovementPrimitives, MmoommRoomSimulationOptions, MmoommRoomSimulationShipRuntime, MmoommRoomSimulationShipState, MmoommRoomSimulationState, MmoommRoomSimulationTick, MmoommSpawnSearchOptions, MmoommSweptBodyContact, MmoommSweptBodyContactOptions, MmoommVector3 } from './roomSimulation.d.ts';
/** Product-owned lifecycle and simulation policy with no Platformo or database dependencies. */
export interface MmoommServerRoomPolicyOptions extends MmoommRoomSimulationOptions {
    readonly roomConfigHash: string | null;
    readonly productVersion: string;
    readonly protocolVersion: number;
    readonly schemaFingerprint: string;
}
export interface MmoommRoomJoinEvent {
    readonly userId: string | null;
    readonly canControl: boolean;
    readonly shipId: string | null;
}
export interface MmoommRoomShipEvent {
    readonly userId: string;
    readonly shipId: string;
}
export interface MmoommRoomLeaveEvent extends MmoommRoomShipEvent {
    readonly removed: boolean;
}
export interface MmoommRoomMessageEvent extends MmoommRoomShipEvent {
    readonly message: 'intent';
    readonly intent: MmoommMovementIntent;
}
export interface MmoommServerRoomPolicy {
    readonly policyVersion: 2;
    onCreate(): void;
    onJoin(event: MmoommRoomJoinEvent): boolean;
    onShipCreated(event: MmoommRoomShipEvent): void;
    onDrop(event: MmoommRoomShipEvent): void;
    onReconnect(event: MmoommRoomShipEvent): boolean;
    onLeave(event: MmoommRoomLeaveEvent): void;
    onMessage(event: MmoommRoomMessageEvent): boolean;
    resolveSpawnPosition(ships: ReadonlyMap<string, MmoommRoomSimulationShipRuntime>): MmoommVector3 | null;
    simulateTick(tick: MmoommRoomSimulationTick): void;
    onDispose(): void;
}
/**
 * Creates a policy scoped to exactly one authoritative MMOOMM room.
 * Platformo performs authentication, transport and access rechecks; this policy
 * owns seat semantics, intent ordering and the authoritative MMOOMM simulation.
 */
export declare const createMmoommServerRoomPolicy: (options: MmoommServerRoomPolicyOptions, movementPrimitives: MmoommRoomMovementPrimitives) => MmoommServerRoomPolicy;
//# sourceMappingURL=roomPolicy.d.ts.map