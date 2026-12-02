import type { MmoommSchemaFactoryResult } from './packages/contracts/dist/esm/colyseus/schema'
import type { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol'
import type { MmoommServerRoomPolicy, MmoommServerRoomPolicyOptions } from './packages/server-policy/dist/esm/roomPolicy'

export interface ProductRuntimeAdapterContext {
  roomOptions: MmoommServerRoomPolicyOptions
  schemaClasses: MmoommSchemaFactoryResult
}

/** Creates the exact-version Schema and authoritative room-policy adapter. */
export function createProductRuntimeAdapter(): {
  manifest: typeof MMOOMM_RUNTIME_ADAPTER_MANIFEST
  policyVersion: 1
  createSchemaClasses: typeof import('./packages/contracts/dist/esm/colyseus/schema').createMmoommSchemaClasses
  createRoomPolicy(context: ProductRuntimeAdapterContext): MmoommServerRoomPolicy
}
