export * from './geometry.js';
export * from './miningPolicy.js';
export * from './orderBookPolicy.js';
export * from './tradePolicy.js';
export * from './types.js';
/** Stable pure-policy surface consumed through the verified Node adapter. */
export declare const createMmoommEconomyPolicy: () => Readonly<{
    marketNomenclatureCodes: readonly string[];
    defaultMiningResourceCode: "ORE";
    miningOperationKind: "Mine";
    resolveNomenclatureUnit: (nomenclatureCode: string, unit: string | null) => string;
    buildMarketEntries: (nomenclature: readonly import("./tradePolicy.js").MarketNomenclature[], prices: import("./tradePolicy.js").MarketPriceConstants) => import("./types.js").EconomyPolicyResult<import("@teknokomo/mmoomm-contracts").EconomyMarketEntry[], "ECONOMY_MARKET_DISABLED">;
    summarizeCargo: (rows: readonly Readonly<{
        nomenclatureCode: string;
        quantity: number;
        massPerUnitKg: number;
    }>[]) => import("./tradePolicy.js").MmoommCargoSummary;
    isWithinMarketRadius: (shipPosition: import("./geometry.js").MmoommPosition | null, stationPositions: readonly import("./geometry.js").MmoommPosition[], marketRadiusMeters: number) => boolean;
    evaluateTrade: (input: import("./tradePolicy.js").TradePolicyInput) => import("./types.js").EconomyPolicyResult<import("./tradePolicy.js").TradeOperationIntent, import("./tradePolicy.js").TradePolicyFailureCode>;
    validateMiningConfig: (config: import("./miningPolicy.js").MiningPolicyConfig) => import("./types.js").EconomyPolicyResult<void, "MINING_POSTING_FAILED">;
    evaluateMiningFire: (input: import("./miningPolicy.js").MiningFirePolicyInput) => import("./types.js").EconomyPolicyResult<import("./miningPolicy.js").MiningFireIntent, import("./miningPolicy.js").MiningPolicyFailureCode>;
    roundMiningMass: (value: number) => number;
}>;
//# sourceMappingURL=index.d.ts.map