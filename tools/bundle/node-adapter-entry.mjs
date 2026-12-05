/* global process */
import { BROWSER_ADAPTER_ABI_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { createMmoommSchemaClasses } from '../../packages/contracts/dist/esm/colyseus/schema.js'
import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from '../../packages/contracts/dist/esm/colyseus/protocol.js'
import {
  normalizePlayCanvasRuntimeManifestMetadata,
  projectMmoommEditorSceneMetadata,
  resolveRuntimeSceneConfig
} from '../../packages/contracts/dist/esm/playcanvas/mmoommRuntimeMetadata.js'
import { transitionMmoommGateTransfer, createMmoommGateTransferState } from '../../packages/server-policy/dist/esm/gateTransferPolicy.js'
import {
  authorizeMmoommControllerWrite,
  createMmoommControllerLeaseState,
  transitionMmoommControllerLease
} from '../../packages/server-policy/dist/esm/controllerLeasePolicy.js'
import { createMmoommRoomPolicy, resolveRoomIdentityConfiguration } from '../../packages/server-policy/dist/esm/roomPolicy.js'
import { createMmoommEconomyPolicy } from '../../packages/server-policy/dist/esm/economy/index.js'

const browserArtifactHash = process.env.MMOOMM_BROWSER_ARTIFACT_HASH

/** Neutral Node-side adapter composed only from the prebuilt product artifacts. */
export function createProductRuntimeAdapter() {
  return {
    manifest: {
      ...MMOOMM_RUNTIME_ADAPTER_MANIFEST,
      artifactHash: browserArtifactHash,
      browserAdapter: {
        artifactPath: 'packages/runtime/dist/browser/adapter.js',
        adapterAbiVersion: BROWSER_ADAPTER_ABI_VERSION
      }
    },
    policyVersion: 1,
    normalizePlayCanvasRuntimeManifestMetadata,
    projectEditorSceneMetadata: projectMmoommEditorSceneMetadata,
    resolveRuntimeSceneConfig,
    resolveRoomIdentityConfiguration,
    createSchemaClasses: createMmoommSchemaClasses,
    createRoomPolicy(context, capabilities) {
      return createMmoommRoomPolicy(context, capabilities)
    },
    createEconomyPolicy: createMmoommEconomyPolicy,
    createMmoommCommandPolicy() {
      return Object.freeze({
        createMmoommGateTransferState,
        transitionMmoommGateTransfer,
        createMmoommControllerLeaseState,
        transitionMmoommControllerLease,
        authorizeMmoommControllerWrite
      })
    }
  }
}
