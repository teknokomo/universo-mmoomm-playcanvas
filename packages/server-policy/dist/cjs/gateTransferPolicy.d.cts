export type MmoommGateTransferStatus = 'reserved' | 'committed' | 'recovering' | 'arrived' | 'cancelled';
export type MmoommGateTransferShipSnapshot = Readonly<{
    shipId: string;
    ownerUserId: string;
    worldId: string;
}>;
export type MmoommGateTransferGateSnapshot = Readonly<{
    gateId: string;
    worldId: string;
}>;
/** A host-resolved transfer record accepted by the pure gate policy. */
export type MmoommGateTransfer = Readonly<{
    transferId: string;
    shipId: string;
    ownerUserId: string;
    sourceWorldId: string;
    sourceGateId: string;
    destinationWorldId: string;
    destinationGateId: string;
    status: MmoommGateTransferStatus;
    reservedAtMs: number;
    committedAtMs?: number;
    recoveringAtMs?: number;
    arrivedAtMs?: number;
    cancelledAtMs?: number;
}>;
/** The transfer records visible to one pure state-machine invocation. */
export type MmoommGateTransferState = Readonly<{
    transfers: readonly MmoommGateTransfer[];
}>;
export type MmoommGateTransferCommand = Readonly<{
    type: 'reserve';
    transferId: string;
    actorUserId: string;
    ship: MmoommGateTransferShipSnapshot;
    sourceWorldId: string;
    sourceGate: MmoommGateTransferGateSnapshot;
    destinationWorldId: string;
    destinationGate: MmoommGateTransferGateSnapshot;
    nowMs: number;
}> | Readonly<{
    type: 'commit' | 'arrive' | 'cancel' | 'recover';
    transferId: string;
    actorUserId: string;
    ship: MmoommGateTransferShipSnapshot;
    nowMs: number;
}>;
/** A compare-and-set intent for the host persistence bridge; this package never executes it. */
export type MmoommGateTransferHostCommand = Readonly<{
    type: 'compare_and_set_transfer';
    expectedStatus: MmoommGateTransferStatus | null;
    transfer: MmoommGateTransfer;
}>;
export type MmoommGateTransferFailureCode = 'INVALID_STATE' | 'INVALID_COMMAND' | 'INVALID_TRANSFER_ID' | 'INVALID_SHIP_SNAPSHOT' | 'INVALID_GATE_SNAPSHOT' | 'INVALID_TIMESTAMP' | 'SHIP_OWNERSHIP_MISMATCH' | 'SOURCE_WORLD_MISMATCH' | 'DESTINATION_WORLD_MISMATCH' | 'CROSS_WORLD_REQUIRED' | 'TRANSFER_ID_CONFLICT' | 'TRANSFER_NOT_FOUND' | 'TRANSFER_SHIP_MISMATCH' | 'SHIP_WORLD_MISMATCH' | 'INVALID_TRANSITION' | 'TIMESTAMP_OUT_OF_ORDER';
export type MmoommGateTransferResult = Readonly<{
    ok: true;
    state: MmoommGateTransferState;
    transfer: MmoommGateTransfer;
    changed: boolean;
    hostCommands: readonly MmoommGateTransferHostCommand[];
}> | Readonly<{
    ok: false;
    state: MmoommGateTransferState;
    code: MmoommGateTransferFailureCode;
    hostCommands: readonly [];
}>;
/** Creates an empty, immutable transfer snapshot. */
export declare const createMmoommGateTransferState: () => MmoommGateTransferState;
/** Applies one reserve, commit, arrival, cancellation, or recovery command without side effects. */
export declare const transitionMmoommGateTransfer: (state: MmoommGateTransferState, command: MmoommGateTransferCommand) => MmoommGateTransferResult;
//# sourceMappingURL=gateTransferPolicy.d.ts.map