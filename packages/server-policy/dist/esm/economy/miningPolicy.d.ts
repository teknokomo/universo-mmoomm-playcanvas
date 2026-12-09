import type { EconomyAsteroidState, EconomyErrorCode, EconomyMiningChunk } from '@teknokomo/mmoomm-contracts';
import { type MiningChunkBounds } from '../mining/miningChunks.d.ts';
import type { MmoommPilotSkillEffects } from '../pilotSkillsPolicy.d.ts';
import { type MmoommPosition } from './geometry.d.ts';
import { type EconomyPolicyResult } from './types.d.ts';
export type MiningPolicyConfig = MiningChunkBounds & Readonly<{
    miningRadiusMeters: number;
    miningCooldownMs: number;
    chunkVisualLifetimeMs: number;
    statePollMs: number;
}>;
export type MiningPolicyAsteroid = EconomyAsteroidState & Readonly<{
    chunkMinKg?: number | null;
    chunkMaxKg?: number | null;
}>;
export type MiningPolicyPosition = MmoommPosition;
export type MiningPolicyFailureCode = Extract<EconomyErrorCode, 'MINING_POSTING_FAILED' | 'MINING_TARGET_NOT_FOUND' | 'MINING_DEPLETED' | 'MINING_NO_FLIGHT_SESSION' | 'MINING_OUT_OF_RANGE' | 'MINING_COOLDOWN' | 'ECONOMY_CAPACITY_EXCEEDED'>;
export type MiningFireIntent = Readonly<{
    operationTypeCode: 'Mine';
    operationKind: 'Mine';
    nomenclatureCode: 'ORE';
    asteroidCode: string;
    quantity: number;
    unitPrice: 0;
    totalPrice: 0;
    chunks: EconomyMiningChunk[];
    remainingQuantityKg: number;
    asteroidStatus: 'Active' | 'Depleted';
    capacityKg: number;
}>;
export type MiningFirePolicyInput = Readonly<{
    asteroid: MiningPolicyAsteroid | null;
    shipPosition: MiningPolicyPosition | null;
    config: MiningPolicyConfig;
    lastMinedAtMs: number | null;
    nowMs: number;
    cargoUsedKg: number;
    cargoCapacityKg: number;
    random: () => number;
    pilotSkillEffects?: Pick<MmoommPilotSkillEffects, 'miningYieldBonusBps'>;
}>;
export declare const roundMmoommMiningMass: (value: number) => number;
/** Checks authored mining constants before they reach the chunk generator. */
export declare const validateMiningPolicyConfig: (config: MiningPolicyConfig) => EconomyPolicyResult<void, "MINING_POSTING_FAILED">;
/** Shared server/client asteroid radius formula from the MMOOMM mining rule. */
export declare const asteroidEffectiveRadius: (scale: number, remainingKg: number, totalKg: number) => number;
export declare const isAsteroidWithinMiningRange: (shipPosition: MiningPolicyPosition, asteroid: Pick<MiningPolicyAsteroid, "position" | "scale" | "remainingQuantityKg" | "totalQuantityKg">, miningRadiusMeters: number) => boolean;
/** Mirrors the host query's strict `OccurredAt > now - cooldown` predicate. */
export declare const isMiningCooldownActive: (lastMinedAtMs: number | null, nowMs: number, cooldownMs: number) => boolean;
/**
 * Evaluates one authoritative shot from host-resolved snapshots. No database,
 * identity, lock, idempotency, posting, or transport behavior is performed.
 */
export declare const evaluateMmoommMiningFire: (input: MiningFirePolicyInput) => EconomyPolicyResult<MiningFireIntent, MiningPolicyFailureCode>;
//# sourceMappingURL=miningPolicy.d.ts.map