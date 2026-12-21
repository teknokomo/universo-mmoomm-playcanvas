/* global Proxy */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import stableStringify from 'json-stable-stringify'

const defaultAdapterDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const adapterDirectory = process.env.MMOOMM_NODE_ADAPTER_TEST_DIRECTORY ?? defaultAdapterDirectory
const { createProductRuntimeAdapter: createEsmAdapter } = await import(pathToFileURL(path.join(adapterDirectory, 'adapter.mjs')).href)
const require = createRequire(path.join(adapterDirectory, 'adapter.cjs'))
const { createProductRuntimeAdapter: createCjsAdapter } = require(path.join(adapterDirectory, 'adapter.cjs'))

const editorSceneProjectionInput = {
  metadata: { opaque: true },
  entities: [
    {
      id: 'ship-1',
      name: 'MMOOMM Ship',
      enabled: true,
      renderable: true,
      position: [1, 2, 3],
      scale: [8, 4, 4]
    },
    {
      id: 'station-1',
      name: 'MMOOMM Station',
      enabled: true,
      renderable: true,
      position: [72, 0, -48],
      scale: [48, 16, 16]
    }
  ]
}

const pilotPreferencesDatasetKey = 'mmoomm.pilot-preferences.v1'
const sourceOwnerUserId = '019f47f2-5c42-7c9a-8f11-000000000301'
const targetOwnerUserId = '019f47f2-5c42-7c9a-8f11-000000000302'
const sourceProfileId = '019f47f2-5c42-7c9a-8f11-000000000303'
const pilotPreferencesRecordSchema = {
  fields: [
    { name: 'profileId', targetName: 'id', type: 'uuidv7', required: true, nullable: false },
    { name: 'ownerUserId', targetName: 'ownerUserId', type: 'uuid', required: true, nullable: false },
    { name: 'settingsConfigured', targetName: 'settingsConfigured', type: 'boolean', required: true, nullable: false },
    { name: 'locale', targetName: 'locale', type: 'string', required: true, nullable: false, maxLength: 2 },
    { name: 'theme', targetName: 'theme', type: 'string', required: true, nullable: false, maxLength: 6 },
    {
      name: 'cameraSensitivity',
      targetName: 'cameraSensitivity',
      type: 'integer',
      required: true,
      nullable: false,
      minimum: 25,
      maximum: 200
    }
  ]
}
const pilotPreferencesSchemaSha256 = createHash('sha256')
  .update(
    stableStringify({
      schemaId: pilotPreferencesDatasetKey,
      version: 1,
      recordSchema: pilotPreferencesRecordSchema
    })
  )
  .digest('hex')
const sourceOnboardingState = {
  ownerUserId: sourceOwnerUserId,
  revision: 8,
  selection: { avatarCode: 'pilot-a', shipModelCode: 'ship-a', worldCode: 'world-a' },
  training: { status: 'in_progress', currentStepId: 'step-2', completedStepIds: ['step-1'] },
  settingsConfigured: true,
  settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 150 },
  operations: [
    {
      operationId: '019f47f2-5c42-7c9a-8f11-000000000304',
      requestFingerprint: 'source-onboarding-operation',
      revision: 8
    }
  ]
}
const sourceRow = () => ({
  id: sourceProfileId,
  fields: new Proxy(
    {
      OwnerUserId: sourceOwnerUserId,
      Revision: '8',
      StateJson: JSON.stringify(sourceOnboardingState),
      ProgressJson: JSON.stringify({ completed: ['private-progress'] }),
      OperationReceipts: JSON.stringify([{ operationId: 'private-receipt' }])
    },
    {
      get(target, property, receiver) {
        assert.ok(
          property === 'OwnerUserId' || property === 'Revision' || property === 'StateJson',
          `source projector must not read ${String(property)}`
        )
        return Reflect.get(target, property, receiver)
      }
    }
  )
})

const targetOnboardingState = {
  ownerUserId: targetOwnerUserId,
  revision: 12,
  selection: { avatarCode: 'target-pilot', shipModelCode: 'target-ship', worldCode: 'target-world' },
  training: { status: 'in_progress', currentStepId: 'target-step-2', completedStepIds: ['target-step-1'] },
  settingsConfigured: false,
  settings: { locale: 'en', theme: 'system', cameraSensitivity: 100 },
  operations: [
    {
      operationId: '019f47f2-5c42-7c9a-8f11-000000000305',
      requestFingerprint: 'target-onboarding-operation',
      revision: 12
    }
  ]
}

test('CJS and ESM adapters declare the bounded pilot-preferences schema and codec', () => {
  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const adapter = createAdapter()
    const allowlist = adapter.manifest.suiteDataTransferAllowlist
    assert.equal(allowlist.length, 1)
    assert.deepEqual(allowlist[0], {
      datasetKey: pilotPreferencesDatasetKey,
      category: 'selected-runtime',
      schema: { schemaId: pilotPreferencesDatasetKey, version: 1, sha256: pilotPreferencesSchemaSha256 },
      recordSchema: pilotPreferencesRecordSchema,
      allowedSourceScopeKinds: ['application'],
      allowedTargetScopes: ['mapped-application'],
      allowedTargetOwnerRoles: ['importing-principal'],
      allowOwnerlessRecords: false,
      maxRecordCount: 1,
      maxByteCount: 4_096
    })
    assert.deepEqual(Object.keys(adapter.suiteDataTransferCodecs), [pilotPreferencesDatasetKey])
    assert.deepEqual(Object.keys(adapter.suiteDataTransferCodecs[pilotPreferencesDatasetKey]).sort(), [
      'mergeTargetRecord',
      'projectSourceRecord',
      'storageBinding'
    ])
    assert.deepEqual(adapter.suiteDataTransferCodecs[pilotPreferencesDatasetKey].storageBinding, {
      objectCodename: 'MmoommPlayerProfile',
      ownerFieldCodename: 'OwnerUserId',
      revisionFieldCodename: 'Revision',
      stateFieldCodename: 'StateJson'
    })
    assert.equal(Object.isFrozen(adapter.suiteDataTransferCodecs[pilotPreferencesDatasetKey].storageBinding), true)
    assert.equal(Object.isFrozen(allowlist), true)
    assert.equal(Object.isFrozen(adapter.suiteDataTransferCodecs[pilotPreferencesDatasetKey]), true)
  }
})

test('CJS and ESM pilot-preferences project only preferences and reject another source owner', () => {
  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const codec = createAdapter().suiteDataTransferCodecs[pilotPreferencesDatasetKey]
    assert.deepEqual(codec.projectSourceRecord({ sourceRow: sourceRow(), authenticatedSourceOwnerId: sourceOwnerUserId }), {
      ok: true,
      value: {
        profileId: sourceProfileId,
        ownerUserId: sourceOwnerUserId,
        settingsConfigured: true,
        locale: 'ru',
        theme: 'dark',
        cameraSensitivity: 150
      }
    })

    assert.deepEqual(codec.projectSourceRecord({ sourceRow: sourceRow(), authenticatedSourceOwnerId: targetOwnerUserId }), {
      ok: false,
      code: 'SOURCE_PROFILE_OWNER_MISMATCH'
    })
  }
})

test('CJS and ESM pilot-preferences merge uses the target owner and preserves progress and receipts', () => {
  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const codec = createAdapter().suiteDataTransferCodecs[pilotPreferencesDatasetKey]
    const projected = codec.projectSourceRecord({ sourceRow: sourceRow(), authenticatedSourceOwnerId: sourceOwnerUserId })
    assert.equal(projected.ok, true)
    if (!projected.ok) continue

    const merged = codec.mergeTargetRecord({
      record: projected.value,
      authenticatedTargetOwnerId: targetOwnerUserId,
      targetState: targetOnboardingState
    })
    assert.equal(merged.ok, true)
    if (!merged.ok) continue
    assert.equal(merged.value.ownerUserId, targetOwnerUserId)
    assert.equal(Object.hasOwn(merged.value, 'profileId'), false)
    assert.deepEqual(merged.value.selection, targetOnboardingState.selection)
    assert.deepEqual(merged.value.training, targetOnboardingState.training)
    assert.deepEqual(merged.value.operations, targetOnboardingState.operations)
    assert.equal(merged.value.revision, targetOnboardingState.revision + 1)
    assert.deepEqual(merged.value.settings, { locale: 'ru', theme: 'dark', cameraSensitivity: 150 })
  }
})

test('CJS and ESM product adapter factories expose scene and economy policies', () => {
  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const adapter = createAdapter()
    assert.equal(typeof adapter.projectEditorSceneMetadata, 'function')
    assert.equal(typeof adapter.createEconomyPolicy, 'function')
    assert.deepEqual(adapter.projectEditorSceneMetadata(editorSceneProjectionInput), {
      opaque: true,
      mmoomm: {
        scene: {
          controlledObjectId: 'ship-1',
          targetObjectId: 'station-1',
          cruiseSpeed: 36,
          intentDistance: 720,
          objects: [
            { id: 'ship-1', position: { x: 1, y: 2, z: 3 }, scale: { x: 8, y: 4, z: 4 }, selectable: true },
            { id: 'station-1', position: { x: 72, y: 0, z: -48 }, scale: { x: 48, y: 16, z: 16 }, selectable: true, guard: true }
          ]
        },
        provenance: { authoringFlow: 'playcanvas-editor-native-scene' }
      }
    })

    const economyPolicy = adapter.createEconomyPolicy()
    assert.deepEqual(economyPolicy.marketNomenclatureCodes, ['ORE', 'FUEL'])
    assert.deepEqual(
      economyPolicy.buildMarketEntries([{ code: 'ORE', name: 'Ore', unit: null }], { OrePricePerKg: 12, FuelPricePerLiter: 4 }),
      { ok: true, value: [{ nomenclatureCode: 'ORE', nomenclatureName: 'Ore', side: 'sell', price: 12, unit: 'Kg' }] }
    )
  }
})

test('CJS and ESM public adapters expose the trusted suite archive snapshot boundary', () => {
  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const adapter = createAdapter()
    assert.equal(typeof adapter.prepareSuiteArchiveMetahubSnapshot, 'function')
    assert.equal(adapter.prepareSuiteArchiveMetahubSnapshot({ modules: [] }), undefined)
    assert.throws(
      () =>
        adapter.prepareSuiteArchiveMetahubSnapshot({
          sourceGraph: { namespace: 'metahub.universommoomm' },
          modules: [{ codename: 'flight-math' }]
        }),
      /module inventory/u
    )
  }
})

test('packed CJS and ESM adapters expose immutable pure gate and controller command policies', () => {
  const expectedPolicyFunctions = [
    'advanceRemoteFactory',
    'applyMmoommShipFittingPreset',
    'applyRemoteFactoryOperation',
    'authorizeMmoommControllerWrite',
    'calculateMmoommPilotSkillEffects',
    'calculateMmoommShipOperationsCargo',
    'createEmptyMmoommOrderBookState',
    'createMmoommControllerLeaseState',
    'createMmoommGateTransferState',
    'createMmoommLogisticsState',
    'createMmoommOnboardingState',
    'createMmoommOrganizationState',
    'createMmoommPilotSkillsState',
    'createMmoommProductionState',
    'createMmoommShipIntegrityState',
    'createMmoommStructurePlacementState',
    'createRemoteFactoryState',
    'parseMmoommLogisticsState',
    'parseMmoommOnboardingState',
    'parseMmoommShipIntegrityState',
    'parseRemoteFactoryConfig',
    'parseRemoteFactoryState',
    'saveMmoommShipFittingPreset',
    'scanMmoommExploration',
    'transferMmoommShipInventory',
    'transitionMmoommControllerLease',
    'transitionMmoommGateTransfer',
    'transitionMmoommLogisticsShipment',
    'transitionMmoommMissionProgression',
    'transitionMmoommOnboarding',
    'transitionMmoommOrderBook',
    'transitionMmoommOrganizationState',
    'transitionMmoommPilotSkills',
    'transitionMmoommProductionJob',
    'transitionMmoommShipIntegrity',
    'transitionMmoommStructurePlacement',
    'validateMmoommShipFitting'
  ]

  for (const createAdapter of [createEsmAdapter, createCjsAdapter]) {
    const adapter = createAdapter()
    assert.equal(typeof adapter.createMmoommCommandPolicy, 'function')
    assert.equal(
      Object.keys(adapter).some((key) => /(?:db|database|executor)/iu.test(key)),
      false,
      'product adapter must not expose a database executor'
    )

    const commandPolicy = adapter.createMmoommCommandPolicy()
    assert.equal(Object.isFrozen(commandPolicy), true)
    assert.deepEqual(Object.keys(commandPolicy).sort(), expectedPolicyFunctions)
    for (const functionName of expectedPolicyFunctions) {
      assert.equal(typeof commandPolicy[functionName], 'function', `${functionName} must be exposed`)
    }

    const emptyOrderBook = commandPolicy.createEmptyMmoommOrderBookState('market:adapter-test')
    const orderBookTransition = commandPolicy.transitionMmoommOrderBook({
      state: emptyOrderBook,
      command: {
        type: 'place',
        operationId: '019f47f2-5c42-7c9a-8f11-000000000201',
        side: 'buy',
        itemCode: 'ORE',
        quantity: 1,
        limitPriceUnits: 1
      },
      trusted: {
        bookScopeKey: 'market:adapter-test',
        accountScope: { kind: 'player', key: 'opaque-player-scope' },
        nowMs: 100,
        newOrderId: '019f47f2-5c42-7c9a-8f11-000000000202',
        availableMoneyUnits: 1
      }
    })
    assert.equal(orderBookTransition.ok, true)
    assert.equal(orderBookTransition.result.type, 'place')

    const organization = commandPolicy.createMmoommOrganizationState({
      organizationId: '019f47f2-5c42-7c9a-8f11-000000000101',
      ownerUserId: '019f47f2-5c42-7c9a-8f11-000000000102',
      ownerMembershipId: '019f47f2-5c42-7c9a-8f11-000000000103',
      name: 'Orbital Union',
      description: '',
      nowMs: 1_800_000_000_000,
      storageCapacityUnits: 20,
      maximumStorageCapacityUnits: 100,
      maximumMembers: 10,
      maximumPendingInvitations: 10,
      invitationLifetimeMs: 7 * 24 * 60 * 60 * 1000
    })
    assert.equal(organization.ok, true)
    assert.equal(organization.snapshot.members[0].role, 'owner')

    const reservation = commandPolicy.transitionMmoommGateTransfer(commandPolicy.createMmoommGateTransferState(), {
      type: 'reserve',
      transferId: 'transfer-1',
      actorUserId: 'user-1',
      ship: { shipId: 'ship-1', ownerUserId: 'user-1', worldId: 'world-a' },
      sourceWorldId: 'world-a',
      sourceGate: { gateId: 'gate-a', worldId: 'world-a' },
      destinationWorldId: 'world-b',
      destinationGate: { gateId: 'gate-b', worldId: 'world-b' },
      nowMs: 100
    })
    assert.equal(reservation.ok, true)
    assert.equal(reservation.transfer.status, 'reserved')
    assert.equal(reservation.hostCommands[0].type, 'compare_and_set_transfer')

    const acquisition = commandPolicy.transitionMmoommControllerLease(
      commandPolicy.createMmoommControllerLeaseState({ shipId: 'ship-1', ownerUserId: 'user-1' }),
      {
        type: 'acquire',
        ship: { shipId: 'ship-1', ownerUserId: 'user-1' },
        actorUserId: 'user-1',
        controllerId: 'controller-1',
        nowMs: 100,
        leaseDurationMs: 1000
      }
    )
    assert.equal(acquisition.ok, true)
    assert.equal(acquisition.state.fencingToken, 1)
    assert.equal(acquisition.lease.controllerId, 'controller-1')
    assert.equal(acquisition.hostCommands[0].type, 'compare_and_set_controller_lease')
    assert.equal(
      commandPolicy.authorizeMmoommControllerWrite(acquisition.state, {
        ship: { shipId: 'ship-1', ownerUserId: 'user-1' },
        actorUserId: 'user-1',
        controllerId: 'controller-1',
        fencingToken: 1,
        nowMs: 101
      }).ok,
      true
    )
  }
})
