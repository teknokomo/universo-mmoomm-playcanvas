import type { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol.js'
import type { BROWSER_ADAPTER_ABI_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import type { SuiteDataTransferAllowlist } from '@teknokomo/platformo-react-contracts/archive'
import type { MmoommBrowserUiDescriptor } from './packages/mmoomm-browser-ui/dist/types/descriptor.js'
import type { MmoommEditorSceneMetadataProjectionInput } from './packages/contracts/dist/esm/playcanvas/mmoommRuntimeMetadata.js'
import type {
  createEmptyMmoommOrderBookState,
  transitionMmoommOrderBook
} from './packages/server-policy/dist/esm/economy/orderBookPolicy.js'
import type {
  PlayCanvasRuntimeRoomCapabilities,
  PlayCanvasRuntimeRoomContext,
  PlayCanvasRuntimeRoomPolicy,
  PlayCanvasRuntimeRoomIdentityResolver
} from './packages/server-policy/dist/esm/roomPolicy.js'
import type { MmoommShipOperationsPolicy } from './packages/server-policy/dist/esm/shipOperationsPolicy.js'

export interface ProductRuntimeAdapterContext extends PlayCanvasRuntimeRoomContext {}

export interface ProductBrowserUiDescriptor extends MmoommBrowserUiDescriptor {
  readonly artifactHash: string
}

export interface ProductBrowserUiArtifact {
  readonly artifactPath: 'packages/mmoomm-browser-ui/dist/browser-ui.mjs'
  readonly descriptor: ProductBrowserUiDescriptor
}

export type ProductSuiteDataTransferResult<T> = Readonly<{ ok: true; value: T; changed?: boolean }> | Readonly<{ ok: false; code: string }>

export interface ProductSuiteDataTransferCodec {
  readonly storageBinding: Readonly<{
    objectCodename: string
    ownerFieldCodename: string
    revisionFieldCodename: string
    stateFieldCodename: string
  }>
  projectSourceRecord(
    input: Readonly<{
      sourceRow: Readonly<{ id: string; fields: Readonly<Record<string, unknown>> }>
      authenticatedSourceOwnerId: string
    }>
  ): ProductSuiteDataTransferResult<Readonly<Record<string, unknown>>>
  mergeTargetRecord(
    input: Readonly<{
      record: Readonly<Record<string, unknown>>
      authenticatedTargetOwnerId: string
      targetState: unknown | null
    }>
  ): ProductSuiteDataTransferResult<unknown>
}

export interface MmoommCommandPolicy extends MmoommShipOperationsPolicy {
  readonly createMmoommGateTransferState: typeof import('./packages/server-policy/dist/esm/gateTransferPolicy.js').createMmoommGateTransferState
  readonly transitionMmoommGateTransfer: typeof import('./packages/server-policy/dist/esm/gateTransferPolicy.js').transitionMmoommGateTransfer
  readonly createMmoommControllerLeaseState: typeof import('./packages/server-policy/dist/esm/controllerLeasePolicy.js').createMmoommControllerLeaseState
  readonly transitionMmoommControllerLease: typeof import('./packages/server-policy/dist/esm/controllerLeasePolicy.js').transitionMmoommControllerLease
  readonly authorizeMmoommControllerWrite: typeof import('./packages/server-policy/dist/esm/controllerLeasePolicy.js').authorizeMmoommControllerWrite
  readonly createMmoommProductionState: typeof import('./packages/server-policy/dist/esm/productionPolicy.js').createMmoommProductionState
  readonly transitionMmoommProductionJob: typeof import('./packages/server-policy/dist/esm/productionPolicy.js').transitionMmoommProductionJob
  readonly createMmoommOnboardingState: typeof import('./packages/server-policy/dist/esm/onboardingPolicy.js').createMmoommOnboardingState
  readonly transitionMmoommOnboarding: typeof import('./packages/server-policy/dist/esm/onboardingPolicy.js').transitionMmoommOnboarding
  readonly parseMmoommOnboardingState: typeof import('./packages/server-policy/dist/esm/onboardingPolicy.js').mmoommOnboardingStateSchema.safeParse
  readonly createMmoommLogisticsState: typeof import('./packages/server-policy/dist/esm/logisticsPolicy.js').createMmoommLogisticsState
  readonly transitionMmoommLogisticsShipment: typeof import('./packages/server-policy/dist/esm/logisticsPolicy.js').transitionMmoommLogisticsShipment
  readonly parseMmoommLogisticsState: typeof import('./packages/server-policy/dist/esm/logisticsPolicy.js').mmoommLogisticsStateSchema.safeParse
  readonly createEmptyMmoommOrderBookState: typeof createEmptyMmoommOrderBookState
  readonly transitionMmoommOrderBook: typeof transitionMmoommOrderBook
  readonly scanMmoommExploration: typeof import('./packages/server-policy/dist/esm/explorationController.js').scanMmoommExploration
}

/** Creates the exact-version Schema and authoritative MMOOMM room-policy adapter. */
export function createProductRuntimeAdapter(): {
  manifest: typeof MMOOMM_RUNTIME_ADAPTER_MANIFEST & {
    suiteArchiveSources: readonly Readonly<{ namespace: string }>[]
    artifactHash: string
    browserAdapter: {
      artifactPath: 'packages/runtime/dist/browser/adapter.js'
      adapterAbiVersion: typeof BROWSER_ADAPTER_ABI_VERSION
    }
    browserUi: ProductBrowserUiArtifact
    suiteDataTransferAllowlist: SuiteDataTransferAllowlist
  }
  suiteDataTransferCodecs: Readonly<Record<string, ProductSuiteDataTransferCodec>>
  policyVersion: 1
  normalizePlayCanvasRuntimeManifestMetadata(metadata: unknown): Record<string, unknown> | undefined
  projectEditorSceneMetadata(input: MmoommEditorSceneMetadataProjectionInput): Record<string, unknown> | undefined
  resolveRuntimeSceneConfig(metadata: unknown): Record<string, unknown> | undefined
  prepareSuiteArchiveMetahubSnapshot(snapshot: Readonly<Record<string, unknown>>):
    | {
        snapshot: Readonly<Record<string, unknown>>
        trustedRootSections: readonly string[]
        trustedContentPaths: readonly (readonly (string | number)[])[]
      }
    | undefined
  resolveRoomIdentityConfiguration: PlayCanvasRuntimeRoomIdentityResolver['resolveRoomIdentityConfiguration']
  createSchemaClasses: typeof import('./packages/contracts/dist/esm/colyseus/schema.js').createMmoommSchemaClasses
  createRoomPolicy(context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities): PlayCanvasRuntimeRoomPolicy
  createEconomyPolicy: typeof import('./packages/server-policy/dist/esm/economy/index.js').createMmoommEconomyPolicy
  createMmoommCommandPolicy(): MmoommCommandPolicy
}
