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
exports.transitionMmoommStructurePlacement = exports.createMmoommStructurePlacementState = exports.mmoommStructurePlacementAuthorizationSchema = exports.mmoommStructurePlacementOperationSchema = exports.mmoommStructurePlacementStateSchema = exports.mmoommStructurePlacementRulesSchema = exports.MAX_MMOOMM_STRUCTURE_RADIUS_MM = exports.MAX_MMOOMM_STRUCTURE_COORDINATE_MM = exports.MAX_MMOOMM_STRUCTURE_OPERATIONS = exports.MAX_MMOOMM_STRUCTURE_PLACEMENTS = exports.MAX_MMOOMM_STRUCTURE_COST_LINES = exports.MAX_MMOOMM_STRUCTURE_ZONES = exports.MAX_MMOOMM_STRUCTURE_BLUEPRINTS = void 0;
const z = __importStar(require("zod"));
exports.MAX_MMOOMM_STRUCTURE_BLUEPRINTS = 64;
exports.MAX_MMOOMM_STRUCTURE_ZONES = 64;
exports.MAX_MMOOMM_STRUCTURE_COST_LINES = 32;
exports.MAX_MMOOMM_STRUCTURE_PLACEMENTS = 500;
exports.MAX_MMOOMM_STRUCTURE_OPERATIONS = 1_024;
exports.MAX_MMOOMM_STRUCTURE_COORDINATE_MM = 1_000_000_000;
exports.MAX_MMOOMM_STRUCTURE_RADIUS_MM = 1_000_000;
const uuidV7Schema = z.uuidv7();
const userIdSchema = z.uuid();
const timestampSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const codeSchema = z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u);
const localizedNameSchema = z.strictObject({
    en: z.string().trim().min(1).max(120),
    ru: z.string().trim().min(1).max(120)
});
const coordinateSchema = z.number().int().min(-exports.MAX_MMOOMM_STRUCTURE_COORDINATE_MM).max(exports.MAX_MMOOMM_STRUCTURE_COORDINATE_MM);
const positionSchema = z.strictObject({ x: coordinateSchema, y: coordinateSchema, z: coordinateSchema });
const positiveQuantitySchema = z.number().int().min(1).max(1_000_000_000);
const structureZoneSchema = z.strictObject({
    zoneCode: codeSchema,
    zoneType: z.enum(['orbital', 'surface', 'industrial']),
    center: positionSchema,
    radiusMm: z.number().int().min(1).max(exports.MAX_MMOOMM_STRUCTURE_COORDINATE_MM)
});
const structureCostSchema = z.strictObject({
    itemCode: codeSchema,
    quantity: positiveQuantitySchema
});
const structureBlueprintSchema = z.strictObject({
    blueprintCode: codeSchema,
    name: localizedNameSchema,
    description: localizedNameSchema,
    allowedZoneTypes: z
        .array(z.enum(['orbital', 'surface', 'industrial']))
        .min(1)
        .max(3),
    collisionRadiusMm: z.number().int().min(1).max(exports.MAX_MMOOMM_STRUCTURE_RADIUS_MM),
    costs: z.array(structureCostSchema).min(1).max(exports.MAX_MMOOMM_STRUCTURE_COST_LINES)
});
exports.mmoommStructurePlacementRulesSchema = z.strictObject({
    rulesVersion: z.number().int().min(1).max(2_147_483_647),
    zones: z.array(structureZoneSchema).min(1).max(exports.MAX_MMOOMM_STRUCTURE_ZONES),
    blueprints: z.array(structureBlueprintSchema).min(1).max(exports.MAX_MMOOMM_STRUCTURE_BLUEPRINTS)
});
const inventoryEntrySchema = z.strictObject({
    itemCode: codeSchema,
    quantity: z.number().int().min(0).max(1_000_000_000)
});
const placementSchema = z.strictObject({
    placementId: uuidV7Schema,
    ownerUserId: userIdSchema,
    blueprintCode: codeSchema,
    zoneCode: codeSchema,
    position: positionSchema,
    collisionRadiusMm: z.number().int().min(1).max(exports.MAX_MMOOMM_STRUCTURE_RADIUS_MM),
    placedAtMs: timestampSchema
});
const operationReceiptSchema = z.strictObject({
    operationId: uuidV7Schema,
    actorUserId: userIdSchema,
    placementId: uuidV7Schema,
    requestFingerprint: z.string().min(1).max(4_096),
    revision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
});
exports.mmoommStructurePlacementStateSchema = z.strictObject({
    worldId: uuidV7Schema,
    rulesVersion: z.number().int().min(1).max(2_147_483_647),
    revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    updatedAtMs: timestampSchema,
    placements: z.array(placementSchema).max(exports.MAX_MMOOMM_STRUCTURE_PLACEMENTS).readonly(),
    operations: z.array(operationReceiptSchema).max(exports.MAX_MMOOMM_STRUCTURE_OPERATIONS).readonly()
});
exports.mmoommStructurePlacementOperationSchema = z.strictObject({
    type: z.literal('place'),
    operationId: uuidV7Schema,
    actorUserId: userIdSchema,
    placementId: uuidV7Schema,
    expectedRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    nowMs: timestampSchema,
    blueprintCode: codeSchema,
    position: positionSchema
});
exports.mmoommStructurePlacementAuthorizationSchema = z.strictObject({
    actorUserId: userIdSchema,
    worldId: uuidV7Schema,
    role: z.enum(['operator', 'denied'])
});
const failure = (code) => Object.freeze({ ok: false, code });
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const parseRules = (value) => {
    const parsed = exports.mmoommStructurePlacementRulesSchema.safeParse(value);
    if (!parsed.success)
        return null;
    const zoneCodes = new Set();
    for (const zone of parsed.data.zones) {
        if (zoneCodes.has(zone.zoneCode))
            return null;
        zoneCodes.add(zone.zoneCode);
    }
    const blueprintCodes = new Set();
    for (const blueprint of parsed.data.blueprints) {
        if (blueprintCodes.has(blueprint.blueprintCode))
            return null;
        blueprintCodes.add(blueprint.blueprintCode);
        const allowedZones = new Set(blueprint.allowedZoneTypes);
        if (allowedZones.size !== blueprint.allowedZoneTypes.length)
            return null;
        const costCodes = new Set();
        for (const cost of blueprint.costs) {
            if (costCodes.has(cost.itemCode))
                return null;
            costCodes.add(cost.itemCode);
        }
    }
    return parsed.data;
};
const squaredDistance = (left, right) => {
    const dx = BigInt(left.x) - BigInt(right.x);
    const dy = BigInt(left.y) - BigInt(right.y);
    const dz = BigInt(left.z) - BigInt(right.z);
    return dx * dx + dy * dy + dz * dz;
};
const isInsideZone = (position, zone) => squaredDistance(position, zone.center) <= BigInt(zone.radiusMm) * BigInt(zone.radiusMm);
const findAllowedZone = (position, blueprint, rules) => [...rules.zones]
    .filter((zone) => blueprint.allowedZoneTypes.includes(zone.zoneType) && isInsideZone(position, zone))
    .sort((left, right) => left.zoneCode.localeCompare(right.zoneCode))[0] ?? null;
const cloneFrozenState = (state) => Object.freeze({
    ...state,
    placements: Object.freeze(state.placements.map((placement) => Object.freeze({
        ...placement,
        position: Object.freeze({ ...placement.position })
    }))),
    operations: Object.freeze(state.operations.map((operation) => Object.freeze({ ...operation })))
});
const validateStateForRules = (state, rules) => {
    if (state.rulesVersion !== rules.rulesVersion)
        return 'RULES_VERSION_MISMATCH';
    const blueprintByCode = new Map(rules.blueprints.map((blueprint) => [blueprint.blueprintCode, blueprint]));
    const zoneByCode = new Map(rules.zones.map((zone) => [zone.zoneCode, zone]));
    const placementIds = new Set();
    const ownerPlacements = new Set();
    for (let index = 0; index < state.placements.length; index += 1) {
        const placement = state.placements[index];
        if (!placement)
            return 'INVALID_STATE';
        const blueprint = blueprintByCode.get(placement.blueprintCode);
        const zone = zoneByCode.get(placement.zoneCode);
        if (!blueprint ||
            !zone ||
            !userIdSchema.safeParse(placement.ownerUserId).success ||
            placementIds.has(placement.placementId) ||
            placement.collisionRadiusMm !== blueprint.collisionRadiusMm ||
            !blueprint.allowedZoneTypes.includes(zone.zoneType) ||
            !isInsideZone(placement.position, zone))
            return 'INVALID_STATE';
        placementIds.add(placement.placementId);
        const placementKey = placement.blueprintCode + '|' + placement.position.x + '|' + placement.position.y + '|' + placement.position.z;
        if (ownerPlacements.has(placementKey))
            return 'INVALID_STATE';
        ownerPlacements.add(placementKey);
        for (let priorIndex = 0; priorIndex < index; priorIndex += 1) {
            const prior = state.placements[priorIndex];
            if (!prior)
                return 'INVALID_STATE';
            const minimumDistance = BigInt(placement.collisionRadiusMm + prior.collisionRadiusMm);
            if (squaredDistance(placement.position, prior.position) < minimumDistance * minimumDistance)
                return 'INVALID_STATE';
        }
    }
    const operationIds = new Set();
    let lastRevision = 0;
    for (const operation of state.operations) {
        const placement = state.placements.find((item) => item.placementId === operation.placementId);
        if (operationIds.has(operation.operationId) ||
            operation.revision <= lastRevision ||
            operation.revision > state.revision ||
            !placement ||
            placement.ownerUserId !== operation.actorUserId)
            return 'INVALID_STATE';
        operationIds.add(operation.operationId);
        lastRevision = operation.revision;
    }
    return null;
};
const createMmoommStructurePlacementState = (input) => {
    if (!isRecord(input))
        return failure('INVALID_STATE');
    const rules = parseRules(input.rules);
    if (!rules)
        return failure('INVALID_RULES');
    if (!uuidV7Schema.safeParse(input.worldId).success || !timestampSchema.safeParse(input.nowMs).success)
        return failure('INVALID_STATE');
    const state = exports.mmoommStructurePlacementStateSchema.safeParse({
        worldId: input.worldId,
        rulesVersion: rules.rulesVersion,
        revision: 0,
        updatedAtMs: input.nowMs,
        placements: [],
        operations: []
    });
    if (!state.success || validateStateForRules(state.data, rules))
        return failure('INVALID_STATE');
    return Object.freeze({ ok: true, value: cloneFrozenState(state.data) });
};
exports.createMmoommStructurePlacementState = createMmoommStructurePlacementState;
const requestFingerprint = (operation) => JSON.stringify({
    type: operation.type,
    operationId: operation.operationId,
    actorUserId: operation.actorUserId,
    placementId: operation.placementId,
    expectedRevision: operation.expectedRevision,
    blueprintCode: operation.blueprintCode,
    position: operation.position
});
const transitionMmoommStructurePlacement = (input) => {
    if (!isRecord(input))
        return failure('INVALID_OPERATION');
    const rules = parseRules(input.rules);
    if (!rules)
        return failure('INVALID_RULES');
    const parsedState = exports.mmoommStructurePlacementStateSchema.safeParse(input.state);
    if (!parsedState.success)
        return failure('INVALID_STATE');
    const state = parsedState.data;
    const stateError = validateStateForRules(state, rules);
    if (stateError)
        return failure(stateError);
    const operationResult = exports.mmoommStructurePlacementOperationSchema.safeParse(input.operation);
    if (!operationResult.success)
        return failure('INVALID_OPERATION');
    const operation = operationResult.data;
    const authorizationResult = exports.mmoommStructurePlacementAuthorizationSchema.safeParse(input.authorization);
    if (!authorizationResult.success)
        return failure('UNAUTHORIZED');
    const authorization = authorizationResult.data;
    const parsedInventory = z.array(inventoryEntrySchema).max(256).safeParse(input.inventory);
    if (!parsedInventory.success)
        return failure('INVALID_STATE');
    if (authorization.worldId !== state.worldId)
        return failure('WORLD_SCOPE_MISMATCH');
    if (authorization.role === 'denied')
        return failure('UNAUTHORIZED');
    if (authorization.actorUserId !== operation.actorUserId)
        return failure('UNAUTHORIZED');
    const fingerprint = requestFingerprint(operation);
    const priorOperation = state.operations.find((receipt) => receipt.operationId === operation.operationId);
    if (priorOperation) {
        if (priorOperation.requestFingerprint !== fingerprint)
            return failure('OPERATION_ID_CONFLICT');
        const placement = state.placements.find((item) => item.placementId === operation.placementId);
        if (!placement || placement.ownerUserId !== operation.actorUserId)
            return failure('INVALID_STATE');
        return Object.freeze({
            ok: true,
            state: cloneFrozenState(state),
            placement,
            changed: false,
            replayed: true,
            hostCommands: Object.freeze([])
        });
    }
    if (operation.expectedRevision !== state.revision)
        return failure('REVISION_CONFLICT');
    if (operation.nowMs < state.updatedAtMs)
        return failure('TIMESTAMP_OUT_OF_ORDER');
    if (state.revision >= Number.MAX_SAFE_INTEGER)
        return failure('REVISION_EXHAUSTED');
    if (state.operations.length >= exports.MAX_MMOOMM_STRUCTURE_OPERATIONS)
        return failure('OPERATION_LOG_FULL');
    if (state.placements.length >= exports.MAX_MMOOMM_STRUCTURE_PLACEMENTS)
        return failure('STRUCTURE_LIMIT_REACHED');
    const blueprint = rules.blueprints.find((item) => item.blueprintCode === operation.blueprintCode);
    if (!blueprint)
        return failure('BLUEPRINT_UNAVAILABLE');
    if (state.placements.some((placement) => placement.blueprintCode === blueprint.blueprintCode &&
        placement.position.x === operation.position.x &&
        placement.position.y === operation.position.y &&
        placement.position.z === operation.position.z))
        return failure('DUPLICATE_PLACEMENT');
    const zone = findAllowedZone(operation.position, blueprint, rules);
    if (!zone)
        return failure('ZONE_NOT_ALLOWED');
    for (const placement of state.placements) {
        const minimumDistance = BigInt(blueprint.collisionRadiusMm + placement.collisionRadiusMm);
        if (squaredDistance(operation.position, placement.position) < minimumDistance * minimumDistance) {
            return failure('PLACEMENT_COLLISION');
        }
    }
    const inventory = new Map();
    for (const entry of parsedInventory.data) {
        if (inventory.has(entry.itemCode))
            return failure('INVALID_STATE');
        inventory.set(entry.itemCode, entry.quantity);
    }
    for (const cost of blueprint.costs) {
        if ((inventory.get(cost.itemCode) ?? 0) < cost.quantity)
            return failure('INSUFFICIENT_STOCK');
    }
    for (const cost of blueprint.costs)
        inventory.set(cost.itemCode, (inventory.get(cost.itemCode) ?? 0) - cost.quantity);
    const placement = Object.freeze({
        placementId: operation.placementId,
        ownerUserId: operation.actorUserId,
        blueprintCode: blueprint.blueprintCode,
        zoneCode: zone.zoneCode,
        position: Object.freeze({ ...operation.position }),
        collisionRadiusMm: blueprint.collisionRadiusMm,
        placedAtMs: operation.nowMs
    });
    const revision = state.revision + 1;
    const nextStateResult = exports.mmoommStructurePlacementStateSchema.safeParse({
        ...state,
        revision,
        updatedAtMs: operation.nowMs,
        placements: [...state.placements, placement],
        operations: [
            ...state.operations,
            {
                operationId: operation.operationId,
                actorUserId: operation.actorUserId,
                placementId: operation.placementId,
                requestFingerprint: fingerprint,
                revision
            }
        ]
    });
    if (!nextStateResult.success || validateStateForRules(nextStateResult.data, rules))
        return failure('INVALID_STATE');
    const nextState = cloneFrozenState(nextStateResult.data);
    const persistedPlacement = nextState.placements.find((item) => item.placementId === placement.placementId);
    if (!persistedPlacement)
        return failure('INVALID_STATE');
    const hostCommand = Object.freeze({
        type: 'compare_and_set_structure_placement_state',
        expectedRevision: state.revision,
        nextState,
        inventoryDebits: Object.freeze(blueprint.costs.map((cost) => Object.freeze({ ...cost })))
    });
    return Object.freeze({
        ok: true,
        state: nextState,
        placement: persistedPlacement,
        changed: true,
        replayed: false,
        hostCommands: Object.freeze([hostCommand])
    });
};
exports.transitionMmoommStructurePlacement = transitionMmoommStructurePlacement;
//# sourceMappingURL=structurePlacementPolicy.js.map