"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveRoomIdentityConfiguration = exports.createRoomPolicy = exports.createMmoommRoomPolicy = void 0;
const colyseus_1 = require("@teknokomo/mmoomm-contracts/colyseus");
const playcanvas_1 = require("@teknokomo/mmoomm-contracts/playcanvas");
const zod_1 = require("zod");
const shipIntegrityPolicy_1 = require("./shipIntegrityPolicy");
const structurePlacementPolicy_1 = require("./structurePlacementPolicy");
const roomSimulation_1 = require("./roomSimulation");
const roomMovement_1 = require("./roomMovement");
const roomSchema_1 = require("./roomSchema");
const RECONNECT_WINDOW_SECONDS = 30;
const MAX_MESSAGES_PER_SECOND_PER_CLIENT = 30;
const MAX_QUEUED_INPUTS_PER_SHIP = 32;
const MAX_INPUT_SEQUENCE_WINDOW = 32;
const MAX_SCENE_COORDINATE_ABS = 100000;
const MAX_MESSAGE_TYPE_LENGTH = 64;
const MAX_RECENT_HOST_EVENT_OPERATION_IDS = 1024;
const MAX_GATE_TRANSFER_RECORDS = 1024;
const MMOOMM_GATE_TRANSFER_HANDOFF_MESSAGE_TYPE = 'gate_transfer_handoff';
const MMOOMM_GATE_TRANSFER_HANDOFF_ACK_MESSAGE_TYPE = 'gate_transfer_handoff_ack';
const MMOOMM_SHIP_NAVIGATION_TARGET_SET_EVENT_TYPE = 'mmoomm.ship.navigation-target-set.v1';
const MMOOMM_CONTROLLER_LEASE_CHANGED_EVENT_TYPE = 'mmoomm.controller-lease.changed';
const MMOOMM_PRODUCTION_JOB_UPDATED_EVENT_TYPE = 'mmoomm.production.job.updated';
const MMOOMM_PRODUCTION_JOB_UPDATED_MESSAGE_TYPE = 'mmoomm_production_job_updated';
const MMOOMM_LOGISTICS_SHIPMENT_UPDATED_EVENT_TYPE = 'mmoomm.logistics.shipment.updated';
const MMOOMM_LOGISTICS_SHIPMENT_UPDATED_MESSAGE_TYPE = 'mmoomm_logistics_shipment_updated';
const MMOOMM_SHIP_INTEGRITY_UPDATED_EVENT_TYPE = 'mmoomm.ship-integrity.updated';
const MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE = 'mmoomm_ship_integrity_updated';
const MMOOMM_STRUCTURE_PLACEMENT_UPDATED_EVENT_TYPE = 'mmoomm.structure-placement.updated';
const MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE = 'mmoomm_structure_placement_updated';
const HOST_EVENT_ACTOR_ID_SCHEMA = zod_1.z.string().trim().min(1).max(128);
const HOST_EVENT_UUID_V7_PATTERN = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$(?![\s\S])/u;
const UUID_V7_SCHEMA = zod_1.z.string().max(36).regex(HOST_EVENT_UUID_V7_PATTERN);
const gateTransferHandoffAckSchema = zod_1.z.object({ transferId: UUID_V7_SCHEMA }).strict();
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
const mmoommNavigationTargetSetHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: zod_1.z.string().max(36).regex(HOST_EVENT_UUID_V7_PATTERN),
    eventType: zod_1.z.literal(MMOOMM_SHIP_NAVIGATION_TARGET_SET_EVENT_TYPE),
    aggregateType: zod_1.z.literal('ship'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        target: zod_1.z
            .object({
            x: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
            y: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
            z: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS)
        })
            .strict()
    })
        .strict()
})
    .strict();
const mmoommControllerLeaseHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: UUID_V7_SCHEMA,
    eventType: zod_1.z.literal(MMOOMM_CONTROLLER_LEASE_CHANGED_EVENT_TYPE),
    aggregateType: zod_1.z.literal('flight_ship'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        shipId: UUID_V7_SCHEMA,
        shipStateVersion: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
        controllerId: zod_1.z.string().trim().min(1).max(128).nullable(),
        fencingToken: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
        expiresAtMs: zod_1.z.number().finite().nonnegative().nullable(),
        integrityRevision: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
        integrity: zod_1.z.number().int().min(0).max(shipIntegrityPolicy_1.MAX_MMOOMM_SHIP_INTEGRITY),
        maxIntegrity: zod_1.z.number().int().min(1).max(shipIntegrityPolicy_1.MAX_MMOOMM_SHIP_INTEGRITY),
        disabled: zod_1.z.boolean(),
        position: zod_1.z
            .object({
            x: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
            y: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
            z: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS)
        })
            .strict()
    })
        .strict()
})
    .strict()
    .refine((event) => event.aggregateId === event.payload.shipId, { message: 'aggregateId must match the persistent ship id' })
    .refine((event) => (event.payload.controllerId === null) === (event.payload.expiresAtMs === null), {
    message: 'controller and lease expiration must be present together'
})
    .refine((event) => event.payload.integrity <= event.payload.maxIntegrity, {
    message: 'integrity must not exceed maxIntegrity'
})
    .refine((event) => event.payload.disabled === (event.payload.integrity === 0), {
    message: 'disabled must match zero integrity'
});
const mmoommGateTransferHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: UUID_V7_SCHEMA,
    eventType: zod_1.z.enum([
        'mmoomm.gate-transfer.reserved',
        'mmoomm.gate-transfer.committed',
        'mmoomm.gate-transfer.recovering',
        'mmoomm.gate-transfer.arrived',
        'mmoomm.gate-transfer.cancelled'
    ]),
    aggregateType: zod_1.z.literal('flight_ship'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        transferId: UUID_V7_SCHEMA,
        shipId: UUID_V7_SCHEMA,
        sourceWorldId: UUID_V7_SCHEMA,
        sourceGateId: UUID_V7_SCHEMA,
        destinationWorldId: UUID_V7_SCHEMA,
        destinationGateId: UUID_V7_SCHEMA,
        shipStateVersion: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
        transferVersion: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
        status: zod_1.z.enum(['reserved', 'committed', 'recovering', 'arrived', 'cancelled']),
        shipWorldId: UUID_V7_SCHEMA,
        positionX: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
        positionY: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
        positionZ: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
        controllerLeaseRevocation: zod_1.z
            .object({ fencingToken: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER) })
            .strict()
            .optional()
    })
        .strict()
})
    .strict()
    .refine((event) => event.aggregateId === event.payload.shipId, { message: 'aggregateId must match the persistent ship id' })
    .refine((event) => event.eventType.endsWith(`.${event.payload.status}`), { message: 'event type must match transfer status' })
    .refine((event) => event.payload.shipWorldId === (event.payload.status === 'arrived' ? event.payload.destinationWorldId : event.payload.sourceWorldId), { message: 'ship world must match the gate transfer status' })
    .refine((event) => event.payload.sourceWorldId !== event.payload.destinationWorldId, {
    message: 'gate transfer must cross worlds'
})
    .refine((event) => (event.payload.status === 'arrived') === (event.payload.controllerLeaseRevocation !== undefined), {
    message: 'arrival must carry a controller lease revocation'
});
const mmoommProductionJobUpdatedHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: UUID_V7_SCHEMA,
    eventType: zod_1.z.literal(MMOOMM_PRODUCTION_JOB_UPDATED_EVENT_TYPE),
    aggregateType: zod_1.z.literal('production_state'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        productionStateId: UUID_V7_SCHEMA,
        facilityId: UUID_V7_SCHEMA,
        worldId: UUID_V7_SCHEMA,
        jobId: UUID_V7_SCHEMA,
        status: zod_1.z.enum(['reserved', 'running', 'recovering', 'completed', 'cancelled']),
        revision: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
    })
        .strict()
})
    .strict()
    .refine((event) => event.aggregateId === event.payload.productionStateId, {
    message: 'aggregateId must match the production state id'
});
const mmoommLogisticsShipmentUpdatedHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: UUID_V7_SCHEMA,
    eventType: zod_1.z.literal(MMOOMM_LOGISTICS_SHIPMENT_UPDATED_EVENT_TYPE),
    aggregateType: zod_1.z.literal('logistics_state'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        shipmentId: UUID_V7_SCHEMA,
        revision: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
        status: zod_1.z.enum(['reserved', 'in_transit', 'delivered', 'cancelled'])
    })
        .strict()
})
    .strict();
const mmoommShipIntegrityUpdatedHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: UUID_V7_SCHEMA,
    eventType: zod_1.z.literal(MMOOMM_SHIP_INTEGRITY_UPDATED_EVENT_TYPE),
    aggregateType: zod_1.z.literal('flight_ship'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        shipId: UUID_V7_SCHEMA,
        revision: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
        integrity: zod_1.z.number().int().min(0).max(shipIntegrityPolicy_1.MAX_MMOOMM_SHIP_INTEGRITY),
        maxIntegrity: zod_1.z.number().int().min(1).max(shipIntegrityPolicy_1.MAX_MMOOMM_SHIP_INTEGRITY),
        disabled: zod_1.z.boolean(),
        shipStateVersion: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
        controllerId: zod_1.z.string().trim().min(1).max(128).nullable(),
        fencingToken: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
        expiresAtMs: zod_1.z.number().finite().nonnegative().nullable(),
        position: zod_1.z
            .object({
            x: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
            y: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS),
            z: zod_1.z.number().finite().min(-MAX_SCENE_COORDINATE_ABS).max(MAX_SCENE_COORDINATE_ABS)
        })
            .strict()
    })
        .strict()
})
    .strict()
    .refine((event) => event.aggregateId === event.payload.shipId, { message: 'aggregateId must match the ship id' })
    .refine((event) => event.payload.integrity <= event.payload.maxIntegrity, {
    message: 'integrity must not exceed maxIntegrity'
})
    .refine((event) => event.payload.disabled === (event.payload.integrity === 0), {
    message: 'disabled must match zero integrity'
})
    .refine((event) => (event.payload.controllerId === null) === (event.payload.expiresAtMs === null), {
    message: 'controller and lease expiration must be present together'
});
const mmoommStructurePlacementUpdatedHostEventSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: UUID_V7_SCHEMA,
    eventType: zod_1.z.literal(MMOOMM_STRUCTURE_PLACEMENT_UPDATED_EVENT_TYPE),
    aggregateType: zod_1.z.literal('world'),
    aggregateId: UUID_V7_SCHEMA,
    occurredAt: zod_1.z.string().max(30).datetime({ offset: false }),
    payload: zod_1.z
        .object({
        placement: zod_1.z
            .object({
            placementId: UUID_V7_SCHEMA,
            blueprintCode: zod_1.z
                .string()
                .min(1)
                .max(64)
                .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u),
            zoneCode: zod_1.z
                .string()
                .min(1)
                .max(64)
                .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u),
            position: zod_1.z
                .object({
                x: zod_1.z.number().int().min(-structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_COORDINATE_MM).max(structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_COORDINATE_MM),
                y: zod_1.z.number().int().min(-structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_COORDINATE_MM).max(structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_COORDINATE_MM),
                z: zod_1.z.number().int().min(-structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_COORDINATE_MM).max(structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_COORDINATE_MM)
            })
                .strict(),
            collisionRadiusMm: zod_1.z.number().int().min(1).max(structurePlacementPolicy_1.MAX_MMOOMM_STRUCTURE_RADIUS_MM),
            placedAtMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
        })
            .strict(),
        revision: zod_1.z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
    })
        .strict()
})
    .strict();
const mmoommHostEventSchema = zod_1.z.union([
    mmoommNavigationTargetSetHostEventSchema,
    mmoommControllerLeaseHostEventSchema,
    mmoommGateTransferHostEventSchema,
    mmoommProductionJobUpdatedHostEventSchema,
    mmoommLogisticsShipmentUpdatedHostEventSchema,
    mmoommShipIntegrityUpdatedHostEventSchema,
    mmoommStructurePlacementUpdatedHostEventSchema
]);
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
    // The host signs this opaque scope after resolving the user's persisted ship WorldId.
    // First-run users must be bootstrapped before matchmaking; there is no shared fallback scope.
    const effectiveScopeId = context.scopeId;
    if (typeof effectiveScopeId !== 'string' || effectiveScopeId.trim().length === 0) {
        throw new Error('MMOOMM_ROOM_POLICY_SCOPE_INVALID');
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
    const recentHostEventOperations = new Map();
    const pendingGateHandoffs = new Map();
    const completedGateTransfers = new Map();
    let disposed = false;
    const rememberHostEventOperation = (operationId, signature) => {
        recentHostEventOperations.set(operationId, signature);
        if (recentHostEventOperations.size > MAX_RECENT_HOST_EVENT_OPERATION_IDS) {
            const oldestOperationId = recentHostEventOperations.keys().next().value;
            if (oldestOperationId)
                recentHostEventOperations.delete(oldestOperationId);
        }
    };
    const rememberGateTransferRecord = (records, actorId, record) => {
        records.set(actorId, record);
        if (records.size > MAX_GATE_TRANSFER_RECORDS) {
            const oldestActorId = records.keys().next().value;
            if (oldestActorId)
                records.delete(oldestActorId);
        }
    };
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
    const createPersistedShipRuntime = (shipId, ownerUserId, position, integrity = {
        revision: 0,
        integrity: shipIntegrityPolicy_1.MAX_MMOOMM_SHIP_INTEGRITY,
        maxIntegrity: shipIntegrityPolicy_1.MAX_MMOOMM_SHIP_INTEGRITY,
        disabled: false
    }) => {
        const ownerSessions = Array.from(sessions.values()).filter((session) => session.userId === ownerUserId && session.canControl);
        const activeSessions = ownerSessions.filter((session) => !droppedSessions.has(session.client.sessionId));
        const displayName = [...ownerSessions]
            .reverse()
            .find((session) => session.client.displayName?.trim())
            ?.client.displayName?.trim();
        const spawnPosition = simulation.resolveSpawnPosition(ships, position);
        if (!spawnPosition)
            throw new Error('MMOOMM_ROOM_SPAWN_UNAVAILABLE');
        const movement = primitives.createStoppedMovementState(spawnPosition);
        const runtime = {
            shipId,
            ownerUserId,
            scopeId: effectiveScopeId,
            displayName: displayName || `Player ${ships.size + 1}`,
            movement,
            heading: { x: 1, y: 0, z: 0 },
            currentCommand: { type: 'stop', objectId: '' },
            inputQueue: [],
            reconnectingUntil: activeSessions.length > 0 ? null : capabilities.now() + RECONNECT_WINDOW_SECONDS * 1000,
            sessions: new Set(activeSessions.map((session) => session.client.sessionId)),
            persistentShipStateVersion: 0,
            lastNavigationTargetEventTimeMs: null,
            controllerFencingToken: 0,
            controllerLeaseOperationId: null,
            controllerLease: null,
            integrityRevision: integrity.revision,
            integrity: integrity.integrity,
            maxIntegrity: integrity.maxIntegrity,
            disabled: integrity.disabled,
            gateTransferId: null,
            lastGateTransferId: null,
            lastGateTransferVersion: 0
        };
        const shipState = new schemas.ShipState();
        shipState.shipId = shipId;
        shipState.displayName = runtime.displayName;
        shipState.connected = activeSessions.length > 0;
        Object.assign(shipState.position, movement.position);
        Object.assign(shipState.velocity, movement.velocity);
        Object.assign(shipState.heading, runtime.heading);
        Object.assign(shipState.target, { x: 0, y: 0, z: 0 });
        shipState.currentCommand = 'stop';
        shipState.currentCommandObjectId = '';
        shipState.lastProcessedInputSeq = 0;
        shipState.lastServerTick = state.serverTick;
        shipState.hasTarget = false;
        shipState.speed = 0;
        ships.set(shipId, runtime);
        shipsByUser.set(ownerUserId, shipId);
        sequenceByShip.set(shipId, 0);
        state.ships.set(shipId, shipState);
        for (const session of ownerSessions)
            session.shipId = shipId;
        for (const session of activeSessions) {
            runtime.sessions.add(session.client.sessionId);
            session.client.send('local_ship_assigned', { shipId });
        }
        return { runtime, shipState };
    };
    const applyShipIntegritySnapshot = (runtime, shipState, snapshot) => {
        if (snapshot.revision < runtime.integrityRevision)
            return;
        if (snapshot.revision === runtime.integrityRevision) {
            if (snapshot.integrity !== runtime.integrity ||
                snapshot.maxIntegrity !== runtime.maxIntegrity ||
                snapshot.disabled !== runtime.disabled) {
                throw new Error('MMOOMM_HOST_EVENT_INTEGRITY_REVISION_CONFLICT');
            }
            return;
        }
        runtime.integrityRevision = snapshot.revision;
        runtime.integrity = snapshot.integrity;
        runtime.maxIntegrity = snapshot.maxIntegrity;
        runtime.disabled = snapshot.disabled;
        if (!snapshot.disabled)
            return;
        runtime.inputQueue.length = 0;
        runtime.movement = primitives.createStoppedMovementState(runtime.movement.position);
        runtime.currentCommand = { type: 'stop', objectId: '' };
        Object.assign(shipState.position, runtime.movement.position);
        Object.assign(shipState.velocity, runtime.movement.velocity);
        Object.assign(shipState.heading, runtime.heading);
        Object.assign(shipState.target, { x: 0, y: 0, z: 0 });
        shipState.currentCommand = 'stop';
        shipState.currentCommandObjectId = '';
        shipState.hasTarget = false;
        shipState.speed = 0;
    };
    const sendPendingGateHandoff = (trustedActorId) => {
        const handoff = pendingGateHandoffs.get(trustedActorId);
        if (!handoff)
            return;
        for (const session of sessions.values()) {
            if (session.userId !== trustedActorId || !session.canControl)
                continue;
            try {
                session.client.send(MMOOMM_GATE_TRANSFER_HANDOFF_MESSAGE_TYPE, handoff);
            }
            catch {
                // The pending handoff is replayed on reconnect or host-event redelivery.
            }
        }
    };
    const removeShipForGateHandoff = (runtime, handoff) => {
        for (const session of sessions.values()) {
            if (session.userId !== runtime.ownerUserId || session.shipId !== runtime.shipId)
                continue;
            session.shipId = null;
            try {
                session.client.send(MMOOMM_GATE_TRANSFER_HANDOFF_MESSAGE_TYPE, handoff);
            }
            catch {
                // Keep the handoff pending so a reconnect or outbox replay can deliver it.
            }
        }
        runtime.sessions.clear();
        ships.delete(runtime.shipId);
        if (shipsByUser.get(runtime.ownerUserId) === runtime.shipId)
            shipsByUser.delete(runtime.ownerUserId);
        state.ships.delete(runtime.shipId);
        sequenceByShip.delete(runtime.shipId);
    };
    const sendControllerLeaseAppliedAcknowledgement = (runtime, operationId, expectedLease) => {
        const lease = runtime.controllerLease;
        const currentLeaseSubsumesExpected = Boolean(expectedLease?.controllerId &&
            expectedLease.expiresAtMs !== null &&
            lease &&
            lease.controllerId === expectedLease.controllerId &&
            lease.fencingToken === expectedLease.fencingToken &&
            runtime.controllerFencingToken === expectedLease.fencingToken &&
            lease.expiresAtMs >= expectedLease.expiresAtMs &&
            lease.expiresAtMs > capabilities.now());
        if (!operationId ||
            !lease ||
            lease.fencingToken !== runtime.controllerFencingToken ||
            (runtime.controllerLeaseOperationId !== operationId && !currentLeaseSubsumesExpected)) {
            return;
        }
        const payload = { operationId, shipId: runtime.shipId, fencingToken: lease.fencingToken };
        for (const sessionId of runtime.sessions) {
            const session = sessions.get(sessionId);
            if (!session || session.userId !== runtime.ownerUserId || !session.canControl)
                continue;
            try {
                session.client.send(colyseus_1.MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE, payload);
            }
            catch {
                // Room state is authoritative; a lost acknowledgement can be replayed after reconnect.
            }
        }
    };
    const applyNavigationTargetSetEvent = (hostEvent) => {
        const runtime = ships.get(hostEvent.aggregateId);
        const shipState = state.ships.get(hostEvent.aggregateId);
        if (!runtime || !shipState)
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_NOT_FOUND');
        if (runtime.scopeId !== effectiveScopeId)
            throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
        const occurredAtMs = Date.parse(hostEvent.occurredAt);
        if (!Number.isFinite(occurredAtMs) ||
            (runtime.lastNavigationTargetEventTimeMs !== null && occurredAtMs <= runtime.lastNavigationTargetEventTimeMs)) {
            return;
        }
        const movement = runtime.movement;
        const cancelledInputSequence = Math.max(shipState.lastProcessedInputSeq, sequenceByShip.get(runtime.shipId) ?? shipState.lastProcessedInputSeq);
        const bodyRadius = Math.max(Math.abs(options.controlledHalfExtents.x), Math.abs(options.controlledHalfExtents.z));
        const occupiedShips = Array.from(ships.values())
            .filter((candidate) => candidate.shipId !== runtime.shipId && !candidate.reconnectingUntil)
            .map((candidate) => ({
            position: { ...candidate.movement.position },
            radius: bodyRadius,
            halfExtents: { ...options.controlledHalfExtents },
            heading: { ...candidate.heading }
        }));
        const targetOutsideGuards = primitives.resolveSafeTargetOutsideGuards({ ...movement.position }, { ...hostEvent.payload.target }, options.guardBoxes, options.controlledHalfExtents, bodyRadius);
        const safeTarget = primitives.resolveSafeTargetOutsideOccupiedEntities({ ...movement.position }, targetOutsideGuards, [...occupiedShips, ...options.occupiedSpheres], options.controlledHalfExtents, bodyRadius);
        const nextMovement = primitives.applyMoveToPointIntent({
            position: { ...movement.position },
            velocity: { ...movement.velocity },
            target: movement.target ? { ...movement.target } : null,
            speed: movement.speed
        }, safeTarget);
        runtime.movement = nextMovement;
        runtime.currentCommand = { type: 'move_to_point', objectId: '' };
        runtime.inputQueue = [];
        Object.assign(shipState.position, nextMovement.position);
        Object.assign(shipState.velocity, nextMovement.velocity);
        Object.assign(shipState.heading, runtime.heading);
        Object.assign(shipState.target, safeTarget);
        shipState.currentCommand = 'move_to_point';
        shipState.currentCommandObjectId = '';
        shipState.hasTarget = true;
        shipState.speed = nextMovement.speed;
        shipState.lastProcessedInputSeq = cancelledInputSequence;
        sequenceByShip.set(runtime.shipId, cancelledInputSequence);
        runtime.lastNavigationTargetEventTimeMs = occurredAtMs;
    };
    const applyControllerLeaseEvent = (hostEvent, trustedActorId) => {
        const completedTransfer = completedGateTransfers.get(trustedActorId);
        if (completedTransfer) {
            if (hostEvent.payload.shipStateVersion <= completedTransfer.shipStateVersion)
                return;
            throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
        }
        const persistentShipId = hostEvent.payload.shipId;
        const ownedShipId = shipsByUser.get(trustedActorId);
        let runtime = ownedShipId ? ships.get(ownedShipId) : undefined;
        let shipState = ownedShipId ? state.ships.get(ownedShipId) : undefined;
        if (Boolean(runtime) !== Boolean(shipState))
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_NOT_FOUND');
        if (runtime && shipState && runtime.ownerUserId !== trustedActorId)
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_CONFLICT');
        if (runtime && runtime.scopeId !== effectiveScopeId)
            throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
        if (runtime && runtime.shipId !== persistentShipId)
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_CONFLICT');
        const existingPersistentRuntime = ships.get(persistentShipId);
        if (existingPersistentRuntime && existingPersistentRuntime !== runtime) {
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_CONFLICT');
        }
        if (!runtime || !shipState) {
            const created = createPersistedShipRuntime(persistentShipId, trustedActorId, hostEvent.payload.position, {
                revision: hostEvent.payload.integrityRevision,
                integrity: hostEvent.payload.integrity,
                maxIntegrity: hostEvent.payload.maxIntegrity,
                disabled: hostEvent.payload.disabled
            });
            runtime = created.runtime;
            shipState = created.shipState;
        }
        applyShipIntegritySnapshot(runtime, shipState, {
            revision: hostEvent.payload.integrityRevision,
            integrity: hostEvent.payload.integrity,
            maxIntegrity: hostEvent.payload.maxIntegrity,
            disabled: hostEvent.payload.disabled
        });
        if (hostEvent.payload.shipStateVersion <= runtime.persistentShipStateVersion)
            return;
        const incomingToken = hostEvent.payload.fencingToken;
        if (incomingToken < runtime.controllerFencingToken)
            throw new Error('MMOOMM_HOST_EVENT_FENCING_CONFLICT');
        const nextLease = hostEvent.payload.controllerId !== null &&
            hostEvent.payload.expiresAtMs !== null &&
            hostEvent.payload.expiresAtMs > capabilities.now()
            ? {
                controllerId: hostEvent.payload.controllerId,
                fencingToken: incomingToken,
                expiresAtMs: hostEvent.payload.expiresAtMs
            }
            : null;
        runtime.persistentShipStateVersion = hostEvent.payload.shipStateVersion;
        runtime.controllerFencingToken = incomingToken;
        runtime.controllerLease = nextLease;
        runtime.controllerLeaseOperationId = hostEvent.operationId;
    };
    const applyGateTransferEvent = (hostEvent, trustedActorId) => {
        const { status, transferId } = hostEvent.payload;
        const completedTransfer = completedGateTransfers.get(trustedActorId);
        if (completedTransfer?.transferId === transferId) {
            if (hostEvent.payload.shipStateVersion < completedTransfer.shipStateVersion)
                return;
            if (hostEvent.payload.shipStateVersion === completedTransfer.shipStateVersion &&
                hostEvent.payload.transferVersion <= completedTransfer.transferVersion) {
                if (status === 'arrived')
                    sendPendingGateHandoff(trustedActorId);
                return;
            }
            if (hostEvent.payload.shipStateVersion > completedTransfer.shipStateVersion) {
                throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
            }
        }
        const runtimeShipId = shipsByUser.get(trustedActorId);
        const runtime = runtimeShipId ? ships.get(runtimeShipId) : undefined;
        if (!runtime && status === 'arrived') {
            // The host routes this committed event to the transfer's original room scope.
            // A restarted room has no in-memory ship to remove, but must still complete
            // the durable transfer by delivering its client handoff.
            const handoff = { transferId };
            rememberGateTransferRecord(completedGateTransfers, trustedActorId, {
                transferId,
                transferVersion: hostEvent.payload.transferVersion,
                shipStateVersion: hostEvent.payload.shipStateVersion
            });
            rememberGateTransferRecord(pendingGateHandoffs, trustedActorId, handoff);
            sendPendingGateHandoff(trustedActorId);
            return;
        }
        if (!runtime)
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_NOT_FOUND');
        if (runtime.scopeId !== effectiveScopeId)
            throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
        const incomingShipStateVersion = hostEvent.payload.shipStateVersion;
        if (incomingShipStateVersion < runtime.persistentShipStateVersion)
            return;
        const advancesShipState = incomingShipStateVersion > runtime.persistentShipStateVersion;
        if (!advancesShipState && runtime.lastGateTransferId !== transferId)
            return;
        if (runtime.lastGateTransferId === transferId && hostEvent.payload.transferVersion <= runtime.lastGateTransferVersion)
            return;
        if (!advancesShipState && runtime.gateTransferId !== null && runtime.gateTransferId !== transferId)
            return;
        // A newer host ship version is authoritative over a transfer still held by
        // this room. This also lets a later reservation recover from an earlier
        // reservation/cancellation pair delivered out of order.
        if (advancesShipState) {
            runtime.persistentShipStateVersion = incomingShipStateVersion;
            runtime.lastGateTransferId = transferId;
            runtime.lastGateTransferVersion = 0;
            if (runtime.gateTransferId !== transferId)
                runtime.gateTransferId = null;
        }
        runtime.lastGateTransferId = transferId;
        runtime.lastGateTransferVersion = hostEvent.payload.transferVersion;
        if (status === 'cancelled' && runtime.gateTransferId === null)
            return;
        if (status === 'reserved' || status === 'committed' || status === 'recovering') {
            runtime.gateTransferId = transferId;
            return;
        }
        if (status === 'cancelled') {
            runtime.gateTransferId = null;
            return;
        }
        const nextFencingToken = hostEvent.payload.controllerLeaseRevocation?.fencingToken;
        if (nextFencingToken === undefined || nextFencingToken <= runtime.controllerFencingToken) {
            throw new Error('MMOOMM_HOST_EVENT_FENCING_CONFLICT');
        }
        runtime.controllerFencingToken = nextFencingToken;
        runtime.controllerLease = null;
        const handoff = { transferId };
        rememberGateTransferRecord(completedGateTransfers, trustedActorId, {
            transferId,
            transferVersion: hostEvent.payload.transferVersion,
            shipStateVersion: incomingShipStateVersion
        });
        rememberGateTransferRecord(pendingGateHandoffs, trustedActorId, handoff);
        removeShipForGateHandoff(runtime, handoff);
    };
    const applyProductionJobUpdatedEvent = (hostEvent, trustedActorId) => {
        const payload = { operationId: hostEvent.operationId, ...hostEvent.payload };
        for (const session of sessions.values()) {
            if (session.userId !== trustedActorId)
                continue;
            try {
                session.client.send(MMOOMM_PRODUCTION_JOB_UPDATED_MESSAGE_TYPE, payload);
            }
            catch {
                // The persisted production state is authoritative; clients can reload it after reconnect.
            }
        }
    };
    const applyLogisticsShipmentUpdatedEvent = (hostEvent, trustedActorId) => {
        const payload = { operationId: hostEvent.operationId, ...hostEvent.payload };
        for (const session of sessions.values()) {
            if (session.userId !== trustedActorId)
                continue;
            try {
                session.client.send(MMOOMM_LOGISTICS_SHIPMENT_UPDATED_MESSAGE_TYPE, payload);
            }
            catch {
                // The persisted logistics state is authoritative; clients can reload it after reconnect.
            }
        }
    };
    const applyShipIntegrityUpdatedEvent = (hostEvent, trustedActorId) => {
        const { shipId, revision, integrity, maxIntegrity, disabled } = hostEvent.payload;
        const completedTransfer = completedGateTransfers.get(trustedActorId);
        if (completedTransfer) {
            if (hostEvent.payload.shipStateVersion <= completedTransfer.shipStateVersion)
                return;
            throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
        }
        let runtime = ships.get(shipId);
        if (!runtime) {
            const created = createPersistedShipRuntime(shipId, trustedActorId, hostEvent.payload.position, {
                revision,
                integrity,
                maxIntegrity,
                disabled
            });
            runtime = created.runtime;
            runtime.persistentShipStateVersion = hostEvent.payload.shipStateVersion;
            runtime.controllerFencingToken = hostEvent.payload.fencingToken;
            runtime.controllerLease =
                hostEvent.payload.controllerId !== null &&
                    hostEvent.payload.expiresAtMs !== null &&
                    hostEvent.payload.expiresAtMs > capabilities.now()
                    ? {
                        controllerId: hostEvent.payload.controllerId,
                        fencingToken: hostEvent.payload.fencingToken,
                        expiresAtMs: hostEvent.payload.expiresAtMs
                    }
                    : null;
        }
        if (runtime.ownerUserId !== trustedActorId)
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_CONFLICT');
        if (runtime.scopeId !== effectiveScopeId)
            throw new Error('MMOOMM_HOST_EVENT_SCOPE_MISMATCH');
        if (hostEvent.payload.shipStateVersion < runtime.persistentShipStateVersion)
            return;
        if (hostEvent.payload.fencingToken < runtime.controllerFencingToken) {
            throw new Error('MMOOMM_HOST_EVENT_FENCING_CONFLICT');
        }
        const shipState = state.ships.get(shipId);
        if (!shipState)
            throw new Error('MMOOMM_HOST_EVENT_AGGREGATE_NOT_FOUND');
        applyShipIntegritySnapshot(runtime, shipState, { revision, integrity, maxIntegrity, disabled });
        runtime.persistentShipStateVersion = hostEvent.payload.shipStateVersion;
        runtime.controllerFencingToken = hostEvent.payload.fencingToken;
        runtime.controllerLease =
            hostEvent.payload.controllerId !== null &&
                hostEvent.payload.expiresAtMs !== null &&
                hostEvent.payload.expiresAtMs > capabilities.now()
                ? {
                    controllerId: hostEvent.payload.controllerId,
                    fencingToken: hostEvent.payload.fencingToken,
                    expiresAtMs: hostEvent.payload.expiresAtMs
                }
                : null;
        const message = { operationId: hostEvent.operationId, shipId, revision, integrity, maxIntegrity, disabled };
        for (const session of sessions.values()) {
            if (session.userId !== trustedActorId || session.shipId !== shipId || !runtime.sessions.has(session.client.sessionId)) {
                continue;
            }
            try {
                session.client.send(MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE, message);
            }
            catch {
                // The persisted ship-integrity state is authoritative; clients can reload it after reconnect.
            }
        }
    };
    const applyStructurePlacementUpdatedEvent = (hostEvent) => {
        const { placement, revision } = hostEvent.payload;
        const message = {
            operationId: hostEvent.operationId,
            revision,
            placement: {
                placementId: placement.placementId,
                blueprintCode: placement.blueprintCode,
                zoneCode: placement.zoneCode,
                position: { x: placement.position.x, y: placement.position.y, z: placement.position.z },
                collisionRadiusMm: placement.collisionRadiusMm,
                placedAtMs: placement.placedAtMs
            }
        };
        // The host routes the event to the exact runtime scope; only live owners with an in-scope room ship receive it.
        for (const session of sessions.values()) {
            const shipId = session.shipId;
            const runtime = shipId ? ships.get(shipId) : undefined;
            if (!runtime ||
                session.userId !== runtime.ownerUserId ||
                runtime.scopeId !== effectiveScopeId ||
                !state.ships.has(runtime.shipId) ||
                !runtime.sessions.has(session.client.sessionId) ||
                droppedSessions.has(session.client.sessionId)) {
                continue;
            }
            try {
                session.client.send(MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE, message);
            }
            catch {
                // Placement state is persisted by the host; clients can reload it after reconnect.
            }
        }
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
            const existingShipId = client.canControl && client.userId ? shipsByUser.get(client.userId) : undefined;
            const runtime = existingShipId ? ships.get(existingShipId) : undefined;
            if (runtime && runtime.ownerUserId !== client.userId)
                return false;
            if (runtime) {
                runtime.reconnectingUntil = null;
                const existingState = state.ships.get(runtime.shipId);
                if (existingState) {
                    existingState.connected = true;
                    if (client.displayName?.trim())
                        existingState.displayName = client.displayName.trim();
                }
            }
            if (runtime)
                runtime.sessions.add(client.sessionId);
            const record = { client, userId: client.userId, shipId: runtime?.shipId ?? null, canControl: client.canControl };
            sessions.set(client.sessionId, record);
            if (!runtime && record.userId)
                sendPendingGateHandoff(record.userId);
            if (runtime) {
                client.send('local_ship_assigned', { shipId: runtime.shipId });
                sendControllerLeaseAppliedAcknowledgement(runtime, runtime.controllerLeaseOperationId);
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
            record.client = client;
            droppedSessions.delete(client.sessionId);
            if (!record.shipId) {
                if (record.userId)
                    sendPendingGateHandoff(record.userId);
                return true;
            }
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
            sendControllerLeaseAppliedAcknowledgement(runtime, runtime.controllerLeaseOperationId);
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
            if (messageType === MMOOMM_GATE_TRANSFER_HANDOFF_ACK_MESSAGE_TYPE) {
                if (!record.canControl || !record.userId || record.userId !== client.userId)
                    return;
                const parsedAck = gateTransferHandoffAckSchema.safeParse(payload);
                if (!parsedAck.success)
                    return;
                if (pendingGateHandoffs.get(record.userId)?.transferId === parsedAck.data.transferId) {
                    pendingGateHandoffs.delete(record.userId);
                }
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
            const lease = runtime.controllerLease;
            if (!lease ||
                runtime.disabled ||
                runtime.integrity <= 0 ||
                runtime.gateTransferId !== null ||
                lease.expiresAtMs <= now ||
                intent.controllerId !== lease.controllerId ||
                intent.fencingToken !== lease.fencingToken ||
                intent.fencingToken !== runtime.controllerFencingToken) {
                return;
            }
            const previousSequence = sequenceByShip.get(runtime.shipId) ?? 0;
            if (intent.seq <= previousSequence || intent.seq > previousSequence + MAX_INPUT_SEQUENCE_WINDOW)
                return;
            sequenceByShip.set(runtime.shipId, intent.seq);
            if (runtime.inputQueue.length >= MAX_QUEUED_INPUTS_PER_SHIP)
                runtime.inputQueue.shift();
            runtime.inputQueue.push(intent);
        },
        onHostEvent(event, trustedActorId) {
            if (disposed)
                throw new Error('MMOOMM_HOST_EVENT_UNAVAILABLE');
            const parsedEvent = mmoommHostEventSchema.safeParse(event);
            if (!parsedEvent.success)
                throw new Error('MMOOMM_HOST_EVENT_INVALID');
            const hostEvent = parsedEvent.data;
            let actorId;
            if (hostEvent.eventType !== MMOOMM_SHIP_NAVIGATION_TARGET_SET_EVENT_TYPE &&
                hostEvent.eventType !== MMOOMM_STRUCTURE_PLACEMENT_UPDATED_EVENT_TYPE) {
                const parsedActorId = HOST_EVENT_ACTOR_ID_SCHEMA.safeParse(trustedActorId);
                if (!parsedActorId.success)
                    throw new Error('MMOOMM_HOST_EVENT_ACTOR_REQUIRED');
                actorId = parsedActorId.data;
            }
            const signature = actorId === undefined ? JSON.stringify(hostEvent) : JSON.stringify({ event: hostEvent, trustedActorId: actorId });
            const existingSignature = recentHostEventOperations.get(hostEvent.operationId);
            if (existingSignature !== undefined) {
                if (existingSignature !== signature)
                    throw new Error('MMOOMM_HOST_EVENT_IDEMPOTENCY_CONFLICT');
                if (hostEvent.eventType === MMOOMM_CONTROLLER_LEASE_CHANGED_EVENT_TYPE && actorId) {
                    const runtimeShipId = shipsByUser.get(actorId);
                    const runtime = runtimeShipId ? ships.get(runtimeShipId) : undefined;
                    if (runtime)
                        sendControllerLeaseAppliedAcknowledgement(runtime, hostEvent.operationId, hostEvent.payload);
                }
                else if (hostEvent.eventType === 'mmoomm.gate-transfer.arrived' && actorId) {
                    sendPendingGateHandoff(actorId);
                }
                return;
            }
            if (hostEvent.eventType === MMOOMM_SHIP_NAVIGATION_TARGET_SET_EVENT_TYPE) {
                applyNavigationTargetSetEvent(hostEvent);
            }
            else if (hostEvent.eventType === MMOOMM_CONTROLLER_LEASE_CHANGED_EVENT_TYPE) {
                applyControllerLeaseEvent(hostEvent, actorId);
                const runtimeShipId = shipsByUser.get(actorId);
                const runtime = runtimeShipId ? ships.get(runtimeShipId) : undefined;
                if (runtime)
                    sendControllerLeaseAppliedAcknowledgement(runtime, hostEvent.operationId, hostEvent.payload);
            }
            else if (hostEvent.eventType === MMOOMM_PRODUCTION_JOB_UPDATED_EVENT_TYPE) {
                applyProductionJobUpdatedEvent(hostEvent, actorId);
            }
            else if (hostEvent.eventType === MMOOMM_LOGISTICS_SHIPMENT_UPDATED_EVENT_TYPE) {
                applyLogisticsShipmentUpdatedEvent(hostEvent, actorId);
            }
            else if (hostEvent.eventType === MMOOMM_SHIP_INTEGRITY_UPDATED_EVENT_TYPE) {
                applyShipIntegrityUpdatedEvent(hostEvent, actorId);
            }
            else if (hostEvent.eventType === MMOOMM_STRUCTURE_PLACEMENT_UPDATED_EVENT_TYPE) {
                applyStructurePlacementUpdatedEvent(hostEvent);
            }
            else {
                applyGateTransferEvent(hostEvent, actorId);
            }
            rememberHostEventOperation(hostEvent.operationId, signature);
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
            recentHostEventOperations.clear();
            pendingGateHandoffs.clear();
            completedGateTransfers.clear();
        },
        resolveParticipantContext(userId) {
            const shipId = shipsByUser.get(userId);
            const runtime = shipId ? ships.get(shipId) : undefined;
            if (!runtime)
                return null;
            return {
                shipId: runtime.shipId,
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