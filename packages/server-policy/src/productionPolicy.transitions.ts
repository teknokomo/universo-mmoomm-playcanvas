import {
  MAX_PRODUCTION_INVENTORY_ENTRIES,
  MAX_PRODUCTION_JOBS,
  MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH,
  MAX_PRODUCTION_OPERATIONS,
  MAX_PRODUCTION_JOB_DURATION_MS,
  MAX_PRODUCTION_RESERVATION_WINDOW_MS,
  MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION,
  type MmoommProductionCommand,
  type MmoommProductionFailureCode,
  type MmoommProductionHostCommand,
  type MmoommProductionJob,
  type MmoommProductionJobCommand,
  type MmoommProductionOperation,
  type MmoommProductionPlan,
  type MmoommProductionQuantity,
  type MmoommProductionReserveCommand,
  type MmoommProductionState,
  type MmoommProductionTransitionResult
} from './productionPolicy.types'
import { analyzePlan, type PlanAnalysis } from './productionPolicy.plan'
import { hasCapacityForActiveJobs, inputAvailabilityError, validateState } from './productionPolicy.state'
import { hasProductionStateAggregateBounds } from './productionPolicy.budget'
import type { MmoommPilotSkillEffects } from './pilotSkillsPolicy'
import {
  EMPTY_COMMANDS,
  addExact,
  freezeState,
  hasOnlyKeys,
  isIdentifier,
  isRecord,
  isSafeQuantity,
  isTimestamp,
  isUuidV7,
  updateInventory
} from './productionPolicy.shared'

const failure = (code: MmoommProductionFailureCode): MmoommProductionTransitionResult =>
  Object.freeze({ ok: false, code, hostCommands: EMPTY_COMMANDS })

const isValidCommand = (value: unknown): value is MmoommProductionCommand => {
  if (!isRecord(value)) return false
  const baseKeys = ['type', 'operationId', 'actorUserId', 'facilityId', 'worldId', 'expectedRevision', 'nowMs']
  const isBaseValid =
    isUuidV7(value.operationId) &&
    isIdentifier(value.actorUserId) &&
    isIdentifier(value.facilityId) &&
    isIdentifier(value.worldId) &&
    isSafeQuantity(value.expectedRevision, true)
  if (!isBaseValid) return false
  if (value.type === 'reserve') {
    return hasOnlyKeys(value, [...baseKeys, 'jobId', 'plan']) && isUuidV7(value.jobId)
  }
  return (
    (value.type === 'start' || value.type === 'complete' || value.type === 'cancel' || value.type === 'recover') &&
    hasOnlyKeys(value, [...baseKeys, 'jobId']) &&
    isUuidV7(value.jobId)
  )
}

const commandFingerprint = (
  command: MmoommProductionCommand,
  plan?: MmoommProductionPlan,
  pilotSkillEffects?: Pick<MmoommPilotSkillEffects, 'productionSpeedBonusBps'>,
  assumptionsVersion?: number
): string =>
  JSON.stringify({
    type: command.type,
    operationId: command.operationId,
    actorUserId: command.actorUserId,
    facilityId: command.facilityId,
    worldId: command.worldId,
    expectedRevision: command.expectedRevision,
    nowMs: command.nowMs,
    jobId: command.jobId,
    ...(command.type === 'reserve'
      ? {
          plan,
          ...(assumptionsVersion !== undefined ? { assumptionsVersion } : {}),
          ...(pilotSkillEffects ? { productionSpeedBonusBps: pilotSkillEffects.productionSpeedBonusBps } : {})
        }
      : {})
  })

const successfulResult = (
  state: MmoommProductionState,
  job: MmoommProductionJob,
  changed: boolean,
  replayed: boolean,
  hostCommands: readonly MmoommProductionHostCommand[]
): MmoommProductionTransitionResult => Object.freeze({ ok: true, state, job, changed, replayed, hostCommands })

const commitTransition = (
  current: MmoommProductionState,
  inventory: readonly MmoommProductionQuantity[],
  jobs: readonly MmoommProductionJob[],
  operationId: string,
  requestFingerprint: string,
  jobId: string
): MmoommProductionTransitionResult => {
  if (current.revision === Number.MAX_SAFE_INTEGER) return failure('REVISION_EXHAUSTED')
  const revision = current.revision + 1
  const operation: MmoommProductionOperation = {
    operationId,
    requestFingerprint,
    jobId,
    revision
  }
  const nextState = freezeState({
    ...current,
    revision,
    inventory,
    jobs,
    operations: [...current.operations, operation]
  })
  if (!hasProductionStateAggregateBounds(nextState)) return failure('INVALID_STATE')
  const job = nextState.jobs.find((candidate) => candidate.jobId === jobId)
  if (!job) return failure('INVALID_STATE')
  const hostCommand: MmoommProductionHostCommand = Object.freeze({
    type: 'compare_and_set_production_state',
    expectedRevision: current.revision,
    nextState
  })
  return successfulResult(nextState, job, true, false, Object.freeze([hostCommand]))
}

const replaceJob = (
  current: MmoommProductionState,
  updatedJob: MmoommProductionJob,
  inventory: readonly MmoommProductionQuantity[],
  command: MmoommProductionCommand,
  fingerprint: string
): MmoommProductionTransitionResult => {
  if (inventory.length > MAX_PRODUCTION_INVENTORY_ENTRIES) return failure('INVENTORY_LIMIT_REACHED')
  const jobs = current.jobs.map((job) => (job.jobId === updatedJob.jobId ? updatedJob : job))
  const candidate = { ...current, inventory, jobs }
  if (!hasCapacityForActiveJobs(candidate)) return failure('QUANTITY_OVERFLOW')
  return commitTransition(current, inventory, jobs, command.operationId, fingerprint, updatedJob.jobId)
}

const reserveJob = (
  current: MmoommProductionState,
  command: MmoommProductionReserveCommand,
  plan: PlanAnalysis & { ok: true },
  fingerprint: string,
  productionSpeedBonusBps: number
): MmoommProductionTransitionResult => {
  if (current.jobs.some((job) => job.jobId === command.jobId)) return failure('JOB_ID_CONFLICT')
  if (current.jobs.length >= MAX_PRODUCTION_JOBS) return failure('JOB_LIMIT_REACHED')
  const stockError = inputAvailabilityError(current.inventory, plan.requiredInputs)
  if (stockError) return failure(stockError)
  const inventory = updateInventory(current.inventory, plan.requiredInputs, -1)
  if (!inventory) return failure('INSUFFICIENT_INPUT')
  const reservationExpiresAtMs = addExact(command.nowMs, MAX_PRODUCTION_RESERVATION_WINDOW_MS)
  if (reservationExpiresAtMs === null) return failure('JOB_TIME_OVERFLOW')
  const job: MmoommProductionJob = {
    jobId: command.jobId,
    ownerUserId: current.ownerUserId,
    facilityId: current.facilityId,
    worldId: current.worldId,
    status: 'reserved',
    assumptionsVersion: MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION,
    plan: plan.plan,
    recipes: current.recipes.filter((recipe) => plan.plan.steps.some((step) => step.recipeId === recipe.recipeId)),
    requiredInputs: plan.requiredInputs,
    outputs: plan.outputs,
    durationMs: plan.durationMs,
    productionSpeedBonusBps,
    reservedAtMs: command.nowMs,
    reservationExpiresAtMs
  }
  const jobs = [...current.jobs, job]
  if (!hasCapacityForActiveJobs({ ...current, inventory, jobs })) return failure('QUANTITY_OVERFLOW')
  return commitTransition(current, inventory, jobs, command.operationId, fingerprint, command.jobId)
}

const applyJobCommand = (
  current: MmoommProductionState,
  command: MmoommProductionJobCommand,
  fingerprint: string
): MmoommProductionTransitionResult => {
  const job = current.jobs.find((candidate) => candidate.jobId === command.jobId)
  if (!job) return failure('JOB_NOT_FOUND')
  const nowMs = command.nowMs

  if (command.type === 'start') {
    if (job.status === 'reserved') {
      if (nowMs < job.reservedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
      if (nowMs >= job.reservationExpiresAtMs) return failure('JOB_RESERVATION_EXPIRED')
      const deadlineAtMs = addExact(nowMs, MAX_PRODUCTION_JOB_DURATION_MS)
      if (deadlineAtMs === null) return failure('JOB_TIME_OVERFLOW')
      return replaceJob(current, { ...job, status: 'running', startedAtMs: nowMs, deadlineAtMs }, current.inventory, command, fingerprint)
    }
    if (job.status === 'recovering') {
      if (job.recoveredAtMs === undefined || job.deadlineAtMs === undefined) return failure('INVALID_STATE')
      if (nowMs < job.recoveredAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
      if (nowMs > job.deadlineAtMs) return failure('JOB_DEADLINE_EXCEEDED')
      return replaceJob(current, { ...job, status: 'running' }, current.inventory, command, fingerprint)
    }
    return failure('INVALID_TRANSITION')
  }

  if (command.type === 'complete') {
    if (job.status !== 'running' || job.startedAtMs === undefined || job.deadlineAtMs === undefined) {
      return failure('INVALID_TRANSITION')
    }
    if (nowMs < job.startedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
    if (job.recoveredAtMs !== undefined && nowMs < job.recoveredAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
    if (nowMs > job.deadlineAtMs) return failure('JOB_DEADLINE_EXCEEDED')
    const earliestCompletionAtMs = addExact(job.startedAtMs, job.durationMs)
    if (earliestCompletionAtMs === null) return failure('JOB_TIME_OVERFLOW')
    if (nowMs < earliestCompletionAtMs) return failure('JOB_NOT_READY')
    const inventory = updateInventory(current.inventory, job.outputs, 1)
    if (!inventory) return failure('QUANTITY_OVERFLOW')
    return replaceJob(current, { ...job, status: 'completed', completedAtMs: nowMs }, inventory, command, fingerprint)
  }

  if (command.type === 'cancel') {
    if (job.status !== 'reserved' && job.status !== 'recovering') return failure('INVALID_TRANSITION')
    if (nowMs < job.reservedAtMs || (job.recoveredAtMs !== undefined && nowMs < job.recoveredAtMs)) {
      return failure('TIMESTAMP_OUT_OF_ORDER')
    }
    const inventory = updateInventory(current.inventory, job.requiredInputs, 1)
    if (!inventory) return failure('QUANTITY_OVERFLOW')
    return replaceJob(current, { ...job, status: 'cancelled', cancelledAtMs: nowMs }, inventory, command, fingerprint)
  }

  if (job.status === 'reserved') {
    if (nowMs < job.reservedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
    if (nowMs < job.reservationExpiresAtMs) return failure('JOB_RESERVATION_ACTIVE')
    const inventory = updateInventory(current.inventory, job.requiredInputs, 1)
    if (!inventory) return failure('QUANTITY_OVERFLOW')
    return replaceJob(current, { ...job, status: 'cancelled', cancelledAtMs: nowMs }, inventory, command, fingerprint)
  }
  if (job.status === 'running') {
    if (job.startedAtMs === undefined || job.deadlineAtMs === undefined) return failure('INVALID_STATE')
    if (nowMs < job.startedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
    if (nowMs > job.deadlineAtMs) {
      const inventory = updateInventory(current.inventory, job.requiredInputs, 1)
      if (!inventory) return failure('QUANTITY_OVERFLOW')
      return replaceJob(current, { ...job, status: 'cancelled', cancelledAtMs: nowMs }, inventory, command, fingerprint)
    }
    return replaceJob(current, { ...job, status: 'recovering', recoveredAtMs: nowMs }, current.inventory, command, fingerprint)
  }
  return failure('INVALID_TRANSITION')
}

/** Validates a bounded production DAG and calculates its exact external inputs and remaining outputs. */

export const transitionMmoommProductionJob = (
  input: MmoommProductionState,
  command: MmoommProductionCommand,
  pilotSkillEffects?: Pick<MmoommPilotSkillEffects, 'productionSpeedBonusBps'>
): MmoommProductionTransitionResult => {
  const stateError = validateState(input)
  if (stateError) return failure(stateError)
  if (!isRecord(command)) return failure('INVALID_COMMAND')
  if (!isTimestamp(command.nowMs)) return failure('INVALID_TIMESTAMP')
  if (!isValidCommand(command)) return failure('INVALID_COMMAND')

  const current = freezeState(input)
  if (command.actorUserId !== current.ownerUserId) return failure('OWNER_MISMATCH')
  if (command.facilityId !== current.facilityId) return failure('FACILITY_SCOPE_MISMATCH')
  if (command.worldId !== current.worldId) return failure('WORLD_SCOPE_MISMATCH')

  const existingOperation = current.operations.find((operation) => operation.operationId === command.operationId)
  if (existingOperation) {
    const existingJob = current.jobs.find((job) => job.jobId === existingOperation.jobId)
    if (!existingJob) return failure('INVALID_STATE')
    let replayPlan: PlanAnalysis | undefined
    if (command.type === 'reserve') {
      replayPlan = analyzePlan(
        { ...current, recipes: existingJob.recipes },
        command.plan,
        undefined,
        pilotSkillEffects?.productionSpeedBonusBps ?? 0
      )
      if (!replayPlan.ok) return failure('OPERATION_ID_CONFLICT')
    }
    const replayFingerprint = commandFingerprint(
      command,
      replayPlan?.ok ? replayPlan.plan : undefined,
      pilotSkillEffects,
      existingJob.assumptionsVersion
    )
    if (
      replayFingerprint.length > MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH ||
      existingOperation.requestFingerprint !== replayFingerprint
    ) {
      return failure('OPERATION_ID_CONFLICT')
    }
    return successfulResult(current, existingJob, false, true, EMPTY_COMMANDS)
  }
  let plan: PlanAnalysis | undefined
  if (command.type === 'reserve') {
    plan = analyzePlan(current, command.plan, undefined, pilotSkillEffects?.productionSpeedBonusBps ?? 0)
    if (!plan.ok) return failure(plan.code)
  }
  const fingerprint = commandFingerprint(
    command,
    plan?.ok ? plan.plan : undefined,
    pilotSkillEffects,
    command.type === 'reserve' ? MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION : undefined
  )
  if (fingerprint.length > MAX_PRODUCTION_OPERATION_FINGERPRINT_LENGTH) return failure('INVALID_COMMAND')
  if (command.expectedRevision !== current.revision) return failure('STALE_REVISION')
  if (current.operations.length >= MAX_PRODUCTION_OPERATIONS) return failure('OPERATION_LOG_FULL')

  if (command.type === 'reserve') {
    if (!plan?.ok) return failure('INVALID_PLAN')
    return reserveJob(current, command, plan, fingerprint, pilotSkillEffects?.productionSpeedBonusBps ?? 0)
  }
  return applyJobCommand(current, command, fingerprint)
}
