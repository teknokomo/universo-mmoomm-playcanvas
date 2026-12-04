import type { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol'
import type { BROWSER_ADAPTER_ABI_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import type { MmoommEditorSceneMetadataProjectionInput } from './packages/contracts/dist/esm/playcanvas/mmoommRuntimeMetadata'
import type {
  PlayCanvasRuntimeRoomCapabilities,
  PlayCanvasRuntimeRoomContext,
  PlayCanvasRuntimeRoomPolicy,
  PlayCanvasRuntimeRoomIdentityResolver
} from './packages/server-policy/dist/esm/roomPolicy'

export interface ProductRuntimeAdapterContext extends PlayCanvasRuntimeRoomContext {}

/** Creates the exact-version Schema and authoritative MMOOMM room-policy adapter. */
export function createProductRuntimeAdapter(): {
  manifest: typeof MMOOMM_RUNTIME_ADAPTER_MANIFEST & {
    artifactHash: string
    browserAdapter: {
      artifactPath: 'packages/runtime/dist/browser/adapter.js'
      adapterAbiVersion: typeof BROWSER_ADAPTER_ABI_VERSION
    }
  }
  policyVersion: 1
  normalizePlayCanvasRuntimeManifestMetadata(metadata: unknown): Record<string, unknown> | undefined
  projectEditorSceneMetadata(input: MmoommEditorSceneMetadataProjectionInput): Record<string, unknown> | undefined
  resolveRuntimeSceneConfig(metadata: unknown): Record<string, unknown> | undefined
  resolveRoomIdentityConfiguration: PlayCanvasRuntimeRoomIdentityResolver['resolveRoomIdentityConfiguration']
  createSchemaClasses: typeof import('./packages/contracts/dist/esm/colyseus/schema').createMmoommSchemaClasses
  createRoomPolicy(context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities): PlayCanvasRuntimeRoomPolicy
}
