import type { EconomyAsteroidState, EconomyErrorCode, EconomyMiningChunk } from '@teknokomo/mmoomm-contracts'
import { computeMiningChunks, type MiningChunkBounds } from '../mining/miningChunks'
import type { MmoommPilotSkillEffects } from '../pilotSkillsPolicy'
import { distance3D, type MmoommPosition } from './geometry'
import { policyFailure, policySuccess, type EconomyPolicyResult } from './types'

export type MiningPolicyConfig = MiningChunkBounds &
  Readonly<{
    miningRadiusMeters: number
    miningCooldownMs: number
    chunkVisualLifetimeMs: number
    statePollMs: number
  }>

export type MiningPolicyAsteroid = EconomyAsteroidState &
  Readonly<{
    chunkMinKg?: number | null
    chunkMaxKg?: number | null
  }>

export type MiningPolicyPosition = MmoommPosition

export type MiningPolicyFailureCode = Extract<
  EconomyErrorCode,
  | 'MINING_POSTING_FAILED'
  | 'MINING_TARGET_NOT_FOUND'
  | 'MINING_DEPLETED'
  | 'MINING_NO_FLIGHT_SESSION'
  | 'MINING_OUT_OF_RANGE'
  | 'MINING_COOLDOWN'
  | 'ECONOMY_CAPACITY_EXCEEDED'
>

export type MiningFireIntent = Readonly<{
  operationTypeCode: 'Mine'
  operationKind: 'Mine'
  nomenclatureCode: 'ORE'
  asteroidCode: string
  quantity: number
  unitPrice: 0
  totalPrice: 0
  chunks: EconomyMiningChunk[]
  remainingQuantityKg: number
  asteroidStatus: 'Active' | 'Depleted'
  capacityKg: number
}>

export type MiningFirePolicyInput = Readonly<{
  asteroid: MiningPolicyAsteroid | null
  shipPosition: MiningPolicyPosition | null
  config: MiningPolicyConfig
  lastMinedAtMs: number | null
  nowMs: number
  cargoUsedKg: number
  cargoCapacityKg: number
  random: () => number
  pilotSkillEffects?: Pick<MmoommPilotSkillEffects, 'miningYieldBonusBps'>
}>

export const roundMmoommMiningMass = (value: number): number => Math.round(value * 10) / 10

/** Checks authored mining constants before they reach the chunk generator. */
export const validateMiningPolicyConfig = (config: MiningPolicyConfig): EconomyPolicyResult<void, 'MINING_POSTING_FAILED'> => {
  if (!Number.isFinite(config.miningRadiusMeters) || config.miningRadiusMeters <= 0) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.miningCooldownMs) || config.miningCooldownMs <= 0) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.chunkVisualLifetimeMs) || config.chunkVisualLifetimeMs <= 0) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.statePollMs) || config.statePollMs <= 0) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.chunksPerHitMin) || config.chunksPerHitMin < 1) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.chunksPerHitMax) || config.chunksPerHitMax < config.chunksPerHitMin || config.chunksPerHitMax > 3) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.chunkMassMinKg) || config.chunkMassMinKg <= 0) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.chunkMassMaxKg) || config.chunkMassMaxKg < config.chunkMassMinKg) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  if (!Number.isFinite(config.chunkMassSkew) || config.chunkMassSkew <= 0) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  return policySuccess(undefined)
}

/** Shared server/client asteroid radius formula from the MMOOMM mining rule. */
export const asteroidEffectiveRadius = (scale: number, remainingKg: number, totalKg: number): number => {
  if (!(totalKg > 0)) return scale * 0.5
  const effectiveScale = 0.55 + 0.45 * (Math.min(Math.max(remainingKg, 0), totalKg) / totalKg)
  return scale * effectiveScale * 0.5
}

export const isAsteroidWithinMiningRange = (
  shipPosition: MiningPolicyPosition,
  asteroid: Pick<MiningPolicyAsteroid, 'position' | 'scale' | 'remainingQuantityKg' | 'totalQuantityKg'>,
  miningRadiusMeters: number
): boolean =>
  distance3D(shipPosition, asteroid.position) <=
  miningRadiusMeters + asteroidEffectiveRadius(asteroid.scale, asteroid.remainingQuantityKg, asteroid.totalQuantityKg)

/** Mirrors the host query's strict `OccurredAt > now - cooldown` predicate. */
export const isMiningCooldownActive = (lastMinedAtMs: number | null, nowMs: number, cooldownMs: number): boolean => {
  if (lastMinedAtMs === null) return false
  if (!Number.isFinite(lastMinedAtMs) || !Number.isFinite(nowMs) || !Number.isFinite(cooldownMs) || cooldownMs < 0) {
    return true
  }
  return lastMinedAtMs > nowMs - cooldownMs
}

const resolveChunkBounds = (
  asteroid: MiningPolicyAsteroid,
  config: MiningPolicyConfig,
  miningYieldBonusBps: number
): EconomyPolicyResult<MiningChunkBounds, 'MINING_POSTING_FAILED'> => {
  const multiplier = (10_000 + miningYieldBonusBps) / 10_000
  const scaleMass = (value: number): number => (miningYieldBonusBps === 0 ? value : roundMmoommMiningMass(value * multiplier))
  const bounds = {
    chunksPerHitMin: config.chunksPerHitMin,
    chunksPerHitMax: config.chunksPerHitMax,
    chunkMassMinKg: scaleMass(asteroid.chunkMinKg ?? config.chunkMassMinKg),
    chunkMassMaxKg: scaleMass(asteroid.chunkMaxKg ?? config.chunkMassMaxKg),
    chunkMassSkew: config.chunkMassSkew
  }
  if (
    !Number.isFinite(bounds.chunkMassMinKg) ||
    bounds.chunkMassMinKg <= 0 ||
    !Number.isFinite(bounds.chunkMassMaxKg) ||
    bounds.chunkMassMaxKg < bounds.chunkMassMinKg
  ) {
    return policyFailure('MINING_POSTING_FAILED')
  }
  return policySuccess(bounds)
}

/**
 * Evaluates one authoritative shot from host-resolved snapshots. No database,
 * identity, lock, idempotency, posting, or transport behavior is performed.
 */
export const evaluateMmoommMiningFire = (input: MiningFirePolicyInput): EconomyPolicyResult<MiningFireIntent, MiningPolicyFailureCode> => {
  const configResult = validateMiningPolicyConfig(input.config)
  if (!configResult.ok) return configResult
  if (!input.asteroid) return policyFailure('MINING_TARGET_NOT_FOUND')

  const asteroid = input.asteroid
  if (asteroid.status !== 'Active' || asteroid.remainingQuantityKg <= 0) return policyFailure('MINING_DEPLETED')
  if (!input.shipPosition) return policyFailure('MINING_NO_FLIGHT_SESSION')
  if (!isAsteroidWithinMiningRange(input.shipPosition, asteroid, input.config.miningRadiusMeters)) {
    return policyFailure('MINING_OUT_OF_RANGE')
  }
  if (isMiningCooldownActive(input.lastMinedAtMs, input.nowMs, input.config.miningCooldownMs)) {
    return policyFailure('MINING_COOLDOWN')
  }

  const miningYieldBonusBps = input.pilotSkillEffects?.miningYieldBonusBps ?? 0
  if (!Number.isSafeInteger(miningYieldBonusBps) || miningYieldBonusBps < 0 || miningYieldBonusBps > 10_000)
    return policyFailure('MINING_POSTING_FAILED')
  const boundsResult = resolveChunkBounds(asteroid, input.config, miningYieldBonusBps)
  if (!boundsResult.ok) return boundsResult
  const capacityLeftKg = Math.floor((input.cargoCapacityKg - input.cargoUsedKg) * 10) / 10
  const chunkResult = computeMiningChunks(input.random, boundsResult.value, asteroid.remainingQuantityKg, capacityLeftKg)
  if (!chunkResult.ok) {
    return policyFailure(chunkResult.reason === 'capacity' ? 'ECONOMY_CAPACITY_EXCEEDED' : 'MINING_DEPLETED')
  }

  const remainingQuantityKg = roundMmoommMiningMass(Math.max(0, asteroid.remainingQuantityKg - chunkResult.totalKg))
  return policySuccess({
    operationTypeCode: 'Mine',
    operationKind: 'Mine',
    nomenclatureCode: 'ORE',
    asteroidCode: asteroid.code,
    quantity: chunkResult.totalKg,
    unitPrice: 0,
    totalPrice: 0,
    chunks: chunkResult.chunks,
    remainingQuantityKg,
    asteroidStatus: remainingQuantityKg > 0 ? 'Active' : 'Depleted',
    capacityKg: input.cargoCapacityKg
  })
}
