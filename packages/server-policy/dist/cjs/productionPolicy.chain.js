"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMmoommProductionChain = void 0;
const productionPolicy_plan_1 = require("./productionPolicy.plan");
const productionPolicy_state_1 = require("./productionPolicy.state");
const productionPolicy_shared_1 = require("./productionPolicy.shared");
const validateMmoommProductionChain = (snapshot, plan, pilotSkillEffects) => {
    const stateError = (0, productionPolicy_state_1.validateState)(snapshot);
    if (stateError)
        return Object.freeze({ ok: false, code: stateError });
    const analysis = (0, productionPolicy_plan_1.analyzePlan)(snapshot, plan, undefined, pilotSkillEffects?.productionSpeedBonusBps ?? 0);
    if (!analysis.ok)
        return Object.freeze({ ok: false, code: analysis.code });
    const stockError = (0, productionPolicy_state_1.inputAvailabilityError)(snapshot.inventory, analysis.requiredInputs);
    if (stockError)
        return Object.freeze({ ok: false, code: stockError });
    return Object.freeze({
        ok: true,
        chain: Object.freeze({
            plan: (0, productionPolicy_shared_1.freezePlan)(analysis.plan),
            orderedStepIds: Object.freeze([...analysis.orderedStepIds]),
            requiredInputs: (0, productionPolicy_shared_1.sortedLines)(analysis.requiredInputs),
            outputs: (0, productionPolicy_shared_1.sortedLines)(analysis.outputs),
            durationMs: analysis.durationMs
        })
    });
};
exports.validateMmoommProductionChain = validateMmoommProductionChain;
/** Applies one reserve, start, complete, cancel, or recovery intent without persisting state. */
//# sourceMappingURL=productionPolicy.chain.js.map