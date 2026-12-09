"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transitionMmoommGateTransfer = exports.createMmoommGateTransferState = void 0;
const isIdentifier = (value) => typeof value === 'string' && value.trim().length > 0;
const isTimestamp = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isStatus = (value) => value === 'reserved' || value === 'committed' || value === 'recovering' || value === 'arrived' || value === 'cancelled';
const isValidTransfer = (transfer) => {
    if (!transfer || typeof transfer !== 'object' || Array.isArray(transfer))
        return false;
    if (!isIdentifier(transfer.transferId) ||
        !isIdentifier(transfer.shipId) ||
        !isIdentifier(transfer.ownerUserId) ||
        !isIdentifier(transfer.sourceWorldId) ||
        !isIdentifier(transfer.sourceGateId) ||
        !isIdentifier(transfer.destinationWorldId) ||
        !isIdentifier(transfer.destinationGateId) ||
        !isTimestamp(transfer.reservedAtMs) ||
        !isStatus(transfer.status) ||
        transfer.sourceWorldId === transfer.destinationWorldId) {
        return false;
    }
    if (transfer.committedAtMs !== undefined && (!isTimestamp(transfer.committedAtMs) || transfer.committedAtMs < transfer.reservedAtMs)) {
        return false;
    }
    if (transfer.recoveringAtMs !== undefined &&
        (!isTimestamp(transfer.recoveringAtMs) || transfer.committedAtMs === undefined || transfer.recoveringAtMs < transfer.committedAtMs)) {
        return false;
    }
    if (transfer.arrivedAtMs !== undefined &&
        (!isTimestamp(transfer.arrivedAtMs) ||
            transfer.committedAtMs === undefined ||
            transfer.arrivedAtMs < transfer.committedAtMs ||
            (transfer.recoveringAtMs !== undefined && transfer.arrivedAtMs < transfer.recoveringAtMs))) {
        return false;
    }
    if (transfer.cancelledAtMs !== undefined && (!isTimestamp(transfer.cancelledAtMs) || transfer.cancelledAtMs < transfer.reservedAtMs)) {
        return false;
    }
    if ((transfer.status === 'committed' || transfer.status === 'recovering' || transfer.status === 'arrived') &&
        transfer.committedAtMs === undefined) {
        return false;
    }
    if (transfer.status === 'recovering' && transfer.recoveringAtMs === undefined)
        return false;
    if (transfer.status === 'arrived' && transfer.arrivedAtMs === undefined)
        return false;
    if (transfer.status === 'cancelled' && transfer.cancelledAtMs === undefined)
        return false;
    if (transfer.status === 'reserved' && transfer.committedAtMs !== undefined)
        return false;
    if (transfer.status === 'committed' && (transfer.recoveringAtMs !== undefined || transfer.arrivedAtMs !== undefined))
        return false;
    if (transfer.status === 'recovering' && transfer.arrivedAtMs !== undefined)
        return false;
    if (transfer.status === 'cancelled' && transfer.committedAtMs !== undefined)
        return false;
    if (transfer.status !== 'cancelled' && transfer.cancelledAtMs !== undefined)
        return false;
    return true;
};
const isValidState = (state) => {
    if (!state || !Array.isArray(state.transfers))
        return false;
    const ids = new Set();
    for (const transfer of state.transfers) {
        if (!isValidTransfer(transfer) || ids.has(transfer.transferId))
            return false;
        ids.add(transfer.transferId);
    }
    return true;
};
const freezeTransfer = (transfer) => Object.freeze({ ...transfer });
/** Creates an empty, immutable transfer snapshot. */
const createMmoommGateTransferState = () => Object.freeze({ transfers: Object.freeze([]) });
exports.createMmoommGateTransferState = createMmoommGateTransferState;
const failure = (state, code) => ({
    ok: false,
    state,
    code,
    hostCommands: []
});
const unchanged = (state, transfer) => ({
    ok: true,
    state,
    transfer,
    changed: false,
    hostCommands: []
});
const changed = (state, transfer, expectedStatus) => {
    const savedTransfer = freezeTransfer(transfer);
    const currentIndex = state.transfers.findIndex((item) => item.transferId === transfer.transferId);
    const transfers = [...state.transfers];
    if (currentIndex < 0)
        transfers.push(savedTransfer);
    else
        transfers[currentIndex] = savedTransfer;
    const nextState = Object.freeze({ transfers: Object.freeze(transfers) });
    return {
        ok: true,
        state: nextState,
        transfer: savedTransfer,
        changed: true,
        hostCommands: [Object.freeze({ type: 'compare_and_set_transfer', expectedStatus, transfer: savedTransfer })]
    };
};
const validateActorAndShip = (transfer, command) => {
    if (!command.ship ||
        !isIdentifier(command.actorUserId) ||
        !isIdentifier(command.ship.shipId) ||
        !isIdentifier(command.ship.ownerUserId) ||
        !isIdentifier(command.ship.worldId)) {
        return 'INVALID_SHIP_SNAPSHOT';
    }
    if (command.actorUserId !== command.ship.ownerUserId || command.actorUserId !== transfer.ownerUserId) {
        return 'SHIP_OWNERSHIP_MISMATCH';
    }
    if (command.ship.shipId !== transfer.shipId)
        return 'TRANSFER_SHIP_MISMATCH';
    return null;
};
const sameReservation = (transfer, command) => transfer.shipId === command.ship.shipId &&
    transfer.ownerUserId === command.ship.ownerUserId &&
    transfer.sourceWorldId === command.sourceWorldId &&
    transfer.sourceGateId === command.sourceGate.gateId &&
    transfer.destinationWorldId === command.destinationWorldId &&
    transfer.destinationGateId === command.destinationGate.gateId;
/** Applies one reserve, commit, arrival, cancellation, or recovery command without side effects. */
const transitionMmoommGateTransfer = (state, command) => {
    if (!isValidState(state))
        return failure(state, 'INVALID_STATE');
    if (!command || typeof command !== 'object' || !isTimestamp(command.nowMs))
        return failure(state, 'INVALID_TIMESTAMP');
    if (command.type === 'reserve') {
        if (!isIdentifier(command.transferId))
            return failure(state, 'INVALID_TRANSFER_ID');
        if (!command.ship ||
            !isIdentifier(command.ship.shipId) ||
            !isIdentifier(command.ship.ownerUserId) ||
            !isIdentifier(command.ship.worldId)) {
            return failure(state, 'INVALID_SHIP_SNAPSHOT');
        }
        if (command.actorUserId !== command.ship.ownerUserId)
            return failure(state, 'SHIP_OWNERSHIP_MISMATCH');
        if (!command.sourceGate ||
            !isIdentifier(command.sourceGate.gateId) ||
            !isIdentifier(command.sourceGate.worldId) ||
            !command.destinationGate ||
            !isIdentifier(command.destinationGate.gateId) ||
            !isIdentifier(command.destinationGate.worldId)) {
            return failure(state, 'INVALID_GATE_SNAPSHOT');
        }
        if (!isIdentifier(command.sourceWorldId) || command.sourceWorldId !== command.sourceGate.worldId) {
            return failure(state, 'SOURCE_WORLD_MISMATCH');
        }
        if (!isIdentifier(command.destinationWorldId) || command.destinationWorldId !== command.destinationGate.worldId) {
            return failure(state, 'DESTINATION_WORLD_MISMATCH');
        }
        if (command.sourceWorldId === command.destinationWorldId)
            return failure(state, 'CROSS_WORLD_REQUIRED');
        const existing = state.transfers.find((transfer) => transfer.transferId === command.transferId);
        if (existing)
            return sameReservation(existing, command) ? unchanged(state, existing) : failure(state, 'TRANSFER_ID_CONFLICT');
        if (command.ship.worldId !== command.sourceWorldId)
            return failure(state, 'SOURCE_WORLD_MISMATCH');
        const transfer = {
            transferId: command.transferId,
            shipId: command.ship.shipId,
            ownerUserId: command.ship.ownerUserId,
            sourceWorldId: command.sourceWorldId,
            sourceGateId: command.sourceGate.gateId,
            destinationWorldId: command.destinationWorldId,
            destinationGateId: command.destinationGate.gateId,
            status: 'reserved',
            reservedAtMs: command.nowMs
        };
        return changed(state, transfer, null);
    }
    if (command.type !== 'commit' && command.type !== 'arrive' && command.type !== 'cancel' && command.type !== 'recover') {
        return failure(state, 'INVALID_COMMAND');
    }
    if (!isIdentifier(command.transferId))
        return failure(state, 'INVALID_TRANSFER_ID');
    const transfer = state.transfers.find((item) => item.transferId === command.transferId);
    if (!transfer)
        return failure(state, 'TRANSFER_NOT_FOUND');
    const identityError = validateActorAndShip(transfer, command);
    if (identityError)
        return failure(state, identityError);
    if (command.type === 'commit') {
        if (transfer.status === 'reserved') {
            if (command.ship.worldId !== transfer.sourceWorldId)
                return failure(state, 'SHIP_WORLD_MISMATCH');
            if (command.nowMs < transfer.reservedAtMs)
                return failure(state, 'TIMESTAMP_OUT_OF_ORDER');
            return changed(state, { ...transfer, status: 'committed', committedAtMs: command.nowMs }, 'reserved');
        }
        if (transfer.status === 'arrived' && command.ship.worldId === transfer.destinationWorldId) {
            return unchanged(state, transfer);
        }
        if ((transfer.status === 'committed' || transfer.status === 'recovering') &&
            [transfer.sourceWorldId, transfer.destinationWorldId].includes(command.ship.worldId)) {
            return unchanged(state, transfer);
        }
        return failure(state, transfer.status === 'cancelled' ? 'INVALID_TRANSITION' : 'SHIP_WORLD_MISMATCH');
    }
    if (command.type === 'arrive') {
        if (command.ship.worldId !== transfer.destinationWorldId)
            return failure(state, 'SHIP_WORLD_MISMATCH');
        if (transfer.status === 'arrived')
            return unchanged(state, transfer);
        if (transfer.status !== 'committed' && transfer.status !== 'recovering')
            return failure(state, 'INVALID_TRANSITION');
        const previousTime = transfer.recoveringAtMs ?? transfer.committedAtMs;
        if (previousTime === undefined || command.nowMs < previousTime)
            return failure(state, 'TIMESTAMP_OUT_OF_ORDER');
        return changed(state, { ...transfer, status: 'arrived', arrivedAtMs: command.nowMs }, transfer.status);
    }
    if (command.type === 'cancel') {
        if (command.ship.worldId !== transfer.sourceWorldId)
            return failure(state, 'SHIP_WORLD_MISMATCH');
        if (transfer.status === 'cancelled')
            return unchanged(state, transfer);
        if (transfer.status !== 'reserved')
            return failure(state, 'INVALID_TRANSITION');
        if (command.nowMs < transfer.reservedAtMs)
            return failure(state, 'TIMESTAMP_OUT_OF_ORDER');
        return changed(state, { ...transfer, status: 'cancelled', cancelledAtMs: command.nowMs }, 'reserved');
    }
    if (transfer.status === 'arrived') {
        return command.ship.worldId === transfer.destinationWorldId ? unchanged(state, transfer) : failure(state, 'SHIP_WORLD_MISMATCH');
    }
    if (transfer.status === 'cancelled') {
        return command.ship.worldId === transfer.sourceWorldId ? unchanged(state, transfer) : failure(state, 'SHIP_WORLD_MISMATCH');
    }
    if (transfer.status === 'reserved') {
        if (command.ship.worldId !== transfer.sourceWorldId)
            return failure(state, 'SHIP_WORLD_MISMATCH');
        if (command.nowMs < transfer.reservedAtMs)
            return failure(state, 'TIMESTAMP_OUT_OF_ORDER');
        return changed(state, { ...transfer, status: 'cancelled', cancelledAtMs: command.nowMs }, 'reserved');
    }
    if (![transfer.sourceWorldId, transfer.destinationWorldId].includes(command.ship.worldId)) {
        return failure(state, 'SHIP_WORLD_MISMATCH');
    }
    if (transfer.status === 'recovering')
        return unchanged(state, transfer);
    if (transfer.committedAtMs === undefined || command.nowMs < transfer.committedAtMs) {
        return failure(state, 'TIMESTAMP_OUT_OF_ORDER');
    }
    return changed(state, { ...transfer, status: 'recovering', recoveringAtMs: command.nowMs }, 'committed');
};
exports.transitionMmoommGateTransfer = transitionMmoommGateTransfer;
//# sourceMappingURL=gateTransferPolicy.js.map