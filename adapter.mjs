import { createMmoommSchemaClasses } from './packages/contracts/dist/esm/colyseus/schema.js'
import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol.js'
import { createMmoommServerRoomPolicy } from './packages/server-policy/dist/esm/roomPolicy.js'

/** Neutral Node-side adapter composed only from the prebuilt product artifacts. */
export function createProductRuntimeAdapter() {
  return {
    manifest: MMOOMM_RUNTIME_ADAPTER_MANIFEST,
    policyVersion: 1,
    createSchemaClasses: createMmoommSchemaClasses,
    createRoomPolicy(context) {
      return createMmoommServerRoomPolicy(context.roomOptions)
    }
  }
}
