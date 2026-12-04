import { describe, expect, it } from 'vitest'
import {
  asteroidEffectiveRadius,
  evaluateMmoommMiningFire,
  isAsteroidWithinMiningRange,
  isMiningCooldownActive,
  validateMiningPolicyConfig,
  type MiningFirePolicyInput,
  type MiningPolicyAsteroid,
  type MiningPolicyConfig
} from '../index'

const config: MiningPolicyConfig = {
  miningRadiusMeters: 10,
  miningCooldownMs: 1000,
  chunksPerHitMin: 1,
  chunksPerHitMax: 3,
  chunkMassMinKg: 0.8,
  chunkMassMaxKg: 3.2,
  chunkMassSkew: 1.6,
  chunkVisualLifetimeMs: 5000,
  statePollMs: 2000
}

const asteroid: MiningPolicyAsteroid = {
  code: 'AST-01',
  name: 'Asteroid 1',
  resourceCode: 'ORE',
  position: { x: 0, y: 0, z: 0 },
  scale: 2,
  totalQuantityKg: 100,
  remainingQuantityKg: 100,
  status: 'Active',
  visualVariant: 1
}

const fireInput = (overrides: Partial<MiningFirePolicyInput> = {}): MiningFirePolicyInput => ({
  asteroid,
  shipPosition: { x: 0, y: 0, z: 0 },
  config,
  lastMinedAtMs: null,
  nowMs: 10_000,
  cargoUsedKg: 0,
  cargoCapacityKg: 100,
  random: () => 0.5,
  ...overrides
})

describe('MMOOMM mining policy', () => {
  it('validates bounded mining configuration', () => {
    expect(validateMiningPolicyConfig(config)).toEqual({ ok: true, value: undefined })
    expect(validateMiningPolicyConfig({ ...config, chunksPerHitMax: 4 })).toEqual({
      ok: false,
      code: 'MINING_POSTING_FAILED'
    })
    expect(validateMiningPolicyConfig({ ...config, chunkMassSkew: 0 })).toEqual({
      ok: false,
      code: 'MINING_POSTING_FAILED'
    })
  })

  it('uses the shared effective-radius formula and inclusive range boundary', () => {
    expect(asteroidEffectiveRadius(2, 100, 100)).toBe(1)
    expect(asteroidEffectiveRadius(2, 0, 100)).toBeCloseTo(0.55)
    expect(isAsteroidWithinMiningRange({ x: 11, y: 0, z: 0 }, asteroid, 10)).toBe(true)
    expect(isAsteroidWithinMiningRange({ x: 11.01, y: 0, z: 0 }, asteroid, 10)).toBe(false)
  })

  it('matches the strict cooldown boundary', () => {
    expect(isMiningCooldownActive(null, 1000, 500)).toBe(false)
    expect(isMiningCooldownActive(501, 1000, 500)).toBe(true)
    expect(isMiningCooldownActive(500, 1000, 500)).toBe(false)
  })

  it('returns a Mine intent from the existing chunk generator', () => {
    const result = evaluateMmoommMiningFire(fireInput())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value).toMatchObject({
      operationTypeCode: 'Mine',
      operationKind: 'Mine',
      nomenclatureCode: 'ORE',
      asteroidCode: 'AST-01',
      unitPrice: 0,
      totalPrice: 0,
      asteroidStatus: 'Active'
    })
    expect(result.value.quantity).toBe(result.value.chunks.reduce((total, chunk) => total + chunk.massKg, 0))
    expect(result.value.remainingQuantityKg + result.value.quantity).toBeCloseTo(100)
  })

  it('uses asteroid-authored chunk bounds and marks the last shot depleted', () => {
    const result = evaluateMmoommMiningFire(
      fireInput({
        asteroid: { ...asteroid, remainingQuantityKg: 0.4, chunkMinKg: 2, chunkMaxKg: 2.5 },
        random: () => 0.5
      })
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.quantity).toBe(0.4)
    expect(result.value.remainingQuantityKg).toBe(0)
    expect(result.value.asteroidStatus).toBe('Depleted')
  })

  it.each([
    [{ asteroid: null }, 'MINING_TARGET_NOT_FOUND'],
    [{ asteroid: { ...asteroid, status: 'Depleted' as const } }, 'MINING_DEPLETED'],
    [{ shipPosition: null }, 'MINING_NO_FLIGHT_SESSION'],
    [{ shipPosition: { x: 20, y: 0, z: 0 } }, 'MINING_OUT_OF_RANGE'],
    [{ lastMinedAtMs: 9500 }, 'MINING_COOLDOWN'],
    [{ cargoUsedKg: 100 }, 'ECONOMY_CAPACITY_EXCEEDED']
  ] as const)('rejects invalid fire state with %s', (overrides, code) => {
    expect(evaluateMmoommMiningFire(fireInput(overrides))).toEqual({ ok: false, code })
  })

  it('rejects invalid asteroid chunk overrides as configuration failure', () => {
    expect(evaluateMmoommMiningFire(fireInput({ asteroid: { ...asteroid, chunkMinKg: 3, chunkMaxKg: 2 } }))).toEqual({
      ok: false,
      code: 'MINING_POSTING_FAILED'
    })
  })
})
