/**
 * Pure mining chunk computation (mining TZ DOC-2026-006 §9.3) — no DB imports,
 * injectable RNG so tests assert ranges/sums/unevenness instead of fixed
 * masses. Guarantees:
 *
 * - 1..ChunksPerHitMax chunks, each mass in [ChunkMassMinKg, ChunkMassMaxKg]
 *   (per-asteroid bounds override the constants when authored), skewed toward
 *   smaller masses via the `base ^ (1/ChunkMassSkew)` exponent;
 * - every mass rounded to 0.1 kg; the returned `totalKg` equals the sum of the
 *   KEPT chunks and becomes `Operation.Quantity` and the remainder delta;
 * - when the raw total exceeds the asteroid remainder, masses are scaled down
 *   proportionally and the last chunk is clamped so `sum == remaining` exactly
 *   (TZ: the final chunk equals the remainder when it is below the min mass);
 * - capacity rejection happens BEFORE any Operation is created (FR-016/FR-017);
 * - `total < 0.1` (including an all-zero rounding outcome) depletes the shot
 *   rather than minting an empty operation.
 */
export interface MiningChunkBounds {
    chunksPerHitMin: number;
    chunksPerHitMax: number;
    chunkMassMinKg: number;
    chunkMassMaxKg: number;
    chunkMassSkew: number;
}
export interface MiningChunk {
    id: string;
    massKg: number;
    scale: number;
}
export type MiningChunkResult = {
    ok: true;
    chunks: MiningChunk[];
    totalKg: number;
} | {
    ok: false;
    reason: 'depleted' | 'capacity';
};
export declare function computeMiningChunks(random: () => number, bounds: MiningChunkBounds, remainingKg: number, capacityLeftKg: number): MiningChunkResult;
//# sourceMappingURL=miningChunks.d.ts.map