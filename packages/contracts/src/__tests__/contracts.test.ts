import { Decoder, Encoder, MapSchema, Schema, defineTypes } from '@colyseus/schema'
import { describe, expect, it } from 'vitest'
import { mmoommAuthoringBundleSchema } from '../authoring/bundle'
import { canonicalizeMmoommAuthoringBundle, diffMmoommAuthoringBundles, validateMmoommAuthoringBundle } from '../authoring/codec'
import {
  economyMineRequestSchema,
  economyMineResponseSchema,
  economyTradeRequestSchema,
  economyUuidV7Schema
} from '../economy/economyRuntime'
import { mmoommRuntimeMetadataSchema, normalizeMmoommRuntimeMetadata } from '../playcanvas/mmoommRuntimeMetadata'
import {
  assertMmoommCompatibleHandshake,
  createMmoommSchemaClasses,
  createMmoommSchemaAdapter,
  MMOOMM_PROTOCOL_VERSION,
  MMOOMM_SCHEMA_FINGERPRINT,
  MmoommCompatibilityError
} from '../colyseus'

const uuidV7 = '019f47f2-5c42-7c9a-8f11-9f64a8c2d913'

describe('MMOOMM product contracts', () => {
  it('accepts only UUID v7 identifiers', () => {
    expect(economyUuidV7Schema.safeParse(uuidV7).success).toBe(true)
    expect(economyUuidV7Schema.safeParse('019f47f2-5c42-4c9a-8f11-9f64a8c2d913').success).toBe(false)
  })

  it('rejects server-owned mining fields', () => {
    expect(economyMineRequestSchema.safeParse({ asteroidCode: 'AST-01' }).success).toBe(true)
    expect(
      economyMineRequestSchema.safeParse({
        asteroidCode: 'AST-01',
        quantity: 1
      }).success
    ).toBe(false)
  })

  it('keeps trade requests strict', () => {
    expect(
      economyTradeRequestSchema.safeParse({
        nomenclatureCode: 'Ore',
        quantity: 1
      }).success
    ).toBe(true)
    expect(
      economyTradeRequestSchema.safeParse({
        nomenclatureCode: 'Ore',
        quantity: 1,
        price: 10
      }).success
    ).toBe(false)
  })

  it('bounds mining response chunks', () => {
    const response = {
      operationId: uuidV7,
      asteroid: { code: 'AST-01', remainingQuantityKg: 0, status: 'Depleted' },
      chunks: [{ id: 'chunk-1', massKg: 0.1, scale: 1 }],
      cargo: { usedKg: 0.1, capacityKg: 100 },
      wallet: { balance: 0, currency: 'CR' }
    }
    expect(economyMineResponseSchema.safeParse(response).success).toBe(true)
    expect(
      economyMineResponseSchema.safeParse({
        ...response,
        chunks: Array.from({ length: 4 }, (_, index) => ({
          id: `chunk-${index}`,
          massKg: 0.1,
          scale: 1
        }))
      }).success
    ).toBe(false)
  })

  it('normalizes MMOOMM runtime metadata without leaking unknown fields', () => {
    const normalized = normalizeMmoommRuntimeMetadata({
      scene: { controlledObjectId: 'ship', targetObjectId: 'station' },
      unknown: true
    })
    expect(normalized).toEqual({
      scene: { controlledObjectId: 'ship', targetObjectId: 'station' }
    })
    expect(
      mmoommRuntimeMetadataSchema.safeParse({
        visualLab: { projectRole: 'other' }
      }).success
    ).toBe(false)
  })

  it('rejects incompatible protocol and schema handshakes before joining', () => {
    const handshake = {
      protocolVersion: MMOOMM_PROTOCOL_VERSION,
      schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT,
      applicationId: 'app',
      workspaceId: 'workspace',
      productVersion: '0.1.0'
    }
    expect(() =>
      assertMmoommCompatibleHandshake(handshake, {
        protocolVersion: MMOOMM_PROTOCOL_VERSION,
        schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT
      })
    ).not.toThrow()
    expect(() =>
      assertMmoommCompatibleHandshake(handshake, {
        protocolVersion: MMOOMM_PROTOCOL_VERSION,
        schemaFingerprint: 'different' as typeof MMOOMM_SCHEMA_FINGERPRINT
      })
    ).toThrow(MmoommCompatibilityError)
  })

  it('exposes a neutral Schema adapter factory with the exact compatibility manifest', () => {
    const adapter = createMmoommSchemaAdapter()
    expect(adapter.manifest).toEqual({
      productId: 'universo-mmoomm',
      productVersion: '0.1.0',
      protocolVersion: MMOOMM_PROTOCOL_VERSION,
      schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT
    })
    expect(adapter.createSchemaClasses).toBe(createMmoommSchemaClasses)
  })

  it('creates ordered Schema classes through the injected runtime factory', () => {
    const definitions: Array<{
      type: unknown
      fields: Record<string, unknown>
    }> = []
    class SchemaBase {}
    class MapSchemaBase extends Map {}
    const classes = createMmoommSchemaClasses(SchemaBase, MapSchemaBase, (type, fields) => {
      definitions.push({ type, fields })
    })
    const state = new classes.FixedTickSceneState()
    expect(state.serverTick).toBe(0)
    expect(state.ships).toBeInstanceOf(MapSchemaBase)
    expect(definitions.map((entry) => entry.fields)).toEqual([
      { x: 'number', y: 'number', z: 'number' },
      expect.objectContaining({
        position: classes.Vector3State,
        velocity: classes.Vector3State
      }),
      { ships: { map: classes.ShipState }, serverTick: 'number' }
    ])
  })

  it('round-trips real Schema state and incremental ship patches', () => {
    const classes = createMmoommSchemaClasses(Schema, MapSchema, defineTypes)
    const state = new classes.FixedTickSceneState()
    const ship = new classes.ShipState()
    ship.shipId = 'ship-a'
    ship.displayName = 'Pilot A'
    ship.position.x = 18
    ship.position.z = -9
    state.ships.set(ship.shipId, ship)

    const encoder = new Encoder(state as unknown as Schema)
    const decoded = new classes.FixedTickSceneState()
    const decoder = new Decoder(decoded as unknown as Schema)
    decoder.decode(encoder.encodeAll())

    expect(decoded.serverTick).toBe(0)
    expect(decoded.ships.get('ship-a')).toMatchObject({
      shipId: 'ship-a',
      displayName: 'Pilot A',
      position: { x: 18, y: 0, z: -9 },
      velocity: { x: 0, y: 0, z: 0 },
      heading: { x: 0, y: 0, z: 0 },
      target: { x: 0, y: 0, z: 0 }
    })

    state.serverTick = 7
    ship.position.x = 21
    ship.speed = 4
    decoder.decode(encoder.encode())
    expect(decoded.serverTick).toBe(7)
    expect(decoded.ships.get('ship-a')).toMatchObject({
      position: { x: 21, y: 0, z: -9 },
      speed: 4
    })
  })

  it('validates a deterministic authoring bundle and rejects unsafe paths', () => {
    const hash = 'a'.repeat(64)
    const bundle = {
      schemaVersion: 1,
      product: 'universo-mmoomm',
      productVersion: '0.1.0',
      platformCompatibility: {
        platformRevision: 'a'.repeat(40),
        editor: 'v2.30.4',
        editorBuildLockHash: `sha256:${hash}`,
        runtimeEngine: '2.21.4',
        colyseusProtocol: 1
      },
      projects: [
        {
          codename: 'mmoomm_authoring',
          name: { en: 'MMOOMM Authoring', ru: 'MMOOMM Authoring' },
          settingsFile: 'projects/mmoomm-authoring/settings.json',
          scenes: [],
          scripts: [],
          sourcefiles: [],
          assets: []
        }
      ],
      files: [{ file: 'projects/mmoomm-authoring/settings.json', sha256: hash }],
      modules: [],
      provenance: { generator: 'test', sourceRevision: hash, normalization: [] }
    }
    expect(mmoommAuthoringBundleSchema.safeParse(bundle).success).toBe(true)
    expect(
      mmoommAuthoringBundleSchema.safeParse({
        ...bundle,
        projects: [{ ...bundle.projects[0], settingsFile: '../escape.json' }]
      }).success
    ).toBe(false)
  })

  it('canonicalizes with a locale-independent code-unit comparator', () => {
    const original = String.prototype.localeCompare
    String.prototype.localeCompare = () => {
      throw new Error('localeCompare must not be used by the canonicalizer')
    }
    try {
      const value = { z: 1, ä: 2, a: 3, A: 4, 2: 'two', 10: 'ten' } as unknown as Parameters<typeof canonicalizeMmoommAuthoringBundle>[0]
      expect(canonicalizeMmoommAuthoringBundle(value)).toBe('{"10":"ten","2":"two","A":4,"a":3,"z":1,"ä":2}')
      expect(canonicalizeMmoommAuthoringBundle({ nested: { 2: 'two', 10: 'ten' }, array: [3, 1, 2] })).toBe(
        '{"array":[3,1,2],"nested":{"10":"ten","2":"two"}}'
      )
    } finally {
      String.prototype.localeCompare = original
    }
  })

  it('round-trips canonical bundles and reports meaningful scene/script loss', () => {
    const sceneHash = 'a'.repeat(64)
    const scriptHash = 'b'.repeat(64)
    const bundle = validateMmoommAuthoringBundle({
      schemaVersion: 1,
      product: 'universo-mmoomm',
      productVersion: '0.1.0',
      platformCompatibility: {
        platformRevision: 'a'.repeat(40),
        editor: 'v2.30.4',
        editorBuildLockHash: `sha256:${'c'.repeat(64)}`,
        runtimeEngine: '2.21.4',
        colyseusProtocol: 1
      },
      projects: [
        {
          codename: 'mmoomm_authoring',
          name: { en: 'MMOOMM Authoring', ru: 'MMOOMM Authoring' },
          scenes: [{ codename: 'main-scene', file: 'scenes/main-scene.json', sha256: sceneHash }],
          scripts: [{ assetId: 'flight-control', file: 'scripts/flight-control.mjs', scriptName: 'flightControl', sha256: scriptHash }],
          sourcefiles: [],
          assets: []
        }
      ],
      files: [
        { file: 'scenes/main-scene.json', sha256: sceneHash },
        { file: 'scripts/flight-control.mjs', sha256: scriptHash }
      ],
      modules: [],
      provenance: { generator: 'test', sourceRevision: 'd'.repeat(64), normalization: [] }
    })
    const serialized = canonicalizeMmoommAuthoringBundle(bundle)
    expect(canonicalizeMmoommAuthoringBundle(validateMmoommAuthoringBundle(JSON.parse(serialized)))).toBe(serialized)

    const changedSceneHash = 'e'.repeat(64)
    const changed = validateMmoommAuthoringBundle({
      ...bundle,
      projects: [
        {
          ...bundle.projects[0]!,
          scenes: [{ ...bundle.projects[0]!.scenes[0]!, sha256: changedSceneHash }],
          scripts: []
        }
      ],
      files: [
        { file: 'scenes/main-scene.json', sha256: changedSceneHash },
        { file: 'scripts/flight-control.mjs', sha256: scriptHash }
      ]
    })
    expect(diffMmoommAuthoringBundles(bundle, changed)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'projects.0.scenes.0.sha256', reason: 'changed' }),
        expect.objectContaining({ path: 'projects.0.scripts.0', reason: 'removed' })
      ])
    )
  })

  it('canonicalizes and semantically diffs authoring bundles', () => {
    const hash = 'a'.repeat(64)
    const bundle = {
      schemaVersion: 1,
      product: 'universo-mmoomm',
      productVersion: '0.1.0',
      platformCompatibility: {
        platformRevision: 'a'.repeat(40),
        editor: 'v2.30.4',
        editorBuildLockHash: `sha256:${hash}`,
        runtimeEngine: '2.21.4',
        colyseusProtocol: 1
      },
      projects: [],
      files: [{ file: 'source.json', sha256: hash }],
      modules: [],
      provenance: { generator: 'test', sourceRevision: hash, normalization: [] }
    }
    expect(canonicalizeMmoommAuthoringBundle(validateMmoommAuthoringBundle(bundle))).toBe(
      canonicalizeMmoommAuthoringBundle(validateMmoommAuthoringBundle({ ...bundle, projects: [] }))
    )
    const changed = validateMmoommAuthoringBundle({ ...bundle, productVersion: '0.2.0' })
    const original = validateMmoommAuthoringBundle(bundle)
    expect(diffMmoommAuthoringBundles(original, changed)).toEqual([
      { path: 'productVersion', reason: 'changed', from: '0.1.0', to: '0.2.0' }
    ])
  })
})
