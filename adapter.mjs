import { createMmoommSchemaClasses } from './packages/contracts/dist/esm/colyseus/schema.js'
import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './packages/contracts/dist/esm/colyseus/protocol.js'
import { normalizePlayCanvasRuntimeManifestMetadata } from './packages/contracts/dist/esm/playcanvas/mmoommRuntimeMetadata.js'
import { createMmoommServerRoomPolicy } from './packages/server-policy/dist/esm/roomPolicy.js'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const browserArtifactIntegrity = require('./packages/runtime/dist/browser/artifact-integrity.json')

/** Neutral Node-side adapter composed only from the prebuilt product artifacts. */
export function createProductRuntimeAdapter() {
  return {
    manifest: {
      ...MMOOMM_RUNTIME_ADAPTER_MANIFEST,
      artifactHash: browserArtifactIntegrity.artifactHash,
      browserAdapter: {
        artifactPath: 'packages/runtime/dist/browser/adapter.js',
        adapterAbiVersion: 1
      }
    },
    policyVersion: 1,
    normalizePlayCanvasRuntimeManifestMetadata,
    createSchemaClasses: createMmoommSchemaClasses,
    createRoomPolicy(context) {
      return createMmoommServerRoomPolicy(context.roomOptions, context.movementPrimitives)
    }
  }
}
