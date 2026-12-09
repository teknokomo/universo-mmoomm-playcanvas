export const MMOOMM_ACTIVITY_FILTERS = [
  'all',
  'missions',
  'navigation',
  'exploration',
  'logistics',
  'production',
  'remoteFactories',
  'onboarding',
  'organizations',
  'pilotSkills',
  'structures',
  'shipIntegrity',
  'shipOperations'
] as const

export const MMOOMM_ACTIVITY_EVENT_TYPES = [
  'shipControlAcquired',
  'shipControlReleased',
  'gateTravelStarted',
  'gateTransferRecovered',
  'gateTransferCancelled',
  'productionInitialized',
  'productionResourcesReserved',
  'productionStarted',
  'productionCompleted',
  'productionCancelled',
  'productionRecovered',
  'remoteFactoryConfigured',
  'remoteFactoryOperated',
  'onboardingUpdated',
  'missionAccepted',
  'missionProgressRefreshed',
  'missionRewardClaimed',
  'explorationScanned',
  'gateArrival',
  'logisticsUpdated',
  'pilotTrainingStarted',
  'pilotTrainingCompleted',
  'pilotTrainingCancelled',
  'structurePlaced',
  'shipHazardTriggered',
  'shipRepaired',
  'organizationCreated',
  'organizationMembershipChanged',
  'organizationStorageChanged',
  'shipInventoryTransferred',
  'shipFittingApplied',
  'shipFittingPresetSaved',
  'shipFittingPresetApplied'
] as const

export const MMOOMM_ACTIVITY_NAVIGATION_HINTS = [
  'missions',
  'navigation',
  'exploration',
  'logistics',
  'production',
  'remoteFactories',
  'onboarding',
  'organization',
  'pilotSkills',
  'structures',
  'shipIntegrity',
  'shipOperations'
] as const

export type MmoommActivityFilter = (typeof MMOOMM_ACTIVITY_FILTERS)[number]
export type MmoommActivityEventType = (typeof MMOOMM_ACTIVITY_EVENT_TYPES)[number]
export type MmoommActivityNavigationHint = (typeof MMOOMM_ACTIVITY_NAVIGATION_HINTS)[number]

export interface MmoommBrowserActivityItem {
  type: MmoommActivityEventType
  occurredAtMs: number
  navigationHint: MmoommActivityNavigationHint
}

export interface MmoommBrowserActivityPage {
  items: readonly MmoommBrowserActivityItem[]
  nextCursor: string | null
}

export interface MmoommBrowserActivityClient {
  listPage(input: { filter: MmoommActivityFilter; cursor?: string; signal?: AbortSignal }): Promise<MmoommBrowserActivityPage>
}
