'use strict'

const { createMmoommSchemaClasses } = require('./packages/contracts/dist/cjs/colyseus/schema.js')
const { MMOOMM_RUNTIME_ADAPTER_MANIFEST } = require('./packages/contracts/dist/cjs/colyseus/protocol.js')
const { normalizePlayCanvasRuntimeManifestMetadata } = require('./packages/contracts/dist/cjs/playcanvas/mmoommRuntimeMetadata.js')
const { createMmoommServerRoomPolicy } = require('./packages/server-policy/dist/cjs/roomPolicy.js')
const browserArtifactIntegrity = require('./packages/runtime/dist/browser/artifact-integrity.json')

/** Neutral Node-side adapter composed only from the prebuilt product artifacts. */
function createProductRuntimeAdapter() {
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

module.exports = { createProductRuntimeAdapter }
