import type { MmoommSchemaFactoryResult } from './packages/contracts/dist/esm/colyseus/schema'
import type { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol'
import type {
  MmoommRoomMovementPrimitives,
  MmoommServerRoomPolicy,
  MmoommServerRoomPolicyOptions
} from './packages/server-policy/dist/esm/roomPolicy'

export interface ProductRuntimeAdapterContext {
  roomOptions: MmoommServerRoomPolicyOptions
  schemaClasses: MmoommSchemaFactoryResult
  movementPrimitives: MmoommRoomMovementPrimitives
}

/** Creates the exact-version Schema and authoritative room-policy adapter. */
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
  createSchemaClasses: typeof import('./packages/contracts/dist/esm/colyseus/schema').createMmoommSchemaClasses
  createRoomPolicy(context: ProductRuntimeAdapterContext): MmoommServerRoomPolicy
}
