import { ExtensionModule, AtServer } from '@teknokomo/platformo-react-contracts/extension-sdk'

export default class MmoommAuthoritativeFlightRuntime extends ExtensionModule {
  @AtServer()
  async createRealtimeRoomOptions(params) {
    const scene = params && typeof params === 'object' && params.scene ? params.scene : null
    const ship = Array.isArray(scene?.objects) ? scene.objects.find((item) => item?.id === scene.controlledObjectId) : null
    const station = Array.isArray(scene?.objects) ? scene.objects.find((item) => item?.id === scene.targetObjectId) : null
    const initialPosition = ship?.position ?? { x: 0, y: 0, z: 0 }
    const targetPosition = station?.position ?? { x: 72, y: 0, z: -48 }
    const shipScale = ship?.scale ?? { x: 12, y: 4, z: 4 }
    const stationScale = station?.scale ?? { x: 48, y: 16, z: 16 }
    // Asteroid belt colliders (UX report 2026-11-22): the room feeds them
    // into the movement engine's occupiedEntities so ships stop at the rock
    // surface instead of flying through it. The radius shares the mining
    // effective-scale formula baked as a literal (effectiveScale = 0.55 +
    // 0.45 * remaining / total, then scale * effectiveScale * 0.5) — keep
    // it in lockstep with the platform's asteroidEffectiveRadius.
    let occupiedSpheres = []
    try {
      const asteroids = await this.ctx.records.list('Asteroid')
      if (Array.isArray(asteroids)) {
        occupiedSpheres = asteroids
          .map((asteroid) => {
            const toNumber = (value, fallback = 0) => {
              const numeric = typeof value === 'number' ? value : Number(value)
              return Number.isFinite(numeric) ? numeric : fallback
            }
            const position = {
              x: toNumber(asteroid && asteroid.PositionX),
              y: toNumber(asteroid && asteroid.PositionY),
              z: toNumber(asteroid && asteroid.PositionZ)
            }
            const scale = Math.max(0, toNumber(asteroid && asteroid.Scale))
            const total = Math.max(0, toNumber(asteroid && asteroid.TotalQuantityKg))
            const remaining = Math.min(Math.max(0, toNumber(asteroid && asteroid.RemainingQuantityKg)), total)
            const effectiveScale = total > 0 ? 0.55 + 0.45 * (remaining / total) : 1
            const radius = scale * effectiveScale * 0.5
            if (!(radius > 0)) return null
            return { code: String((asteroid && asteroid.Code) || ''), position, radius }
          })
          .filter((sphere) => sphere !== null)
          .slice(0, 64)
      }
    } catch (error) {
      // Missing records capability or belt data must keep the room
      // flyable — no colliders instead of a failed room creation.
      occupiedSpheres = []
    }
    return {
      product: { productId: 'universo-mmoomm', productVersion: '0.1.0' },
      initialPosition,
      targetObjects: { [scene?.targetObjectId ?? 'station']: targetPosition },
      controlledHalfExtents: { x: Math.abs(shipScale.x) / 2, y: Math.abs(shipScale.y) / 2, z: Math.abs(shipScale.z) / 2 },
      guardBoxes: [
        {
          center: targetPosition,
          halfExtents: { x: Math.abs(stationScale.x) / 2, y: Math.abs(stationScale.y) / 2, z: Math.abs(stationScale.z) / 2 }
        }
      ],
      occupiedSpheres,
      cruiseSpeed: scene?.cruiseSpeed ?? 36,
      acceleration: 48,
      deceleration: 48,
      arrivalRadius: 0.5,
      spawnSafetyMargin: 8,
      spawnMaxAttempts: 64,
      spawnRingSpacing: 24
    }
  }
}
