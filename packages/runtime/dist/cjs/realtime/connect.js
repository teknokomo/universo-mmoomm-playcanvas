"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectMmoommRealtime = void 0;
const mmoomm_contracts_1 = require("@teknokomo/mmoomm-contracts");
const movement_js_1 = require("../adapter/movement.js");
const contract_js_1 = require("./contract.js");
const MMOOMM_LOGISTICS_SHIPMENT_UPDATED_MESSAGE_TYPE = 'mmoomm_logistics_shipment_updated';
const readGateTransferHandoff = (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        return null;
    const handoff = value;
    if (!mmoomm_contracts_1.mmoommGateTravelUuidV7Schema.safeParse(handoff.transferId).success)
        return null;
    return { transferId: handoff.transferId };
};
const connectMmoommRealtime = (options) => {
    const { applicationId, apiBaseUrl, runtimeAccessMode, widgetId, currentWorkspaceId, objectCollectionId, moduleCodename, canvas, canControlScene, controlledObjectId, entities, isDisposed, resolveFlightControl, resolveRemoteShips, localShipIdRef, intentSeqRef, predictionQueueRef, authoritativeUpdateCountRef, onRealtimeStatus, onParticipantSummary, onLocalShipAssigned } = options;
    let disposed = false;
    const isInactive = () => disposed || isDisposed();
    let room = null;
    let readyResolved = false;
    let resolveReady = () => undefined;
    const ready = new Promise((resolve) => {
        resolveReady = resolve;
    });
    const settleReady = () => {
        if (readyResolved)
            return;
        readyResolved = true;
        resolveReady();
    };
    const leaveRoom = (target) => {
        const leaving = target?.leave(true);
        if (leaving)
            void leaving.catch(() => undefined);
    };
    const handoffLeavingRooms = new WeakSet();
    let handoffInFlight = false;
    const readShipEntries = (state) => {
        const ships = state?.ships;
        if (!ships) {
            return [];
        }
        if (ships instanceof Map) {
            return Array.from(ships.entries());
        }
        if (typeof ships.forEach === 'function') {
            const entries = [];
            ships.forEach((value, key) => entries.push([key, value]));
            return entries;
        }
        if (typeof ships === 'object') {
            return Object.entries(ships);
        }
        return [];
    };
    const readAuthoritativePosition = (state, localShipId) => {
        const localShip = localShipId
            ? readShipEntries(state).find(([id, ship]) => id === localShipId || ship.shipId === localShipId)?.[1]
            : null;
        const legacyPosition = state && 'ship' in state ? state.ship?.position : undefined;
        const position = localShip?.position ?? legacyPosition;
        if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(position.z)) {
            return null;
        }
        return { x: position.x, y: position.y, z: position.z };
    };
    const resolveRealtimeEndpoint = (apiBaseUrl) => {
        if (typeof window === 'undefined') {
            return 'ws://127.0.0.1:2567';
        }
        const runtimeApiUrl = new URL(apiBaseUrl.trim() || '/api/v1', window.location.origin);
        const protocol = runtimeApiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${protocol}//${runtimeApiUrl.host}`;
    };
    const buildRuntimeApiUrl = (apiBaseUrl, path) => {
        const normalizedBase = apiBaseUrl.replace(/\/$/, '');
        const apiPath = `${normalizedBase}${path.startsWith('/') ? path : `/${path}`}`;
        return /^https?:\/\//i.test(normalizedBase) ? new URL(apiPath).toString() : new URL(apiPath, window.location.origin).toString();
    };
    const resolveCsrfToken = async (apiBaseUrl) => {
        const response = await fetch(buildRuntimeApiUrl(apiBaseUrl, '/auth/csrf'), { credentials: 'include' });
        if (!response.ok) {
            throw Object.assign(new Error('Realtime authorization failed'), { status: response.status });
        }
        const payload = (await response.json());
        if (typeof payload.csrfToken !== 'string' || payload.csrfToken.trim().length === 0) {
            throw Object.assign(new Error('Realtime authorization failed'), { status: 403 });
        }
        return payload.csrfToken;
    };
    let restoredTimer = null;
    let lastRealtimeStatus = 'connecting';
    let lastParticipantSummary = { total: 0, remote: 0 };
    const clearRealtimeTimers = () => {
        if (restoredTimer !== null && typeof window !== 'undefined') {
            window.clearTimeout(restoredTimer);
            restoredTimer = null;
        }
    };
    const updateRealtimeStatus = (status) => {
        if (isInactive())
            return;
        lastRealtimeStatus = status;
        onRealtimeStatus?.(status);
        canvas.dataset.realtimeStatus = status;
    };
    const publishParticipantSummary = (summary) => {
        if (summary.total === lastParticipantSummary.total && summary.remote === lastParticipantSummary.remote)
            return;
        lastParticipantSummary = summary;
        onParticipantSummary?.(summary);
    };
    const resolveRealtimeFailureStatus = (cause, isReconnect) => {
        const code = Number(cause?.code);
        const status = Number(cause?.status);
        const statusCode = Number(cause?.statusCode);
        const values = [code, status, statusCode];
        if (values.some((value) => value === 401 || value === 403 || value === 4423)) {
            return 'unauthorized';
        }
        if (values.some((value) => value === 409 || value === 426)) {
            return 'version_mismatch';
        }
        if (values.some((value) => value === 421 || value === 429 || value === 4421)) {
            return 'room_full';
        }
        return isReconnect ? 'failed_reconnect' : 'disconnected';
    };
    const connectRealtime = async (handoff) => {
        if (isInactive()) {
            settleReady();
            return false;
        }
        if (!applicationId) {
            updateRealtimeStatus('unavailable');
            settleReady();
            return false;
        }
        updateRealtimeStatus(handoff ? 'reconnecting' : 'connecting');
        try {
            const csrfToken = await resolveCsrfToken(apiBaseUrl);
            if (isInactive()) {
                settleReady();
                return false;
            }
            const { Client } = await Promise.resolve().then(() => __importStar(require('@colyseus/sdk')));
            if (isInactive()) {
                settleReady();
                return false;
            }
            const client = new Client(resolveRealtimeEndpoint(apiBaseUrl), {
                headers: { 'X-CSRF-Token': csrfToken }
            });
            const joinedRoom = await client.joinOrCreate('fixed_tick_scene', {
                accessMode: runtimeAccessMode,
                applicationId,
                widgetId,
                workspaceId: currentWorkspaceId ?? undefined,
                objectCollectionId,
                moduleCodename: moduleCodename ?? undefined
            });
            if (isInactive()) {
                await joinedRoom.leave(true);
                settleReady();
                return false;
            }
            if (handoff) {
                try {
                    handoff.sourceRoom.send('gate_transfer_handoff_ack', { transferId: handoff.transferId });
                }
                catch {
                    // The destination room is authoritative; a lost acknowledgement can be retried by the source outbox.
                }
                handoffLeavingRooms.add(handoff.sourceRoom);
                try {
                    await handoff.sourceRoom.leave(true);
                }
                catch {
                    // Continue with the newly authenticated room even if the old socket did not close cleanly.
                }
            }
            joinedRoom.reconnection.enabled = true;
            joinedRoom.reconnection.minUptime = 0;
            joinedRoom.reconnection.maxRetries = 10;
            joinedRoom.reconnection.minDelay = 250;
            joinedRoom.reconnection.maxDelay = 2000;
            room = joinedRoom;
            const updateAuthoritativeState = (state) => {
                if (isInactive())
                    return;
                const shipEntries = readShipEntries(state);
                const localShip = localShipIdRef.current
                    ? shipEntries.find(([id, ship]) => id === localShipIdRef.current || ship.shipId === localShipIdRef.current)?.[1]
                    : null;
                const firstShipEntry = shipEntries[0];
                const primaryShipId = localShipIdRef.current ?? (!canControlScene && firstShipEntry ? firstShipEntry[1].shipId ?? firstShipEntry[0] : null);
                const remoteShips = new Map();
                for (const [shipId, ship] of shipEntries) {
                    const id = ship.shipId ?? shipId;
                    if (id === primaryShipId || !ship.position) {
                        continue;
                    }
                    remoteShips.set(id, {
                        position: { x: ship.position.x, y: ship.position.y, z: ship.position.z },
                        heading: ship.heading ? (0, movement_js_1.normalizeMmoommForward)(ship.heading) : null
                    });
                }
                if (localShip && typeof localShip.lastProcessedInputSeq === 'number') {
                    intentSeqRef.current = Math.max(intentSeqRef.current, localShip.lastProcessedInputSeq);
                    predictionQueueRef.current = (0, movement_js_1.dropAcknowledgedMmoommPredictions)(predictionQueueRef.current, localShip.lastProcessedInputSeq);
                    const nextPredictedTarget = predictionQueueRef.current[predictionQueueRef.current.length - 1]?.target ??
                        (remoteShips.size === 0 && localShip.hasTarget === true && localShip.target ? localShip.target : null);
                    resolveFlightControl()?.applyPredictionAck(nextPredictedTarget, localShip.speed);
                    resolveFlightControl()?.setPendingPredictionCount(predictionQueueRef.current.length);
                    canvas.dataset.lastProcessedInputSeq = String(localShip.lastProcessedInputSeq);
                    canvas.dataset.pendingPredictionCount = String(predictionQueueRef.current.length);
                }
                if (primaryShipId && !localShipIdRef.current && !canControlScene) {
                    canvas.dataset.observedShipAssigned = 'true';
                }
                const authoritativeVelocity = localShip?.velocity && (0, contract_js_1.isFiniteMmoommVector3)(localShip.velocity)
                    ? { x: localShip.velocity.x, y: localShip.velocity.y, z: localShip.velocity.z }
                    : null;
                const authoritativePosition = readAuthoritativePosition(state, primaryShipId);
                // E2E oracle: the ROOM's ship position (the client
                // entity may be a prediction running ahead of the
                // server — range checks and arrivals must use this one).
                if (authoritativePosition) {
                    canvas.dataset.authoritativeShipX = authoritativePosition.x.toFixed(2);
                    canvas.dataset.authoritativeShipY = authoritativePosition.y.toFixed(2);
                    canvas.dataset.authoritativeShipZ = authoritativePosition.z.toFixed(2);
                }
                else {
                    delete canvas.dataset.authoritativeShipX;
                    delete canvas.dataset.authoritativeShipY;
                    delete canvas.dataset.authoritativeShipZ;
                }
                const flightControl = resolveFlightControl();
                flightControl?.setAuthoritativeState(authoritativePosition, authoritativeVelocity);
                if (!flightControl && authoritativePosition) {
                    const controlledEntity = entities.get(controlledObjectId);
                    controlledEntity?.setPosition(authoritativePosition.x, authoritativePosition.y, authoritativePosition.z);
                }
                resolveRemoteShips()?.applySnapshot(remoteShips);
                const legacyPosition = 'ship' in state ? state.ship?.position : undefined;
                const nextParticipantSummary = {
                    total: shipEntries.length || (legacyPosition ? 1 : 0),
                    remote: remoteShips.size
                };
                publishParticipantSummary(nextParticipantSummary);
                canvas.dataset.shipCount = String(nextParticipantSummary.total);
                canvas.dataset.remoteShipCount = String(nextParticipantSummary.remote);
                const firstRemoteShip = remoteShips.values().next().value;
                if (firstRemoteShip) {
                    canvas.dataset.remoteShipX = firstRemoteShip.position.x.toFixed(2);
                    canvas.dataset.remoteShipY = firstRemoteShip.position.y.toFixed(2);
                    canvas.dataset.remoteShipZ = firstRemoteShip.position.z.toFixed(2);
                    if (firstRemoteShip.heading) {
                        canvas.dataset.remoteShipForwardX = firstRemoteShip.heading.x.toFixed(4);
                        canvas.dataset.remoteShipForwardY = firstRemoteShip.heading.y.toFixed(4);
                        canvas.dataset.remoteShipForwardZ = firstRemoteShip.heading.z.toFixed(4);
                    }
                    else {
                        delete canvas.dataset.remoteShipForwardX;
                        delete canvas.dataset.remoteShipForwardY;
                        delete canvas.dataset.remoteShipForwardZ;
                    }
                }
                else {
                    delete canvas.dataset.remoteShipX;
                    delete canvas.dataset.remoteShipY;
                    delete canvas.dataset.remoteShipZ;
                    delete canvas.dataset.remoteShipForwardX;
                    delete canvas.dataset.remoteShipForwardY;
                    delete canvas.dataset.remoteShipForwardZ;
                }
                if (authoritativePosition) {
                    authoritativeUpdateCountRef.current += 1;
                    canvas.dataset.authoritativeUpdates = String(authoritativeUpdateCountRef.current);
                }
            };
            joinedRoom.onMessage?.('local_ship_assigned', (payload) => {
                if (isInactive())
                    return;
                const shipId = payload?.shipId;
                if (typeof shipId === 'string' && shipId.trim()) {
                    localShipIdRef.current = shipId;
                    onLocalShipAssigned?.(true);
                    canvas.dataset.localShipIdAssigned = 'true';
                    updateAuthoritativeState(joinedRoom.state);
                    const assignedPosition = readAuthoritativePosition(joinedRoom.state, shipId);
                    const controlledEntity = entities.get(controlledObjectId);
                    if (assignedPosition && controlledEntity) {
                        controlledEntity.setPosition(assignedPosition.x, assignedPosition.y, assignedPosition.z);
                        resolveFlightControl()?.syncPosition(assignedPosition);
                    }
                }
            });
            joinedRoom.onMessage?.('gate_transfer_handoff', (payload) => {
                const nextHandoff = readGateTransferHandoff(payload);
                if (!nextHandoff || handoffInFlight || isInactive())
                    return;
                handoffInFlight = true;
                updateRealtimeStatus('reconnecting');
                clearRealtimeTimers();
                intentSeqRef.current = 0;
                predictionQueueRef.current = [];
                resolveFlightControl()?.clearAuthoritativeState();
                resolveFlightControl()?.setPendingPredictionCount(0);
                options.onGateTransferHandoff?.();
                onLocalShipAssigned?.(false);
                void reconnectAfterGateTransferHandoff(joinedRoom, nextHandoff.transferId).finally(() => {
                    handoffInFlight = false;
                });
            });
            joinedRoom.onMessage?.(mmoomm_contracts_1.MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE, (payload) => {
                if (isInactive() || room !== joinedRoom)
                    return;
                const parsed = mmoomm_contracts_1.mmoommStructurePlacementUpdatedMessageSchema.safeParse(payload);
                if (parsed.success)
                    options.onStructurePlacementUpdated?.(parsed.data);
            });
            joinedRoom.onMessage?.(mmoomm_contracts_1.MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE, (payload) => {
                if (isInactive() || room !== joinedRoom)
                    return;
                const parsed = mmoomm_contracts_1.mmoommShipIntegrityUpdatedMessageSchema.safeParse(payload);
                if (parsed.success)
                    options.onShipIntegrityUpdated?.(parsed.data);
            });
            joinedRoom.onMessage?.(MMOOMM_LOGISTICS_SHIPMENT_UPDATED_MESSAGE_TYPE, () => {
                if (isInactive() || room !== joinedRoom)
                    return;
                options.onLogisticsShipmentUpdated?.();
            });
            joinedRoom.send('identify_local_ship', {});
            updateRealtimeStatus('connected');
            updateAuthoritativeState(joinedRoom.state);
            joinedRoom.onStateChange(updateAuthoritativeState);
            joinedRoom.onDrop?.(() => {
                if (!isInactive()) {
                    updateRealtimeStatus('reconnecting');
                    clearRealtimeTimers();
                }
            });
            joinedRoom.onReconnect?.(() => {
                if (isInactive()) {
                    return;
                }
                updateRealtimeStatus('restored');
                canvas.dataset.reconnectRestored = 'true';
                clearRealtimeTimers();
                restoredTimer = window.setTimeout(() => {
                    if (!isInactive()) {
                        updateRealtimeStatus('connected');
                    }
                    restoredTimer = null;
                }, 1200);
                joinedRoom.send('identify_local_ship', {});
                updateAuthoritativeState(joinedRoom.state);
            });
            joinedRoom.onLeave((code) => {
                if (isInactive()) {
                    return;
                }
                if (handoffLeavingRooms.has(joinedRoom)) {
                    handoffLeavingRooms.delete(joinedRoom);
                    return;
                }
                room = null;
                clearRealtimeTimers();
                updateRealtimeStatus(code === 4421
                    ? 'room_full'
                    : code === 4423
                        ? 'unauthorized'
                        : code === 4214 || lastRealtimeStatus === 'reconnecting'
                            ? 'failed_reconnect'
                            : 'disconnected');
            });
            settleReady();
            return true;
        }
        catch (cause) {
            if (!handoff || room !== handoff.sourceRoom)
                room = null;
            if (isInactive()) {
                settleReady();
                return false;
            }
            resolveFlightControl()?.clearAuthoritativeState();
            onLocalShipAssigned?.(false);
            updateRealtimeStatus(resolveRealtimeFailureStatus(cause, handoff !== undefined));
            settleReady();
            return false;
        }
    };
    const reconnectAfterGateTransferHandoff = async (sourceRoom, transferId) => {
        for (let attempt = 0; attempt < 10; attempt += 1) {
            if (isInactive() || (await connectRealtime({ sourceRoom, transferId })))
                return;
            if (attempt === 9)
                return;
            const delayMs = Math.min(250 * 2 ** attempt, 2000);
            await new Promise((resolve) => window.setTimeout(resolve, delayMs));
        }
    };
    void connectRealtime();
    return {
        ready,
        getRoom: () => room,
        dispose: () => {
            if (disposed)
                return;
            disposed = true;
            clearRealtimeTimers();
            leaveRoom(room);
            room = null;
            publishParticipantSummary({ total: 0, remote: 0 });
            onLocalShipAssigned?.(false);
            settleReady();
        }
    };
};
exports.connectMmoommRealtime = connectMmoommRealtime;
//# sourceMappingURL=connect.js.map