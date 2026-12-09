export type MmoommMvpPlusSuiteLocalizedText = Readonly<{
  en: string
  ru: string
}>

export type MmoommMvpPlusSuiteMetahubTemplate = 'basic' | 'empty' | 'playcanvas'
export type MmoommMvpPlusSuiteRenderer = 'playcanvas-full-window' | 'platformo-mui'
export type MmoommMvpPlusSuiteApplicationTemplate = 'playcanvas' | 'dashboard' | 'messenger-app'

export interface MmoommMvpPlusSuiteSourceMetahub {
  readonly key: string
  readonly productId: string
  readonly templateCodename: MmoommMvpPlusSuiteMetahubTemplate
  readonly sourceIdentity: string
  readonly name: MmoommMvpPlusSuiteLocalizedText
  readonly purpose: MmoommMvpPlusSuiteLocalizedText
}

export interface MmoommMvpPlusSuiteRequiredLink {
  readonly kind: 'application-provider'
  readonly targetApplicationKey: string
  readonly sourceKey: string
}

export interface MmoommMvpPlusSuiteApplicationRole {
  readonly key: string
  readonly role: string
  readonly productId: string
  readonly renderer: MmoommMvpPlusSuiteRenderer
  readonly templateKey: MmoommMvpPlusSuiteApplicationTemplate
  readonly sourceKeys: readonly string[]
  readonly sourceIdentity: string
  readonly name: MmoommMvpPlusSuiteLocalizedText
  readonly purpose: MmoommMvpPlusSuiteLocalizedText
  readonly requiredLinks: readonly MmoommMvpPlusSuiteRequiredLink[]
}

export interface MmoommMvpPlusSuiteCatalog {
  readonly catalogId: 'mmoomm.mvp-plus.application-suite'
  readonly catalogVersion: string
  readonly productPackage: '@teknokomo/mmoomm-playcanvas'
  readonly minimumApplicationCount: number
  readonly sources: readonly MmoommMvpPlusSuiteSourceMetahub[]
  readonly applications: readonly MmoommMvpPlusSuiteApplicationRole[]
}

export declare const MMOOMM_MVP_PLUS_SUITE_CATALOG: MmoommMvpPlusSuiteCatalog

export declare function validateMmoommMvpPlusSuiteCatalog(input: unknown): MmoommMvpPlusSuiteCatalog

export declare function parseMmoommMvpPlusSuiteCatalog(serialized: string): MmoommMvpPlusSuiteCatalog

export declare function getMmoommMvpPlusApplicationRole(applicationKey: string): MmoommMvpPlusSuiteApplicationRole | undefined
