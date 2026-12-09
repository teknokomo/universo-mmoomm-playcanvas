import { type MmoommProductionFailureCode, type MmoommProductionPlan, type MmoommProductionQuantity, type MmoommProductionState } from './productionPolicy.types.d.ts';
export type PlanAnalysis = Readonly<{
    ok: true;
    plan: MmoommProductionPlan;
    orderedStepIds: readonly string[];
    requiredInputs: readonly MmoommProductionQuantity[];
    outputs: readonly MmoommProductionQuantity[];
    durationMs: number;
}> | Readonly<{
    ok: false;
    code: MmoommProductionFailureCode;
}>;
export type PlanAnalysisBudget = {
    remainingSearchSteps: number;
    remainingEdgeChecks: number;
};
export declare const createPlanAnalysisBudget: () => PlanAnalysisBudget;
export declare const analyzePlan: (state: MmoommProductionState, input: unknown, budget?: PlanAnalysisBudget, productionSpeedBonusBps?: number) => PlanAnalysis;
//# sourceMappingURL=productionPolicy.plan.d.ts.map