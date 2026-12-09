import type { MmoommVector3 } from '@teknokomo/mmoomm-contracts/colyseus'

export interface MmoommExplorationScanInput {
  worldCode: string
  position: MmoommVector3
  hasPilotAccess: boolean
}

export interface MmoommExplorationDiscovery {
  code: string
  worldCode: string
  name: Readonly<{ en: string; ru: string }>
  rewardExperience: number
}

export type MmoommExplorationScanResult =
  | Readonly<{ status: 'discovery'; discovery: MmoommExplorationDiscovery }>
  | Readonly<{ status: 'no_signal' }>

interface PrivateExplorationSite extends MmoommExplorationDiscovery {
  position: MmoommVector3
  scanRadiusMeters: number
}

const PRIVATE_EXPLORATION_SITES: readonly PrivateExplorationSite[] = Object.freeze([
  Object.freeze({
    code: 'sol-uncharted-relay',
    worldCode: 'SOL',
    // Hidden scan target is colocated with the existing SOL asteroid belt's first authored marker.
    position: Object.freeze({ x: -249, y: 7, z: 274 }),
    scanRadiusMeters: 18,
    name: Object.freeze({ en: 'Uncharted relay', ru: 'Неизвестный ретранслятор' }),
    rewardExperience: 100
  })
])

const isFiniteVector = (position: MmoommVector3): boolean =>
  Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z)

/** Returns site details only after an authorized ship enters the server-owned scan radius. */
export const evaluateMmoommExplorationScan = (input: MmoommExplorationScanInput): MmoommExplorationScanResult => {
  if (!input.hasPilotAccess || !/^[A-Z][A-Z0-9_-]{0,63}$/u.test(input.worldCode) || !isFiniteVector(input.position)) {
    return { status: 'no_signal' }
  }

  const matchingSite = PRIVATE_EXPLORATION_SITES.filter((site) => site.worldCode === input.worldCode)
    .map((site) => {
      const dx = input.position.x - site.position.x
      const dy = input.position.y - site.position.y
      const dz = input.position.z - site.position.z
      return { site, distanceSquared: dx * dx + dy * dy + dz * dz }
    })
    .filter(({ site, distanceSquared }) => distanceSquared <= site.scanRadiusMeters * site.scanRadiusMeters)
    .sort((left, right) => left.distanceSquared - right.distanceSquared || left.site.code.localeCompare(right.site.code))[0]?.site

  if (!matchingSite) return { status: 'no_signal' }

  return {
    status: 'discovery',
    discovery: {
      code: matchingSite.code,
      worldCode: matchingSite.worldCode,
      name: matchingSite.name,
      rewardExperience: matchingSite.rewardExperience
    }
  }
}
