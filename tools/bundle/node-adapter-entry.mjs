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
import { transitionMmoommMissionProgression } from '../../packages/server-policy/dist/esm/missionProgressionPolicy.js'
import {
  authorizeMmoommControllerWrite,
  createMmoommControllerLeaseState,
  transitionMmoommControllerLease
} from '../../packages/server-policy/dist/esm/controllerLeasePolicy.js'
import { createMmoommProductionState, transitionMmoommProductionJob } from '../../packages/server-policy/dist/esm/productionPolicy.js'
import {
  createMmoommLogisticsState,
  mmoommLogisticsStateSchema,
  transitionMmoommLogisticsShipment
} from '../../packages/server-policy/dist/esm/logisticsPolicy.js'
import {
  createMmoommOnboardingState,
  mmoommOnboardingStateSchema,
  transitionMmoommOnboarding
} from '../../packages/server-policy/dist/esm/onboardingPolicy.js'
import {
  createMmoommOrganizationState,
  transitionMmoommOrganizationState
} from '../../packages/server-policy/dist/esm/organizationPolicy.js'
import {
  advanceRemoteFactory,
  applyRemoteFactoryOperation,
  createRemoteFactoryState,
  remoteFactoryConfigSchema,
  remoteFactoryStateSchema
} from '../../packages/server-policy/dist/esm/remoteFactoryPolicy.js'
import { scanMmoommExploration } from '../../packages/server-policy/dist/esm/explorationController.js'
import { mmoommShipOperationsPolicy } from '../../packages/server-policy/dist/esm/shipOperationsPolicy.js'
import { createMmoommRoomPolicy, resolveRoomIdentityConfiguration } from '../../packages/server-policy/dist/esm/roomPolicy.js'
import { createMmoommEconomyPolicy } from '../../packages/server-policy/dist/esm/economy/index.js'
import {
  createEmptyMmoommOrderBookState,
  transitionMmoommOrderBook
} from '../../packages/server-policy/dist/esm/economy/orderBookPolicy.js'
import {
  calculateMmoommPilotSkillEffects,
  createMmoommPilotSkillsState,
  transitionMmoommPilotSkills
} from '../../packages/server-policy/dist/esm/pilotSkillsPolicy.js'
import {
  createMmoommStructurePlacementState,
  transitionMmoommStructurePlacement
} from '../../packages/server-policy/dist/esm/structurePlacementPolicy.js'
import { prepareMmoommSuiteArchiveMetahubSnapshot } from '../../packages/authoring/src/generator/suiteArchiveSnapshot.mjs'
import {
  createMmoommShipIntegrityState,
  parseMmoommShipIntegrityState,
  transitionMmoommShipIntegrity
} from '../../packages/server-policy/dist/esm/shipIntegrityPolicy.js'

const browserArtifactHash = process.env.MMOOMM_BROWSER_ARTIFACT_HASH
const browserUiDescriptorJson = process.env.MMOOMM_BROWSER_UI_DESCRIPTOR
if (typeof browserUiDescriptorJson !== 'string') {
  throw new Error('The trusted MMOOMM browser UI descriptor must be embedded during the product build.')
}
const browserUiDescriptor = Object.freeze(JSON.parse(browserUiDescriptorJson))
const authoringInventoryJson = process.env.MMOOMM_AUTHORING_INVENTORY
if (typeof authoringInventoryJson !== 'string') {
  throw new Error('The trusted MMOOMM authoring inventory must be embedded during the product build.')
}
const authoringInventory = Object.freeze(JSON.parse(authoringInventoryJson))

/** Neutral Node-side adapter composed only from the prebuilt product artifacts. */
export function createProductRuntimeAdapter() {
  return {
    manifest: {
      ...MMOOMM_RUNTIME_ADAPTER_MANIFEST,
      suiteArchiveSources: [{ namespace: 'metahub.universommoomm' }],
      artifactHash: browserArtifactHash,
      browserAdapter: {
        artifactPath: 'packages/runtime/dist/browser/adapter.js',
        adapterAbiVersion: BROWSER_ADAPTER_ABI_VERSION
      },
      browserUi: Object.freeze({
        artifactPath: 'packages/mmoomm-browser-ui/dist/browser-ui.mjs',
        descriptor: browserUiDescriptor
      })
    },
    policyVersion: 1,
    normalizePlayCanvasRuntimeManifestMetadata,
    projectEditorSceneMetadata: projectMmoommEditorSceneMetadata,
    resolveRuntimeSceneConfig,
    prepareSuiteArchiveMetahubSnapshot(snapshot) {
      return prepareMmoommSuiteArchiveMetahubSnapshot(snapshot, authoringInventory)
    },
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
        transitionMmoommMissionProgression,
        createMmoommControllerLeaseState,
        transitionMmoommControllerLease,
        authorizeMmoommControllerWrite,
        createMmoommProductionState,
        transitionMmoommProductionJob,
        createMmoommLogisticsState,
        transitionMmoommLogisticsShipment,
        parseMmoommLogisticsState: (input) => mmoommLogisticsStateSchema.safeParse(input),
        createMmoommPilotSkillsState,
        transitionMmoommPilotSkills,
        calculateMmoommPilotSkillEffects,
        createMmoommStructurePlacementState,
        transitionMmoommStructurePlacement,
        createMmoommShipIntegrityState,
        transitionMmoommShipIntegrity,
        parseMmoommShipIntegrityState,
        createMmoommOnboardingState,
        transitionMmoommOnboarding,
        parseMmoommOnboardingState: (input) => mmoommOnboardingStateSchema.safeParse(input),
        createMmoommOrganizationState,
        transitionMmoommOrganizationState,
        createEmptyMmoommOrderBookState,
        transitionMmoommOrderBook,
        createRemoteFactoryState,
        advanceRemoteFactory,
        applyRemoteFactoryOperation,
        parseRemoteFactoryConfig: (input) => remoteFactoryConfigSchema.safeParse(input),
        parseRemoteFactoryState: (input) => remoteFactoryStateSchema.safeParse(input),
        scanMmoommExploration,
        ...mmoommShipOperationsPolicy
      })
    }
  }
}
