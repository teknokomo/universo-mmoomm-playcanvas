export * from './geometry.js';
export * from './miningPolicy.js';
export * from './orderBookPolicy.js';
export * from './tradePolicy.js';
export * from './types.js';
import { evaluateMmoommMiningFire, roundMmoommMiningMass, validateMiningPolicyConfig } from './miningPolicy.js';
import { buildMmoommMarketEntries, evaluateMmoommTrade, isWithinMmoommMarketRadius, MMOOMM_MARKET_RULES, resolveMmoommNomenclatureUnit, summarizeMmoommCargo } from './tradePolicy.js';
/** Stable pure-policy surface consumed through the verified Node adapter. */
export const createMmoommEconomyPolicy = () => Object.freeze({
    marketNomenclatureCodes: Object.freeze(Object.keys(MMOOMM_MARKET_RULES)),
    defaultMiningResourceCode: 'ORE',
    miningOperationKind: 'Mine',
    resolveNomenclatureUnit: resolveMmoommNomenclatureUnit,
    buildMarketEntries: buildMmoommMarketEntries,
    summarizeCargo: summarizeMmoommCargo,
    isWithinMarketRadius: isWithinMmoommMarketRadius,
    evaluateTrade: evaluateMmoommTrade,
    validateMiningConfig: validateMiningPolicyConfig,
    evaluateMiningFire: evaluateMmoommMiningFire,
    roundMiningMass: roundMmoommMiningMass
});
//# sourceMappingURL=index.js.map