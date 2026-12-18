export * from './geometry.d.ts';
export * from './miningPolicy.d.ts';
export * from './orderBookPolicy.d.ts';
export * from './tradePolicy.d.ts';
export * from './types.d.ts';
/** Stable pure-policy surface consumed through the verified Node adapter. */
export declare const createMmoommEconomyPolicy: () => Readonly<{
    marketNomenclatureCodes: readonly string[];
    defaultMiningResourceCode: "ORE";
    miningOperationKind: "Mine";
    resolveNomenclatureUnit: (nomenclatureCode: string, unit: string | null) => string;
    buildMarketEntries: (nomenclature: readonly import("./tradePolicy.d.ts").MarketNomenclature[], prices: import("./tradePolicy.d.ts").MarketPriceConstants) => import("./types.d.ts").EconomyPolicyResult<import("@teknokomo/mmoomm-contracts").EconomyMarketEntry[], "ECONOMY_MARKET_DISABLED">;
    summarizeCargo: (rows: readonly Readonly<{
        nomenclatureCode: string;
        quantity: number;
        massPerUnitKg: number;
    }>[]) => import("./tradePolicy.d.ts").MmoommCargoSummary;
    isWithinMarketRadius: (shipPosition: import("./geometry.d.ts").MmoommPosition | null, stationPositions: readonly import("./geometry.d.ts").MmoommPosition[], marketRadiusMeters: number) => boolean;
    evaluateTrade: (input: import("./tradePolicy.d.ts").TradePolicyInput) => import("./types.d.ts").EconomyPolicyResult<import("./tradePolicy.d.ts").TradeOperationIntent, import("./tradePolicy.d.ts").TradePolicyFailureCode>;
    validateMiningConfig: (config: import("./miningPolicy.d.ts").MiningPolicyConfig) => import("./types.d.ts").EconomyPolicyResult<void, "MINING_POSTING_FAILED">;
    evaluateMiningFire: (input: import("./miningPolicy.d.ts").MiningFirePolicyInput) => import("./types.d.ts").EconomyPolicyResult<import("./miningPolicy.d.ts").MiningFireIntent, import("./miningPolicy.d.ts").MiningPolicyFailureCode>;
    roundMiningMass: (value: number) => number;
}>;
//# sourceMappingURL=index.d.ts.map