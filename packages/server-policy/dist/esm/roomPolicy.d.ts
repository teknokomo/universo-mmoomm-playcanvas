/** Product-owned room policy. It deliberately has no Platformo or database dependencies. */
export interface MmoommServerRoomPolicyOptions {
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
export interface MmoommMovementIntent {
    readonly type: 'move_to_point' | 'move_to_object' | 'stop';
    readonly seq: number;
    readonly target?: {
        readonly x: number;
        readonly y: number;
        readonly z: number;
    };
    readonly objectId?: string;
}
export interface MmoommRoomMessageEvent extends MmoommRoomShipEvent {
    readonly message: 'intent';
    readonly intent: MmoommMovementIntent;
}
export interface MmoommServerRoomPolicy {
    readonly policyVersion: 1;
    onCreate(): void;
    onJoin(event: MmoommRoomJoinEvent): boolean;
    onShipCreated(event: MmoommRoomShipEvent): void;
    onDrop(event: MmoommRoomShipEvent): void;
    onReconnect(event: MmoommRoomShipEvent): boolean;
    onLeave(event: MmoommRoomLeaveEvent): void;
    onMessage(event: MmoommRoomMessageEvent): boolean;
    onDispose(): void;
}
/**
 * Creates a policy scoped to exactly one authoritative MMOOMM room.
 * Platformo performs authentication and transport; this policy owns product
 * seat semantics and rejects reordered/forged movement intents.
 */
export declare const createMmoommServerRoomPolicy: (options: MmoommServerRoomPolicyOptions) => MmoommServerRoomPolicy;
//# sourceMappingURL=roomPolicy.d.ts.map