"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.economyMiningStateSchema = exports.economyAsteroidStateSchema = exports.economyMineResponseSchema = exports.economyMiningChunkSchema = exports.economyMineRequestSchema = exports.economySummarySchema = exports.economyTradeResponseSchema = exports.economyCargoEntrySchema = exports.economyTradeRequestSchema = exports.economyMarketSideSchema = exports.economyTradeKindSchema = exports.economyErrorStatusByCode = exports.economyErrorCodeSchema = exports.economyUuidV7Schema = void 0;
const zod_1 = require("zod");
/**
 * Types-local UUID v7 schema: the types package stays zod-only, so the shared
 * `uuidV7Schema` from `@universo-react/utils` cannot be imported here (utils
 * depends on types → circular import).
 */
exports.economyUuidV7Schema = zod_1.z
    .string()
    .uuid()
    .refine((value) => value[14] === '7', {
    message: 'Expected UUID v7'
});
exports.economyErrorCodeSchema = zod_1.z.enum([
    'ECONOMY_NOT_AT_STATION',
    'ECONOMY_UNKNOWN_NOMENCLATURE',
    'ECONOMY_INVALID_QUANTITY',
    'ECONOMY_INSUFFICIENT_CARGO',
    'ECONOMY_INSUFFICIENT_FUNDS',
    'ECONOMY_CAPACITY_EXCEEDED',
    'ECONOMY_MARKET_DISABLED',
    'ECONOMY_IDEMPOTENCY_CONFLICT',
    'ECONOMY_IDEMPOTENCY_KEY_INVALID',
    'ECONOMY_POSTING_FAILED',
    // Mining (TZ DOC-2026-006 §8.2): 401/403 stay on the shared runtime guard,
    // so MINING_AUTH_REQUIRED / MINING_PERMISSION_DENIED are reserved, not emitted.
    'MINING_INVALID_TARGET',
    'MINING_TARGET_NOT_FOUND',
    'MINING_NO_FLIGHT_SESSION',
    'MINING_OUT_OF_RANGE',
    'MINING_DEPLETED',
    'MINING_COOLDOWN',
    'MINING_INVALID_PAYLOAD',
    'MINING_POSTING_FAILED'
]);
exports.economyErrorStatusByCode = {
    ECONOMY_NOT_AT_STATION: 409,
    ECONOMY_UNKNOWN_NOMENCLATURE: 404,
    ECONOMY_INVALID_QUANTITY: 422,
    ECONOMY_INSUFFICIENT_CARGO: 409,
    ECONOMY_INSUFFICIENT_FUNDS: 409,
    ECONOMY_CAPACITY_EXCEEDED: 409,
    ECONOMY_MARKET_DISABLED: 409,
    ECONOMY_IDEMPOTENCY_CONFLICT: 409,
    ECONOMY_IDEMPOTENCY_KEY_INVALID: 400,
    ECONOMY_POSTING_FAILED: 500,
    // TZ DOC-2026-006 §8.2 statuses
    MINING_INVALID_TARGET: 400,
    MINING_TARGET_NOT_FOUND: 404,
    MINING_NO_FLIGHT_SESSION: 409,
    MINING_OUT_OF_RANGE: 409,
    MINING_DEPLETED: 409,
    MINING_COOLDOWN: 409,
    MINING_INVALID_PAYLOAD: 422,
    MINING_POSTING_FAILED: 500
}; // TZ §8.4 + mining TZ §8.2
exports.economyTradeKindSchema = zod_1.z.enum(['sell', 'buy', 'mine']);
/** Market sides never include `mine` — the belt has no market rows. */
exports.economyMarketSideSchema = zod_1.z.enum(['sell', 'buy']);
exports.economyTradeRequestSchema = zod_1.z
    .object({
    stationId: exports.economyUuidV7Schema.optional(),
    nomenclatureCode: zod_1.z.string().min(1).max(64),
    quantity: zod_1.z.number()
})
    .strict();
exports.economyCargoEntrySchema = zod_1.z.object({
    nomenclatureCode: zod_1.z.string().min(1),
    nomenclatureName: zod_1.z.string().min(1),
    quantity: zod_1.z.number(),
    unit: zod_1.z.string().min(1),
    massKg: zod_1.z.number().nonnegative()
}); // display-ready: names resolved server-side, codes only as stable keys
/**
 * Trade response shape (TZ §8.2) — `{ operationId, walletBalance, cargo }`.
 * Shared between the backend service gate and the client API surface so both
 * validate against ONE contract.
 */
exports.economyTradeResponseSchema = zod_1.z
    .object({
    operationId: exports.economyUuidV7Schema,
    walletBalance: zod_1.z.number(),
    cargo: zod_1.z.array(exports.economyCargoEntrySchema)
})
    .strict();
exports.economySummarySchema = zod_1.z
    .object({
    wallet: zod_1.z.object({ currency: zod_1.z.string().min(1), balance: zod_1.z.number() }),
    cargo: zod_1.z.array(exports.economyCargoEntrySchema),
    capacity: zod_1.z.object({ usedKg: zod_1.z.number(), maxKg: zod_1.z.number() }),
    market: zod_1.z.array(zod_1.z.object({
        nomenclatureCode: zod_1.z.string().min(1),
        nomenclatureName: zod_1.z.string().min(1),
        side: exports.economyMarketSideSchema,
        price: zod_1.z.number(),
        unit: zod_1.z.string().min(1)
    })),
    operations: zod_1.z.array(zod_1.z.object({
        id: exports.economyUuidV7Schema,
        type: zod_1.z.string(),
        quantity: zod_1.z.number(),
        total: zod_1.z.number(),
        occurredAt: zod_1.z.string()
    })),
    atStation: zod_1.z.boolean(),
    stationName: zod_1.z.string().nullable()
})
    .strict(); // superset of TZ §8.1 (additive: names/atStation/stationName) — no TZ field removed
/**
 * Mining fire request (mining TZ §8.2) — the client supplies ONLY the asteroid
 * code. `.strict()` is the FR-030 mechanism: any forbidden/server-owned client
 * field (quantity/mass/price/remaining/cargo/…) or unknown key fails validation
 * and the route maps it to 422 `MINING_INVALID_PAYLOAD`.
 */
exports.economyMineRequestSchema = zod_1.z
    .object({
    asteroidCode: zod_1.z.string().min(1).max(64)
})
    .strict();
exports.economyMiningChunkSchema = zod_1.z
    .object({
    id: zod_1.z.string().min(1),
    massKg: zod_1.z.number().positive(),
    scale: zod_1.z.number().positive() // visual coefficient, not an economic value
})
    .strict();
/**
 * Fire response (mining TZ §8.2) — `remainingQuantityKg` is rounded to 0.1 kg
 * server-side (TZ §8.1). The wallet echo proves `Mine` did not touch it.
 */
exports.economyMineResponseSchema = zod_1.z
    .object({
    operationId: exports.economyUuidV7Schema,
    asteroid: zod_1.z
        .object({
        code: zod_1.z.string().min(1),
        remainingQuantityKg: zod_1.z.number().nonnegative(),
        status: zod_1.z.enum(['Active', 'Depleted'])
    })
        .strict(),
    chunks: zod_1.z.array(exports.economyMiningChunkSchema).min(1).max(3),
    cargo: zod_1.z
        .object({
        usedKg: zod_1.z.number().nonnegative(),
        capacityKg: zod_1.z.number().positive()
    })
        .strict(),
    wallet: zod_1.z.object({ balance: zod_1.z.number(), currency: zod_1.z.string().min(1) }).strict()
})
    .strict();
exports.economyAsteroidStateSchema = zod_1.z
    .object({
    code: zod_1.z.string().min(1),
    name: zod_1.z.string().min(1),
    resourceCode: zod_1.z.string().min(1),
    position: zod_1.z.object({ x: zod_1.z.number(), y: zod_1.z.number(), z: zod_1.z.number() }).strict(),
    scale: zod_1.z.number().positive(),
    totalQuantityKg: zod_1.z.number().positive(),
    remainingQuantityKg: zod_1.z.number().nonnegative(), // rounded to 0.1 kg server-side (TZ §8.1)
    status: zod_1.z.enum(['Active', 'Depleted']),
    visualVariant: zod_1.z.number().int()
})
    .strict();
/**
 * Belt snapshot for `GET /runtime/economy/mining/state` (mining TZ §8.1).
 * `chunkVisualLifetimeMs` travels to the client so chunk visuals never hardcode
 * server constants; remainders arrive rounded to 0.1 kg.
 */
exports.economyMiningStateSchema = zod_1.z
    .object({
    asteroids: zod_1.z.array(exports.economyAsteroidStateSchema),
    constants: zod_1.z
        .object({
        miningRadiusMeters: zod_1.z.number().positive(),
        miningCooldownMs: zod_1.z.number().positive(),
        chunkMassMinKg: zod_1.z.number().positive(),
        chunkMassMaxKg: zod_1.z.number().positive(),
        chunkVisualLifetimeMs: zod_1.z.number().positive(),
        statePollMs: zod_1.z.number().positive()
    })
        .strict()
})
    .strict();
//# sourceMappingURL=economyRuntime.js.map