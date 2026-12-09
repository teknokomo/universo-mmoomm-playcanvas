import { type MmoommProductionCommand, type MmoommProductionState, type MmoommProductionTransitionResult } from './productionPolicy.types.d.ts';
import type { MmoommPilotSkillEffects } from './pilotSkillsPolicy.d.ts';
/** Validates a bounded production DAG and calculates its exact external inputs and remaining outputs. */
export declare const transitionMmoommProductionJob: (input: MmoommProductionState, command: MmoommProductionCommand, pilotSkillEffects?: Pick<MmoommPilotSkillEffects, "productionSpeedBonusBps">) => MmoommProductionTransitionResult;
//# sourceMappingURL=productionPolicy.transitions.d.ts.map