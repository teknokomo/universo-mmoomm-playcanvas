"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateMmoommMiningFire = exports.isMiningCooldownActive = exports.isAsteroidWithinMiningRange = exports.asteroidEffectiveRadius = exports.validateMiningPolicyConfig = exports.roundMmoommMiningMass = void 0;
const miningChunks_1 = require("../mining/miningChunks");
const geometry_1 = require("./geometry");
const types_1 = require("./types");
const roundMmoommMiningMass = (value) => Math.round(value * 10) / 10;
exports.roundMmoommMiningMass = roundMmoommMiningMass;
/** Checks authored mining constants before they reach the chunk generator. */
const validateMiningPolicyConfig = (config) => {
    if (!Number.isFinite(config.miningRadiusMeters) || config.miningRadiusMeters <= 0) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.miningCooldownMs) || config.miningCooldownMs <= 0) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.chunkVisualLifetimeMs) || config.chunkVisualLifetimeMs <= 0) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.statePollMs) || config.statePollMs <= 0) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.chunksPerHitMin) || config.chunksPerHitMin < 1) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.chunksPerHitMax) || config.chunksPerHitMax < config.chunksPerHitMin || config.chunksPerHitMax > 3) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.chunkMassMinKg) || config.chunkMassMinKg <= 0) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.chunkMassMaxKg) || config.chunkMassMaxKg < config.chunkMassMinKg) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    if (!Number.isFinite(config.chunkMassSkew) || config.chunkMassSkew <= 0) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    return (0, types_1.policySuccess)(undefined);
};
exports.validateMiningPolicyConfig = validateMiningPolicyConfig;
/** Shared server/client asteroid radius formula from the MMOOMM mining rule. */
const asteroidEffectiveRadius = (scale, remainingKg, totalKg) => {
    if (!(totalKg > 0))
        return scale * 0.5;
    const effectiveScale = 0.55 + 0.45 * (Math.min(Math.max(remainingKg, 0), totalKg) / totalKg);
    return scale * effectiveScale * 0.5;
};
exports.asteroidEffectiveRadius = asteroidEffectiveRadius;
const isAsteroidWithinMiningRange = (shipPosition, asteroid, miningRadiusMeters) => (0, geometry_1.distance3D)(shipPosition, asteroid.position) <=
    miningRadiusMeters + (0, exports.asteroidEffectiveRadius)(asteroid.scale, asteroid.remainingQuantityKg, asteroid.totalQuantityKg);
exports.isAsteroidWithinMiningRange = isAsteroidWithinMiningRange;
/** Mirrors the host query's strict `OccurredAt > now - cooldown` predicate. */
const isMiningCooldownActive = (lastMinedAtMs, nowMs, cooldownMs) => {
    if (lastMinedAtMs === null)
        return false;
    if (!Number.isFinite(lastMinedAtMs) || !Number.isFinite(nowMs) || !Number.isFinite(cooldownMs) || cooldownMs < 0) {
        return true;
    }
    return lastMinedAtMs > nowMs - cooldownMs;
};
exports.isMiningCooldownActive = isMiningCooldownActive;
const resolveChunkBounds = (asteroid, config, miningYieldBonusBps) => {
    const multiplier = (10_000 + miningYieldBonusBps) / 10_000;
    const scaleMass = (value) => (miningYieldBonusBps === 0 ? value : (0, exports.roundMmoommMiningMass)(value * multiplier));
    const bounds = {
        chunksPerHitMin: config.chunksPerHitMin,
        chunksPerHitMax: config.chunksPerHitMax,
        chunkMassMinKg: scaleMass(asteroid.chunkMinKg ?? config.chunkMassMinKg),
        chunkMassMaxKg: scaleMass(asteroid.chunkMaxKg ?? config.chunkMassMaxKg),
        chunkMassSkew: config.chunkMassSkew
    };
    if (!Number.isFinite(bounds.chunkMassMinKg) ||
        bounds.chunkMassMinKg <= 0 ||
        !Number.isFinite(bounds.chunkMassMaxKg) ||
        bounds.chunkMassMaxKg < bounds.chunkMassMinKg) {
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    }
    return (0, types_1.policySuccess)(bounds);
};
/**
 * Evaluates one authoritative shot from host-resolved snapshots. No database,
 * identity, lock, idempotency, posting, or transport behavior is performed.
 */
const evaluateMmoommMiningFire = (input) => {
    const configResult = (0, exports.validateMiningPolicyConfig)(input.config);
    if (!configResult.ok)
        return configResult;
    if (!input.asteroid)
        return (0, types_1.policyFailure)('MINING_TARGET_NOT_FOUND');
    const asteroid = input.asteroid;
    if (asteroid.status !== 'Active' || asteroid.remainingQuantityKg <= 0)
        return (0, types_1.policyFailure)('MINING_DEPLETED');
    if (!input.shipPosition)
        return (0, types_1.policyFailure)('MINING_NO_FLIGHT_SESSION');
    if (!(0, exports.isAsteroidWithinMiningRange)(input.shipPosition, asteroid, input.config.miningRadiusMeters)) {
        return (0, types_1.policyFailure)('MINING_OUT_OF_RANGE');
    }
    if ((0, exports.isMiningCooldownActive)(input.lastMinedAtMs, input.nowMs, input.config.miningCooldownMs)) {
        return (0, types_1.policyFailure)('MINING_COOLDOWN');
    }
    const miningYieldBonusBps = input.pilotSkillEffects?.miningYieldBonusBps ?? 0;
    if (!Number.isSafeInteger(miningYieldBonusBps) || miningYieldBonusBps < 0 || miningYieldBonusBps > 10_000)
        return (0, types_1.policyFailure)('MINING_POSTING_FAILED');
    const boundsResult = resolveChunkBounds(asteroid, input.config, miningYieldBonusBps);
    if (!boundsResult.ok)
        return boundsResult;
    const capacityLeftKg = Math.floor((input.cargoCapacityKg - input.cargoUsedKg) * 10) / 10;
    const chunkResult = (0, miningChunks_1.computeMiningChunks)(input.random, boundsResult.value, asteroid.remainingQuantityKg, capacityLeftKg);
    if (!chunkResult.ok) {
        return (0, types_1.policyFailure)(chunkResult.reason === 'capacity' ? 'ECONOMY_CAPACITY_EXCEEDED' : 'MINING_DEPLETED');
    }
    const remainingQuantityKg = (0, exports.roundMmoommMiningMass)(Math.max(0, asteroid.remainingQuantityKg - chunkResult.totalKg));
    return (0, types_1.policySuccess)({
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
    });
};
exports.evaluateMmoommMiningFire = evaluateMmoommMiningFire;
//# sourceMappingURL=miningPolicy.js.map