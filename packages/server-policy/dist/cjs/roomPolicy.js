"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommServerRoomPolicy = void 0;
const roomSimulation_1 = require("./roomSimulation");
const MAX_INPUT_SEQUENCE_WINDOW = 32;
const MAX_SCENE_COORDINATE_ABS = 100000;
const isValidIntent = (intent) => {
    if (!intent || typeof intent !== 'object')
        return false;
    const keys = Object.keys(intent).sort();
    const allowedKeys = intent.type === 'stop'
        ? ['seq', 'type']
        : intent.type === 'move_to_point'
            ? ['seq', 'target', 'type']
            : intent.type === 'move_to_object'
                ? ['objectId', 'seq', 'type']
                : [];
    if (keys.join(',') !== allowedKeys.join(','))
        return false;
    if (intent.type === 'stop')
        return true;
    if (intent.type === 'move_to_object')
        return Boolean(intent.objectId && intent.objectId.length <= 128);
    if (intent.type !== 'move_to_point')
        return false;
    if (!intent.target || typeof intent.target !== 'object')
        return false;
    const coordinates = [intent.target.x, intent.target.y, intent.target.z];
    return (Object.keys(intent.target).length === 3 &&
        coordinates.every((coordinate) => Number.isFinite(coordinate) && Math.abs(coordinate) <= MAX_SCENE_COORDINATE_ABS));
};
/**
 * Creates a policy scoped to exactly one authoritative MMOOMM room.
 * Platformo performs authentication, transport and access rechecks; this policy
 * owns seat semantics, intent ordering and the authoritative MMOOMM simulation.
 */
const createMmoommServerRoomPolicy = (options, movementPrimitives) => {
    if (!options.productVersion || !Number.isInteger(options.protocolVersion) || options.protocolVersion <= 0 || !options.schemaFingerprint) {
        throw new Error('MMOOMM_ROOM_POLICY_OPTIONS_INVALID');
    }
    const simulation = (0, roomSimulation_1.createMmoommRoomSimulation)(options, movementPrimitives);
    const usersByShip = new Map();
    const shipsByUser = new Map();
    const lastSequenceByShip = new Map();
    let disposed = false;
    const releaseShip = (shipId) => {
        const userId = usersByShip.get(shipId);
        usersByShip.delete(shipId);
        lastSequenceByShip.delete(shipId);
        if (userId && shipsByUser.get(userId) === shipId)
            shipsByUser.delete(userId);
    };
    return {
        policyVersion: 2,
        onCreate() {
            if (disposed)
                throw new Error('MMOOMM_ROOM_POLICY_DISPOSED');
        },
        onJoin(event) {
            if (disposed)
                return false;
            if (!event.canControl)
                return true;
            if (!event.userId)
                return false;
            const existingShipId = shipsByUser.get(event.userId);
            return !existingShipId || existingShipId === event.shipId;
        },
        onShipCreated(event) {
            if (disposed)
                throw new Error('MMOOMM_ROOM_POLICY_DISPOSED');
            const existingShipId = shipsByUser.get(event.userId);
            if (existingShipId && existingShipId !== event.shipId) {
                throw new Error('MMOOMM_ROOM_ONE_SHIP_PER_USER');
            }
            if (existingShipId === event.shipId)
                return;
            shipsByUser.set(event.userId, event.shipId);
            usersByShip.set(event.shipId, event.userId);
            lastSequenceByShip.set(event.shipId, 0);
        },
        onDrop() {
            // A dropped seat stays reserved until Platformo finalizes onLeave.
        },
        onReconnect(event) {
            return !disposed && shipsByUser.get(event.userId) === event.shipId;
        },
        onLeave(event) {
            if (event.removed)
                releaseShip(event.shipId);
        },
        onMessage(event) {
            if (disposed || shipsByUser.get(event.userId) !== event.shipId || !isValidIntent(event.intent))
                return false;
            if (!Number.isInteger(event.intent.seq) || event.intent.seq <= 0 || event.intent.seq > 2147483647)
                return false;
            const previousSequence = lastSequenceByShip.get(event.shipId) ?? 0;
            if (event.intent.seq <= previousSequence || event.intent.seq > previousSequence + MAX_INPUT_SEQUENCE_WINDOW) {
                return false;
            }
            lastSequenceByShip.set(event.shipId, event.intent.seq);
            return true;
        },
        resolveSpawnPosition(ships) {
            return disposed ? null : simulation.resolveSpawnPosition(ships);
        },
        simulateTick(tick) {
            if (!disposed)
                simulation.simulateTick(tick);
        },
        onDispose() {
            if (disposed)
                return;
            disposed = true;
            for (const shipId of usersByShip.keys())
                releaseShip(shipId);
            usersByShip.clear();
            shipsByUser.clear();
            lastSequenceByShip.clear();
        }
    };
};
exports.createMmoommServerRoomPolicy = createMmoommServerRoomPolicy;
//# sourceMappingURL=roomPolicy.js.map