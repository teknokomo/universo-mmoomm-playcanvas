export type MmoommAcceptanceLocale = 'en' | 'ru'

export interface MmoommLocalizedAcceptanceText {
  readonly en: string
  readonly ru: string
}

export type MmoommAcceptanceOperationKind = 'runtime-action' | 'host-command' | 'browser-client-method'

export type MmoommAcceptanceOperation =
  | {
      readonly kind: 'runtime-action'
      readonly name: 'fire-mining' | 'economy-trade-buy' | 'economy-trade-sell'
    }
  | {
      readonly kind: 'host-command'
      readonly name:
        | 'mmoomm.mission.accept'
        | 'mmoomm.mission.refresh'
        | 'mmoomm.mission.claim'
        | 'mmoomm.production.initialize'
        | 'mmoomm.production.reserve'
        | 'mmoomm.production.start'
        | 'mmoomm.production.complete'
        | 'mmoomm.ship.inventory.transfer'
        | 'mmoomm.ship.fitting.preview'
        | 'mmoomm.ship.fitting.apply'
    }
  | {
      readonly kind: 'browser-client-method'
      readonly name:
        | 'scan'
        | 'loadJournal'
        | 'snapshot'
        | 'reserve'
        | 'commit'
        | 'arrive'
        | 'createConversation'
        | 'sendMessage'
        | 'listMessages'
    }

export interface MmoommAcceptanceSurface {
  readonly id: string
  readonly packageSubpath: './runtime' | './browser-ui'
  readonly sourceFiles: readonly string[]
}

export interface MmoommAcceptanceDataReference {
  readonly objectCodename: string
  readonly key: string
}

export interface MmoommAcceptanceExpectedEffect {
  readonly key: string
  readonly description: MmoommLocalizedAcceptanceText
}

export interface MmoommAcceptanceStep {
  readonly id: string
  readonly surfaceId: string
  readonly label: MmoommLocalizedAcceptanceText
  readonly operation: MmoommAcceptanceOperation
  readonly expectedEffect: MmoommAcceptanceExpectedEffect
}

export interface MmoommAcceptanceScenario {
  readonly id: string
  readonly feature: MmoommAcceptanceFeature
  readonly title: MmoommLocalizedAcceptanceText
  readonly summary: MmoommLocalizedAcceptanceText
  readonly preconditions: readonly MmoommLocalizedAcceptanceText[]
  readonly surfaces: readonly MmoommAcceptanceSurface[]
  readonly dataRefs: readonly MmoommAcceptanceDataReference[]
  readonly steps: readonly MmoommAcceptanceStep[]
}

export type MmoommAcceptanceFeature =
  | 'mining'
  | 'economy'
  | 'ship-operations'
  | 'production'
  | 'mission'
  | 'navigation'
  | 'exploration'
  | 'ringo'

export interface MmoommAcceptanceScenarioCatalog {
  readonly catalogId: 'mmoomm.mvp-plus.acceptance'
  readonly catalogVersion: `${number}.${number}.${number}`
  readonly productPackage: '@teknokomo/mmoomm-playcanvas'
  readonly target: {
    readonly metahubCodename: 'UniversoMmoomm'
    readonly applicationKey: 'mmoomm-app'
  }
  readonly scenarios: readonly MmoommAcceptanceScenario[]
}

export declare const MMOOMM_ACCEPTANCE_SCENARIO_CATALOG: MmoommAcceptanceScenarioCatalog

export declare function validateMmoommAcceptanceScenarioCatalog(input: unknown): MmoommAcceptanceScenarioCatalog

export declare function parseMmoommAcceptanceScenarioCatalog(serialized: string): MmoommAcceptanceScenarioCatalog

export declare function getMmoommAcceptanceScenario(scenarioId: string): MmoommAcceptanceScenario | undefined
