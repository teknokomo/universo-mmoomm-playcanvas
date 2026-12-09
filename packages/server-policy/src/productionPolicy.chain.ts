import type { MmoommProductionChainResult, MmoommProductionPlan, MmoommProductionState } from './productionPolicy.types'
import { analyzePlan } from './productionPolicy.plan'
import { inputAvailabilityError, validateState } from './productionPolicy.state'
import { freezePlan, sortedLines } from './productionPolicy.shared'
import type { MmoommPilotSkillEffects } from './pilotSkillsPolicy'

export const validateMmoommProductionChain = (
  snapshot: MmoommProductionState,
  plan: MmoommProductionPlan,
  pilotSkillEffects?: Pick<MmoommPilotSkillEffects, 'productionSpeedBonusBps'>
): MmoommProductionChainResult => {
  const stateError = validateState(snapshot)
  if (stateError) return Object.freeze({ ok: false, code: stateError })
  const analysis = analyzePlan(snapshot, plan, undefined, pilotSkillEffects?.productionSpeedBonusBps ?? 0)
  if (!analysis.ok) return Object.freeze({ ok: false, code: analysis.code })
  const stockError = inputAvailabilityError(snapshot.inventory, analysis.requiredInputs)
  if (stockError) return Object.freeze({ ok: false, code: stockError })
  return Object.freeze({
    ok: true,
    chain: Object.freeze({
      plan: freezePlan(analysis.plan),
      orderedStepIds: Object.freeze([...analysis.orderedStepIds]),
      requiredInputs: sortedLines(analysis.requiredInputs),
      outputs: sortedLines(analysis.outputs),
      durationMs: analysis.durationMs
    })
  })
}

/** Applies one reserve, start, complete, cancel, or recovery intent without persisting state. */
