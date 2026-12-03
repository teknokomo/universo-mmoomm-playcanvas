import type { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol'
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
      adapterAbiVersion: 1
    }
  }
  policyVersion: 1
  normalizePlayCanvasRuntimeManifestMetadata(metadata: unknown): Record<string, unknown> | undefined
  resolveRuntimeSceneConfig(metadata: unknown): Record<string, unknown> | undefined
  resolveRoomIdentityConfiguration: PlayCanvasRuntimeRoomIdentityResolver['resolveRoomIdentityConfiguration']
  createSchemaClasses: typeof import('./packages/contracts/dist/esm/colyseus/schema').createMmoommSchemaClasses
  createRoomPolicy(context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities): PlayCanvasRuntimeRoomPolicy
}
