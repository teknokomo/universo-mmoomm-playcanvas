"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveRoomIdentityConfiguration = exports.createRoomPolicy = exports.createMmoommRoomPolicy = void 0;
const colyseus_1 = require("@teknokomo/mmoomm-contracts/colyseus");
const playcanvas_1 = require("@teknokomo/mmoomm-contracts/playcanvas");
const zod_1 = require("zod");
const roomSimulation_1 = require("./roomSimulation");
const roomMovement_1 = require("./roomMovement");
const roomSchema_1 = require("./roomSchema");
const RECONNECT_WINDOW_SECONDS = 30;
const MAX_MESSAGES_PER_SECOND_PER_CLIENT = 30;
const MAX_QUEUED_INPUTS_PER_SHIP = 32;
const MAX_INPUT_SEQUENCE_WINDOW = 32;
const MAX_SCENE_COORDINATE_ABS = 100000;
const MAX_MESSAGE_TYPE_LENGTH = 64;
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isVector = (value) => isRecord(value) && ['x', 'y', 'z'].every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]));
const vector = (value, fallback) => (isVector(value) ? { ...value } : { ...fallback });
const finite = (value, fallback, minimum = 0) => typeof value === 'number' && Number.isFinite(value) && value >= minimum ? value : fallback;
const roomVectorSchema = zod_1.z
    .object({
    x: zod_1.z.number().finite(),
    y: zod_1.z.number().finite(),
    z: zod_1.z.number().finite()
})
    .strip();
const runtimeSceneSchema = zod_1.z
    .object({
    objects: zod_1.z
        .array(zod_1.z
        .object({
        id: zod_1.z.string().min(1).max(128),
        role: zod_1.z.enum(['mesh', 'camera']).optional(),
        position: roomVectorSchema,
        scale: roomVectorSchema,
        selectable: zod_1.z.boolean().optional()
    })
        .strip())
        .optional()
})
    .strip();
const roomOptionsSchema = zod_1.z
    .object({
    initialPosition: roomVectorSchema.optional(),
    targetObjects: zod_1.z.record(zod_1.z.string().min(1).max(128), roomVectorSchema).optional(),
    guardBoxes: zod_1.z.array(zod_1.z.object({ center: roomVectorSchema, halfExtents: roomVectorSchema }).strip()).optional(),
    occupiedSpheres: zod_1.z
        .array(zod_1.z
        .object({
        code: zod_1.z.string().min(1).max(128),
        position: roomVectorSchema,
        radius: zod_1.z.number().finite().nonnegative(),
        halfExtents: roomVectorSchema.optional(),
        heading: roomVectorSchema.optional()
    })
        .strip())
        .optional(),
    controlledHalfExtents: roomVectorSchema.optional(),
    spawnSafetyMargin: zod_1.z.number().finite().optional(),
    spawnMaxAttempts: zod_1.z.number().finite().optional(),
    spawnRingSpacing: zod_1.z.number().finite().optional(),
    cruiseSpeed: zod_1.z.number().finite().optional(),
    acceleration: zod_1.z.number().finite().optional(),
    deceleration: zod_1.z.number().finite().optional(),
    arrivalRadius: zod_1.z.number().finite().optional()
})
    .strip();
const intentFrom = (value) => {
    const parsed = colyseus_1.mmoommMovementIntentSchema.safeParse(value);
    if (!parsed.success)
        return null;
    if (parsed.data.type !== 'move_to_point')
        return parsed.data;
    const coordinates = [parsed.data.target.x, parsed.data.target.y, parsed.data.target.z];
    return coordinates.every((coordinate) => Math.abs(coordinate) <= MAX_SCENE_COORDINATE_ABS) ? parsed.data : null;
};
const readRoomOptions = (context) => {
    if (context.productConfiguration !== null && context.productConfiguration !== undefined && !isRecord(context.productConfiguration)) {
        throw new Error('MMOOMM_ROOM_POLICY_CONFIGURATION_INVALID');
    }
    const rootConfig = isRecord(context.productConfiguration) ? context.productConfiguration : {};
    const metadataInput = Object.hasOwn(rootConfig, 'manifestMetadata') ? rootConfig.manifestMetadata : rootConfig;
    const metadata = (0, playcanvas_1.normalizePlayCanvasRuntimeManifestMetadata)(metadataInput);
    if ((Object.hasOwn(rootConfig, 'manifestMetadata') || (isRecord(metadataInput) && Object.hasOwn(metadataInput, 'productId'))) &&
        metadata === undefined) {
        throw new Error('MMOOMM_ROOM_POLICY_METADATA_INVALID');
    }
    const metadataMmoomm = isRecord(metadata?.mmoomm) ? metadata.mmoomm : undefined;
    const productScene = isRecord(metadataMmoomm?.scene) ? metadataMmoomm.scene : undefined;
    const controlledObjectId = typeof productScene?.controlledObjectId === 'string' ? productScene.controlledObjectId : undefined;
    const targetObjectId = typeof productScene?.targetObjectId === 'string' ? productScene.targetObjectId : undefined;
    const productSceneObjects = Array.isArray(productScene?.objects) ? productScene.objects.filter(isRecord) : [];
    const parsedScene = runtimeSceneSchema.safeParse(context.scene ?? {});
    if (!parsedScene.success)
        throw new Error('MMOOMM_ROOM_SCENE_INVALID');
    const rawRoomOptions = Object.hasOwn(rootConfig, 'serverRoomOptions') ? rootConfig.serverRoomOptions : rootConfig;
    const parsedRoomOptions = roomOptionsSchema.safeParse(rawRoomOptions ?? {});
    if (!parsedRoomOptions.success)
        throw new Error('MMOOMM_ROOM_POLICY_OPTIONS_INVALID');
    const config = parsedRoomOptions.data;
    const scene = parsedScene.data;
    const targetObjects = {};
    const guards = productSceneObjects.flatMap((object) => {
        if (object.guard !== true || !isVector(object.position) || !isVector(object.scale))
            return [];
        return [
            {
                center: { ...object.position },
                halfExtents: { x: Math.abs(object.scale.x) / 2, y: Math.abs(object.scale.y) / 2, z: Math.abs(object.scale.z) / 2 }
            }
        ];
    });
    for (const { center, halfExtents } of config.guardBoxes ?? []) {
        if (guards.some((guard) => guard.center.x === center.x && guard.center.y === center.y && guard.center.z === center.z))
            continue;
        guards.push({ center: { ...center }, halfExtents: { ...halfExtents } });
    }
    for (const object of scene.objects ?? []) {
        if (object.id !== controlledObjectId && object.id !== targetObjectId) {
            targetObjects[object.id] = { ...object.position };
        }
    }
    for (const [key, value] of Object.entries(config.targetObjects ?? {}))
        targetObjects[key] = { ...value };
    const initialPosition = vector(config.initialPosition, { x: 0, y: 0, z: 0 });
    if (targetObjectId && !targetObjects[targetObjectId])
        targetObjects[targetObjectId] = { x: 72, y: 0, z: -48 };
    return {
        initialPosition,
        targetObjects,
        guardBoxes: guards,
        occupiedSpheres: (config.occupiedSpheres ?? []).map(({ code, position, radius, halfExtents, heading }) => ({
            code,
            position: { ...position },
            radius,
            ...(halfExtents !== undefined ? { halfExtents: { ...halfExtents } } : {}),
            ...(heading !== undefined ? { heading: { ...heading } } : {})
        })),
        controlledHalfExtents: vector(config.controlledHalfExtents, { x: 6, y: 2, z: 2 }),
        spawnSafetyMargin: finite(config.spawnSafetyMargin, 8),
        spawnMaxAttempts: Math.floor(finite(config.spawnMaxAttempts, 64, 1)),
        spawnRingSpacing: finite(config.spawnRingSpacing, 24, 1),
        cruiseSpeed: finite(config.cruiseSpeed, 36, 1),
        acceleration: finite(config.acceleration, 48, 1),
        deceleration: finite(config.deceleration, 48, 1),
        arrivalRadius: finite(config.arrivalRadius, 0.5, 0.1)
    };
};
const createSchema = (capabilities) => (0, roomSchema_1.createMmoommSchemaClasses)(capabilities.schema.SchemaBase, capabilities.schema.MapSchemaBase, capabilities.schema.defineTypes);
/** Builds the complete MMOOMM room behavior using only the neutral host contract. */
const createMmoommRoomPolicy = (context, capabilities) => {
    if (context.productId !== colyseus_1.MMOOMM_PRODUCT_ID ||
        context.productVersion !== colyseus_1.MMOOMM_PRODUCT_VERSION ||
        context.protocolVersion !== colyseus_1.MMOOMM_PROTOCOL_VERSION ||
        context.schemaFingerprint !== colyseus_1.MMOOMM_SCHEMA_FINGERPRINT) {
        throw new Error('MMOOMM_ROOM_POLICY_CONTEXT_INVALID');
    }
    const options = readRoomOptions(context);
    const primitives = (0, roomMovement_1.createMmoommRoomMovementPrimitives)();
    const simulation = (0, roomSimulation_1.createMmoommRoomSimulation)(options, primitives);
    const schemas = createSchema(capabilities);
    const state = new schemas.FixedTickSceneState();
    const ships = new Map();
    const shipsByUser = new Map();
    const sessions = new Map();
    const sequenceByShip = new Map();
    const messageWindowBySession = new Map();
    const droppedSessions = new Set();
    let disposed = false;
    const removeShipIfUnused = (shipId) => {
        const runtime = ships.get(shipId);
        if (!runtime || runtime.sessions.size > 0)
            return;
        ships.delete(shipId);
        if (shipsByUser.get(runtime.ownerUserId) === shipId)
            shipsByUser.delete(runtime.ownerUserId);
        state.ships.delete(shipId);
        sequenceByShip.delete(shipId);
    };
    const spawnShip = (client) => {
        if (!client.userId)
            return null;
        const existingId = shipsByUser.get(client.userId);
        const existing = existingId ? ships.get(existingId) : undefined;
        if (existing) {
            existing.reconnectingUntil = null;
            const existingState = state.ships.get(existing.shipId);
            if (existingState) {
                existingState.connected = true;
                if (client.displayName?.trim())
                    existingState.displayName = client.displayName.trim();
            }
            return existing;
        }
        const shipId = `ship:${capabilities.createUuidV7()}`;
        const spawn = simulation.resolveSpawnPosition(ships);
        if (!spawn)
            return null;
        const movement = primitives.createStoppedMovementState(spawn);
        const runtime = {
            shipId,
            ownerUserId: client.userId,
            displayName: client.displayName?.trim() || `Player ${ships.size + 1}`,
            movement,
            heading: { x: 1, y: 0, z: 0 },
            currentCommand: { type: 'stop', objectId: '' },
            inputQueue: [],
            reconnectingUntil: null,
            sessions: new Set([client.sessionId])
        };
        const ship = new schemas.ShipState();
        ship.shipId = shipId;
        ship.displayName = runtime.displayName;
        ship.connected = true;
        Object.assign(ship.position, movement.position);
        Object.assign(ship.velocity, movement.velocity);
        Object.assign(ship.heading, runtime.heading);
        Object.assign(ship.target, { x: 0, y: 0, z: 0 });
        ship.currentCommand = 'stop';
        ship.currentCommandObjectId = '';
        ship.lastProcessedInputSeq = 0;
        ship.lastServerTick = state.serverTick;
        ship.hasTarget = false;
        ship.speed = 0;
        ships.set(shipId, runtime);
        shipsByUser.set(client.userId, shipId);
        sequenceByShip.set(shipId, 0);
        state.ships.set(shipId, ship);
        return runtime;
    };
    const removeSession = (client) => {
        const record = sessions.get(client.sessionId);
        sessions.delete(client.sessionId);
        messageWindowBySession.delete(client.sessionId);
        droppedSessions.delete(client.sessionId);
        if (!record?.shipId)
            return;
        const runtime = ships.get(record.shipId);
        runtime?.sessions.delete(client.sessionId);
        if (runtime && runtime.sessions.size > 0) {
            runtime.reconnectingUntil = null;
            const ship = state.ships.get(runtime.shipId);
            if (ship)
                ship.connected = true;
            return;
        }
        removeShipIfUnused(record.shipId);
    };
    return {
        policyVersion: 1,
        onCreate() {
            if (disposed)
                throw new Error('MMOOMM_ROOM_POLICY_DISPOSED');
            capabilities.setState(state);
        },
        onJoin(client) {
            if (disposed || !client.sessionId)
                return false;
            if (client.canControl && !client.userId)
                return false;
            const runtime = client.canControl ? spawnShip(client) : null;
            if (client.canControl && !runtime)
                return false;
            if (runtime)
                runtime.sessions.add(client.sessionId);
            const record = { client, userId: client.userId, shipId: runtime?.shipId ?? null, canControl: client.canControl };
            sessions.set(client.sessionId, record);
            if (runtime) {
                client.send('local_ship_assigned', { shipId: runtime.shipId });
            }
            return true;
        },
        async onDrop(client) {
            if (disposed || droppedSessions.has(client.sessionId))
                return;
            droppedSessions.add(client.sessionId);
            const record = sessions.get(client.sessionId);
            const runtime = record?.shipId ? ships.get(record.shipId) : undefined;
            if (runtime) {
                runtime.sessions.delete(client.sessionId);
                if (runtime.sessions.size === 0) {
                    runtime.reconnectingUntil = capabilities.now() + RECONNECT_WINDOW_SECONDS * 1000;
                    const ship = state.ships.get(runtime.shipId);
                    if (ship)
                        ship.connected = false;
                }
            }
            try {
                await capabilities.allowReconnection(client, RECONNECT_WINDOW_SECONDS);
            }
            catch {
                removeSession(client);
            }
        },
        onReconnect(client) {
            if (disposed)
                return false;
            const record = sessions.get(client.sessionId);
            if (!record || record.userId !== client.userId || record.canControl !== client.canControl)
                return false;
            if (!record.shipId)
                return true;
            const runtime = ships.get(record.shipId);
            if (!runtime || runtime.ownerUserId !== client.userId)
                return false;
            if (runtime.reconnectingUntil !== null && runtime.reconnectingUntil < capabilities.now()) {
                removeSession(client);
                return false;
            }
            record.client = client;
            droppedSessions.delete(client.sessionId);
            runtime.reconnectingUntil = null;
            runtime.sessions.add(client.sessionId);
            const ship = state.ships.get(runtime.shipId);
            if (ship)
                ship.connected = true;
            client.send('local_ship_assigned', { shipId: runtime.shipId });
            return true;
        },
        onLeave(client, _consented) {
            removeSession(client);
        },
        onMessage(client, messageType, payload) {
            if (disposed ||
                droppedSessions.has(client.sessionId) ||
                typeof messageType !== 'string' ||
                messageType.length === 0 ||
                messageType.length > MAX_MESSAGE_TYPE_LENGTH) {
                return;
            }
            const record = sessions.get(client.sessionId);
            if (!record || record.client !== client)
                return;
            const now = capabilities.now();
            const window = messageWindowBySession.get(client.sessionId);
            if (!window || now - window.startedAt >= 1000 || now < window.startedAt) {
                messageWindowBySession.set(client.sessionId, { startedAt: now, count: 1 });
            }
            else {
                if (window.count >= MAX_MESSAGES_PER_SECOND_PER_CLIENT)
                    return;
                window.count += 1;
            }
            if (messageType === 'identify_local_ship') {
                if (record?.shipId)
                    client.send('local_ship_assigned', { shipId: record.shipId });
                return;
            }
            if (messageType !== 'intent')
                return;
            if (!record?.canControl || !record.shipId || record.userId !== client.userId || !client.canControl)
                return;
            const runtime = ships.get(record.shipId);
            if (!runtime || runtime.ownerUserId !== client.userId)
                return;
            const intent = intentFrom(payload);
            if (!intent || !Number.isInteger(intent.seq) || intent.seq <= 0 || intent.seq > 2147483647)
                return;
            const previousSequence = sequenceByShip.get(runtime.shipId) ?? 0;
            if (intent.seq <= previousSequence || intent.seq > previousSequence + MAX_INPUT_SEQUENCE_WINDOW)
                return;
            sequenceByShip.set(runtime.shipId, intent.seq);
            if (runtime.inputQueue.length >= MAX_QUEUED_INPUTS_PER_SHIP)
                runtime.inputQueue.shift();
            runtime.inputQueue.push(intent);
        },
        onTick(deltaMs) {
            if (disposed || !Number.isFinite(deltaMs))
                return;
            simulation.simulateTick({ ships, state, deltaMs: Math.max(0, deltaMs) });
        },
        onDispose() {
            if (disposed)
                return;
            disposed = true;
            for (const sessionId of [...sessions.keys()]) {
                const record = sessions.get(sessionId);
                if (record)
                    removeSession(record.client);
            }
            ships.clear();
            shipsByUser.clear();
            sessions.clear();
            sequenceByShip.clear();
            messageWindowBySession.clear();
            droppedSessions.clear();
        },
        resolveParticipantContext(userId) {
            const shipId = shipsByUser.get(userId);
            const runtime = shipId ? ships.get(shipId) : undefined;
            if (!runtime)
                return null;
            return {
                position: { ...runtime.movement.position },
                stations: Object.entries(options.targetObjects).map(([id, position]) => ({ id, position: { ...position } }))
            };
        }
    };
};
exports.createMmoommRoomPolicy = createMmoommRoomPolicy;
exports.createRoomPolicy = exports.createMmoommRoomPolicy;
/** Preserves MMOOMM room sharing while excluding volatile asteroid collider state from identity. */
const resolveRoomIdentityConfiguration = (productConfiguration) => {
    if (!isRecord(productConfiguration) || !isRecord(productConfiguration.serverRoomOptions))
        return productConfiguration;
    const serverRoomOptions = Object.fromEntries(Object.entries(productConfiguration.serverRoomOptions).filter(([key]) => key !== 'occupiedSpheres'));
    return { ...productConfiguration, serverRoomOptions };
};
exports.resolveRoomIdentityConfiguration = resolveRoomIdentityConfiguration;
//# sourceMappingURL=roomPolicy.js.map