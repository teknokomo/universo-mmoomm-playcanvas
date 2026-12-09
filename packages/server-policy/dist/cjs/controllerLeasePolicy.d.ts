export type MmoommControllerLeaseShipSnapshot = Readonly<{
    shipId: string;
    ownerUserId: string;
}>;
export type MmoommControllerLease = Readonly<{
    controllerId: string;
    ownerUserId: string;
    fencingToken: number;
    acquiredAtMs: number;
    expiresAtMs: number;
    lastRenewedAtMs?: number;
}>;
/** A host-provided lease snapshot. Its fencing token must survive host restarts. */
export type MmoommControllerLeaseState = Readonly<{
    shipId: string;
    ownerUserId: string;
    fencingToken: number;
    lease: MmoommControllerLease | null;
}>;
export type MmoommControllerLeaseCommand = Readonly<{
    type: 'acquire';
    ship: MmoommControllerLeaseShipSnapshot;
    actorUserId: string;
    controllerId: string;
    nowMs: number;
    leaseDurationMs: number;
}> | Readonly<{
    type: 'renew';
    ship: MmoommControllerLeaseShipSnapshot;
    actorUserId: string;
    controllerId: string;
    fencingToken: number;
    nowMs: number;
    leaseDurationMs: number;
}> | Readonly<{
    type: 'revoke';
    ship: MmoommControllerLeaseShipSnapshot;
    actorUserId: string;
    controllerId: string;
    fencingToken: number;
    nowMs: number;
}> | Readonly<{
    type: 'expire';
    ship: MmoommControllerLeaseShipSnapshot;
    fencingToken: number;
    nowMs: number;
}>;
/** A compare-and-set intent for the host persistence bridge; this package never executes it. */
export type MmoommControllerLeaseHostCommand = Readonly<{
    type: 'compare_and_set_controller_lease';
    expectedState: MmoommControllerLeaseState;
    nextState: MmoommControllerLeaseState;
}>;
export type MmoommControllerLeaseFailureCode = 'INVALID_STATE' | 'INVALID_COMMAND' | 'INVALID_SHIP_SNAPSHOT' | 'SHIP_SNAPSHOT_MISMATCH' | 'SHIP_OWNERSHIP_MISMATCH' | 'INVALID_CONTROLLER_ID' | 'INVALID_TIMESTAMP' | 'INVALID_LEASE_DURATION' | 'LEASE_HELD' | 'LEASE_NOT_ACTIVE' | 'LEASE_EXPIRED' | 'LEASE_NOT_EXPIRED' | 'CONTROLLER_MISMATCH' | 'STALE_FENCING_TOKEN' | 'FENCING_TOKEN_EXHAUSTED' | 'TIMESTAMP_OUT_OF_ORDER';
export type MmoommControllerLeaseResult = Readonly<{
    ok: true;
    state: MmoommControllerLeaseState;
    lease: MmoommControllerLease | null;
    changed: boolean;
    hostCommands: readonly MmoommControllerLeaseHostCommand[];
}> | Readonly<{
    ok: false;
    state: MmoommControllerLeaseState;
    code: MmoommControllerLeaseFailureCode;
    hostCommands: readonly [];
}>;
export type MmoommControllerWriteCheck = Readonly<{
    ok: true;
    lease: MmoommControllerLease;
}> | Readonly<{
    ok: false;
    code: MmoommControllerLeaseFailureCode;
}>;
/** Creates a detached lease snapshot for new state or host-provided recovery state. */
export declare const createMmoommControllerLeaseState: (snapshot: Readonly<{
    shipId: string;
    ownerUserId: string;
    fencingToken?: number;
    lease?: MmoommControllerLease | null;
}>) => MmoommControllerLeaseState;
/** Applies one acquire, renew, revoke, or expiry command without storing state. */
export declare const transitionMmoommControllerLease: (state: MmoommControllerLeaseState, command: MmoommControllerLeaseCommand) => MmoommControllerLeaseResult;
/** Rejects a write unless its owner, controller, lease lifetime, and fencing token are current. */
export declare const authorizeMmoommControllerWrite: (state: MmoommControllerLeaseState, input: Readonly<{
    ship: MmoommControllerLeaseShipSnapshot;
    actorUserId: string;
    controllerId: string;
    fencingToken: number;
    nowMs: number;
}>) => MmoommControllerWriteCheck;
//# sourceMappingURL=controllerLeasePolicy.d.ts.map