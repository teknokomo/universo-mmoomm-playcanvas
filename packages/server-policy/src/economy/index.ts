export * from './geometry'
export * from './miningPolicy'
export * from './orderBookPolicy'
export * from './tradePolicy'
export * from './types'

import { evaluateMmoommMiningFire, roundMmoommMiningMass, validateMiningPolicyConfig } from './miningPolicy'
import {
  buildMmoommMarketEntries,
  evaluateMmoommTrade,
  isWithinMmoommMarketRadius,
  MMOOMM_MARKET_RULES,
  resolveMmoommNomenclatureUnit,
  summarizeMmoommCargo
} from './tradePolicy'

/** Stable pure-policy surface consumed through the verified Node adapter. */
export const createMmoommEconomyPolicy = () =>
  Object.freeze({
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
  })
