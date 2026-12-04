import { z } from 'zod';
/**
 * Types-local UUID v7 schema: the types package stays zod-only, so the shared
 * `uuidV7Schema` from `@universo-react/utils` cannot be imported here (utils
 * depends on types → circular import).
 */
export declare const economyUuidV7Schema: z.ZodString;
export declare const economyErrorCodeSchema: z.ZodEnum<{
    ECONOMY_NOT_AT_STATION: "ECONOMY_NOT_AT_STATION";
    ECONOMY_UNKNOWN_NOMENCLATURE: "ECONOMY_UNKNOWN_NOMENCLATURE";
    ECONOMY_INVALID_QUANTITY: "ECONOMY_INVALID_QUANTITY";
    ECONOMY_INSUFFICIENT_CARGO: "ECONOMY_INSUFFICIENT_CARGO";
    ECONOMY_INSUFFICIENT_FUNDS: "ECONOMY_INSUFFICIENT_FUNDS";
    ECONOMY_CAPACITY_EXCEEDED: "ECONOMY_CAPACITY_EXCEEDED";
    ECONOMY_MARKET_DISABLED: "ECONOMY_MARKET_DISABLED";
    ECONOMY_IDEMPOTENCY_CONFLICT: "ECONOMY_IDEMPOTENCY_CONFLICT";
    ECONOMY_IDEMPOTENCY_KEY_INVALID: "ECONOMY_IDEMPOTENCY_KEY_INVALID";
    ECONOMY_POSTING_FAILED: "ECONOMY_POSTING_FAILED";
    MINING_INVALID_TARGET: "MINING_INVALID_TARGET";
    MINING_TARGET_NOT_FOUND: "MINING_TARGET_NOT_FOUND";
    MINING_NO_FLIGHT_SESSION: "MINING_NO_FLIGHT_SESSION";
    MINING_OUT_OF_RANGE: "MINING_OUT_OF_RANGE";
    MINING_DEPLETED: "MINING_DEPLETED";
    MINING_COOLDOWN: "MINING_COOLDOWN";
    MINING_INVALID_PAYLOAD: "MINING_INVALID_PAYLOAD";
    MINING_POSTING_FAILED: "MINING_POSTING_FAILED";
}>;
export type EconomyErrorCode = z.infer<typeof economyErrorCodeSchema>;
export declare const economyErrorStatusByCode: Record<EconomyErrorCode, 400 | 404 | 409 | 422 | 500>;
export declare const economyTradeKindSchema: z.ZodEnum<{
    sell: "sell";
    buy: "buy";
    mine: "mine";
}>;
/** Market sides never include `mine` — the belt has no market rows. */
export declare const economyMarketSideSchema: z.ZodEnum<{
    sell: "sell";
    buy: "buy";
}>;
export type EconomyMarketSide = z.infer<typeof economyMarketSideSchema>;
export declare const economyTradeRequestSchema: z.ZodObject<{
    stationId: z.ZodOptional<z.ZodString>;
    nomenclatureCode: z.ZodString;
    quantity: z.ZodNumber;
}, z.core.$strict>;
export type EconomyTradeRequest = z.infer<typeof economyTradeRequestSchema>;
export declare const economyCargoEntrySchema: z.ZodObject<{
    nomenclatureCode: z.ZodString;
    nomenclatureName: z.ZodString;
    quantity: z.ZodNumber;
    unit: z.ZodString;
    massKg: z.ZodNumber;
}, z.core.$strip>;
export type EconomyCargoEntry = z.infer<typeof economyCargoEntrySchema>;
/**
 * Trade response shape (TZ §8.2) — `{ operationId, walletBalance, cargo }`.
 * Shared between the backend service gate and the client API surface so both
 * validate against ONE contract.
 */
export declare const economyTradeResponseSchema: z.ZodObject<{
    operationId: z.ZodString;
    walletBalance: z.ZodNumber;
    cargo: z.ZodArray<z.ZodObject<{
        nomenclatureCode: z.ZodString;
        nomenclatureName: z.ZodString;
        quantity: z.ZodNumber;
        unit: z.ZodString;
        massKg: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strict>;
export type EconomyTradeResponse = z.infer<typeof economyTradeResponseSchema>;
export declare const economySummarySchema: z.ZodObject<{
    wallet: z.ZodObject<{
        currency: z.ZodString;
        balance: z.ZodNumber;
    }, z.core.$strip>;
    cargo: z.ZodArray<z.ZodObject<{
        nomenclatureCode: z.ZodString;
        nomenclatureName: z.ZodString;
        quantity: z.ZodNumber;
        unit: z.ZodString;
        massKg: z.ZodNumber;
    }, z.core.$strip>>;
    capacity: z.ZodObject<{
        usedKg: z.ZodNumber;
        maxKg: z.ZodNumber;
    }, z.core.$strip>;
    market: z.ZodArray<z.ZodObject<{
        nomenclatureCode: z.ZodString;
        nomenclatureName: z.ZodString;
        side: z.ZodEnum<{
            sell: "sell";
            buy: "buy";
        }>;
        price: z.ZodNumber;
        unit: z.ZodString;
    }, z.core.$strip>>;
    operations: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        type: z.ZodString;
        quantity: z.ZodNumber;
        total: z.ZodNumber;
        occurredAt: z.ZodString;
    }, z.core.$strip>>;
    atStation: z.ZodBoolean;
    stationName: z.ZodNullable<z.ZodString>;
}, z.core.$strict>;
export type EconomySummary = z.infer<typeof economySummarySchema>;
export type EconomyMarketEntry = z.infer<typeof economySummarySchema>['market'][number];
export type EconomyOperationEntry = z.infer<typeof economySummarySchema>['operations'][number];
/**
 * Mining fire request (mining TZ §8.2) — the client supplies ONLY the asteroid
 * code. `.strict()` is the FR-030 mechanism: any forbidden/server-owned client
 * field (quantity/mass/price/remaining/cargo/…) or unknown key fails validation
 * and the route maps it to 422 `MINING_INVALID_PAYLOAD`.
 */
export declare const economyMineRequestSchema: z.ZodObject<{
    asteroidCode: z.ZodString;
}, z.core.$strict>;
export type EconomyMineRequest = z.infer<typeof economyMineRequestSchema>;
export declare const economyMiningChunkSchema: z.ZodObject<{
    id: z.ZodString;
    massKg: z.ZodNumber;
    scale: z.ZodNumber;
}, z.core.$strict>;
export type EconomyMiningChunk = z.infer<typeof economyMiningChunkSchema>;
/**
 * Fire response (mining TZ §8.2) — `remainingQuantityKg` is rounded to 0.1 kg
 * server-side (TZ §8.1). The wallet echo proves `Mine` did not touch it.
 */
export declare const economyMineResponseSchema: z.ZodObject<{
    operationId: z.ZodString;
    asteroid: z.ZodObject<{
        code: z.ZodString;
        remainingQuantityKg: z.ZodNumber;
        status: z.ZodEnum<{
            Active: "Active";
            Depleted: "Depleted";
        }>;
    }, z.core.$strict>;
    chunks: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        massKg: z.ZodNumber;
        scale: z.ZodNumber;
    }, z.core.$strict>>;
    cargo: z.ZodObject<{
        usedKg: z.ZodNumber;
        capacityKg: z.ZodNumber;
    }, z.core.$strict>;
    wallet: z.ZodObject<{
        balance: z.ZodNumber;
        currency: z.ZodString;
    }, z.core.$strict>;
}, z.core.$strict>;
export type EconomyMineResponse = z.infer<typeof economyMineResponseSchema>;
export declare const economyAsteroidStateSchema: z.ZodObject<{
    code: z.ZodString;
    name: z.ZodString;
    resourceCode: z.ZodString;
    position: z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, z.core.$strict>;
    scale: z.ZodNumber;
    totalQuantityKg: z.ZodNumber;
    remainingQuantityKg: z.ZodNumber;
    status: z.ZodEnum<{
        Active: "Active";
        Depleted: "Depleted";
    }>;
    visualVariant: z.ZodNumber;
}, z.core.$strict>;
export type EconomyAsteroidState = z.infer<typeof economyAsteroidStateSchema>;
/**
 * Belt snapshot for `GET /runtime/economy/mining/state` (mining TZ §8.1).
 * `chunkVisualLifetimeMs` travels to the client so chunk visuals never hardcode
 * server constants; remainders arrive rounded to 0.1 kg.
 */
export declare const economyMiningStateSchema: z.ZodObject<{
    asteroids: z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        name: z.ZodString;
        resourceCode: z.ZodString;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        scale: z.ZodNumber;
        totalQuantityKg: z.ZodNumber;
        remainingQuantityKg: z.ZodNumber;
        status: z.ZodEnum<{
            Active: "Active";
            Depleted: "Depleted";
        }>;
        visualVariant: z.ZodNumber;
    }, z.core.$strict>>;
    constants: z.ZodObject<{
        miningRadiusMeters: z.ZodNumber;
        miningCooldownMs: z.ZodNumber;
        chunkMassMinKg: z.ZodNumber;
        chunkMassMaxKg: z.ZodNumber;
        chunkVisualLifetimeMs: z.ZodNumber;
        statePollMs: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>;
export type EconomyMiningState = z.infer<typeof economyMiningStateSchema>;
//# sourceMappingURL=economyRuntime.d.ts.map