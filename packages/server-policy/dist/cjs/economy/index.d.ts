export * from './geometry';
export * from './miningPolicy';
export * from './orderBookPolicy';
export * from './tradePolicy';
export * from './types';
/** Stable pure-policy surface consumed through the verified Node adapter. */
export declare const createMmoommEconomyPolicy: () => Readonly<{
    marketNomenclatureCodes: readonly string[];
    defaultMiningResourceCode: "ORE";
    miningOperationKind: "Mine";
    resolveNomenclatureUnit: (nomenclatureCode: string, unit: string | null) => string;
    buildMarketEntries: (nomenclature: readonly import("./tradePolicy").MarketNomenclature[], prices: import("./tradePolicy").MarketPriceConstants) => import("./types").EconomyPolicyResult<import("@teknokomo/mmoomm-contracts").EconomyMarketEntry[], "ECONOMY_MARKET_DISABLED">;
    summarizeCargo: (rows: readonly Readonly<{
        nomenclatureCode: string;
        quantity: number;
        massPerUnitKg: number;
    }>[]) => import("./tradePolicy").MmoommCargoSummary;
    isWithinMarketRadius: (shipPosition: import("./geometry").MmoommPosition | null, stationPositions: readonly import("./geometry").MmoommPosition[], marketRadiusMeters: number) => boolean;
    evaluateTrade: (input: import("./tradePolicy").TradePolicyInput) => import("./types").EconomyPolicyResult<import("./tradePolicy").TradeOperationIntent, import("./tradePolicy").TradePolicyFailureCode>;
    validateMiningConfig: (config: import("./miningPolicy").MiningPolicyConfig) => import("./types").EconomyPolicyResult<void, "MINING_POSTING_FAILED">;
    evaluateMiningFire: (input: import("./miningPolicy").MiningFirePolicyInput) => import("./types").EconomyPolicyResult<import("./miningPolicy").MiningFireIntent, import("./miningPolicy").MiningPolicyFailureCode>;
    roundMiningMass: (value: number) => number;
}>;
//# sourceMappingURL=index.d.ts.map