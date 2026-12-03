'use strict'

const { createMmoommSchemaClasses } = require('./packages/contracts/dist/cjs/colyseus/schema.js')
const { MMOOMM_RUNTIME_ADAPTER_MANIFEST } = require('./packages/contracts/dist/cjs/colyseus/protocol.js')
const {
  normalizePlayCanvasRuntimeManifestMetadata,
  resolveRuntimeSceneConfig
} = require('./packages/contracts/dist/cjs/playcanvas/mmoommRuntimeMetadata.js')
const { createMmoommRoomPolicy, resolveRoomIdentityConfiguration } = require('./packages/server-policy/dist/cjs/roomPolicy.js')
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
    resolveRuntimeSceneConfig,
    resolveRoomIdentityConfiguration,
    createSchemaClasses: createMmoommSchemaClasses,
    createRoomPolicy(context, capabilities) {
      return createMmoommRoomPolicy(context, capabilities)
    }
  }
}

module.exports = { createProductRuntimeAdapter }
