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
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommEconomyPolicy = void 0;
__exportStar(require("./geometry"), exports);
__exportStar(require("./miningPolicy"), exports);
__exportStar(require("./orderBookPolicy"), exports);
__exportStar(require("./tradePolicy"), exports);
__exportStar(require("./types"), exports);
const miningPolicy_1 = require("./miningPolicy");
const tradePolicy_1 = require("./tradePolicy");
/** Stable pure-policy surface consumed through the verified Node adapter. */
const createMmoommEconomyPolicy = () => Object.freeze({
    marketNomenclatureCodes: Object.freeze(Object.keys(tradePolicy_1.MMOOMM_MARKET_RULES)),
    defaultMiningResourceCode: 'ORE',
    miningOperationKind: 'Mine',
    resolveNomenclatureUnit: tradePolicy_1.resolveMmoommNomenclatureUnit,
    buildMarketEntries: tradePolicy_1.buildMmoommMarketEntries,
    summarizeCargo: tradePolicy_1.summarizeMmoommCargo,
    isWithinMarketRadius: tradePolicy_1.isWithinMmoommMarketRadius,
    evaluateTrade: tradePolicy_1.evaluateMmoommTrade,
    validateMiningConfig: miningPolicy_1.validateMiningPolicyConfig,
    evaluateMiningFire: miningPolicy_1.evaluateMmoommMiningFire,
    roundMiningMass: miningPolicy_1.roundMmoommMiningMass
});
exports.createMmoommEconomyPolicy = createMmoommEconomyPolicy;
//# sourceMappingURL=index.js.map