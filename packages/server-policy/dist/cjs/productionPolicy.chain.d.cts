import type { MmoommProductionChainResult, MmoommProductionPlan, MmoommProductionState } from './productionPolicy.types';
import type { MmoommPilotSkillEffects } from './pilotSkillsPolicy';
export declare const validateMmoommProductionChain: (snapshot: MmoommProductionState, plan: MmoommProductionPlan, pilotSkillEffects?: Pick<MmoommPilotSkillEffects, "productionSpeedBonusBps">) => MmoommProductionChainResult;
/** Applies one reserve, start, complete, cancel, or recovery intent without persisting state. */
//# sourceMappingURL=productionPolicy.chain.d.ts.map