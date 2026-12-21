import { type MmoommProductionFailureCode, type MmoommProductionQuantity, type MmoommProductionSnapshot, type MmoommProductionState } from './productionPolicy.types.js';
export declare const createMmoommProductionState: (snapshot: MmoommProductionSnapshot) => MmoommProductionState;
export declare const validateState: (input: unknown, planBudget?: import("./productionPolicy.plan.js").PlanAnalysisBudget) => MmoommProductionFailureCode | null;
export declare const inputAvailabilityError: (inventory: readonly MmoommProductionQuantity[], requiredInputs: readonly MmoommProductionQuantity[]) => MmoommProductionFailureCode | null;
export declare const hasCapacityForActiveJobs: (state: MmoommProductionState) => boolean;
//# sourceMappingURL=productionPolicy.state.d.ts.map