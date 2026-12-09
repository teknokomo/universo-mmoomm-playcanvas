import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { canonicalizeMmoommGeneratorPlan } from '../authoring/codec'
import { validateMmoommAuthoringBundle } from '../authoring/bundle'
import {
  buildMmoommGeneratorPlan,
  MMOOMM_GENERATOR_STEP_TYPES,
  mmoommGeneratorPlanSchema,
  validateMmoommGeneratorPlan
} from '../authoring/generator'
import type {
  MmoommAuthorSceneParams,
  MmoommAuthorScriptsParams,
  MmoommBindSceneScriptsParams,
  MmoommCreateRuntimeModulesParams
} from '../authoring/generator'

const hash = (text: string) => createHash('sha256').update(text).digest('hex')
const name = { en: 'MMOOMM Authoring', ru: 'MMOOMM Authoring' }
const manifestFile = 'packages/authoring/projects/mmoomm-authoring/manifest.json'
const sceneFile = 'packages/authoring/projects/mmoomm-authoring/scenes/main-scene.json'
const moduleFile = 'packages/authoring/modules/mmoomm-economy-posting-module.ts'
const sourceRevision = 'b'.repeat(64)

const scriptSources = {
  'scripts/flight-control.mjs': 'export class FlightControl extends Script {}\n',
  'scripts/follow-camera.mjs': 'export class FollowCamera extends Script {}\n',
  'scripts/remote-ships.mjs': 'export class RemoteShips extends Script {}\n'
}

const canonicalScene = {
  schemaVersion: '1',
  settings: {},
  entities: [
    { id: 'root', name: 'Root', parentId: null, children: ['mmoomm-ship', 'mmoomm-follow-camera'], components: {} },
    {
      id: 'mmoomm-ship',
      name: 'MMOOMM Ship',
      parentId: 'root',
      children: [],
      components: {
        render: { enabled: true, type: 'box' },
        script: {
          enabled: true,
          order: ['flightControl', 'remoteShips'],
          scripts: {
            flightControl: { enabled: true, attributes: { controlledEntityId: 'mmoomm-ship', shipHalfExtents: { x: 6, y: 2, z: 2 } } },
            remoteShips: { enabled: true, attributes: { controlledEntityId: 'mmoomm-ship', fallbackScale: { x: 12, y: 4, z: 4 } } }
          }
        }
      }
    },
    {
      id: 'mmoomm-follow-camera',
      name: 'MMOOMM Follow Camera',
      parentId: 'root',
      children: [],
      components: {
        camera: { enabled: true },
        script: {
          enabled: true,
          order: ['followCamera'],
          scripts: { followCamera: { enabled: true, attributes: { controlledEntityId: 'mmoomm-ship' } } }
        }
      }
    }
  ],
  assets: [],
  metadata: {}
}

const createInput = () => {
  const scripts = [
    { assetId: 'flight-control', file: 'scripts/flight-control.mjs', scriptName: 'flightControl' },
    { assetId: 'follow-camera', file: 'scripts/follow-camera.mjs', scriptName: 'followCamera' },
    { assetId: 'remote-ships', file: 'scripts/remote-ships.mjs', scriptName: 'remoteShips' }
  ].map((script) => {
    const text = scriptSources[script.file as keyof typeof scriptSources] as string
    return { ...script, text, sha256: hash(text), file: `packages/authoring/projects/mmoomm-authoring/${script.file}` }
  })
  const sceneText = JSON.stringify(canonicalScene)
  const moduleText = 'export default class MmoommEconomyPostingModule extends ExtensionModule {}\n'
  const flightRuntimeText = 'export default class FixedTickFlightRuntime extends ExtensionModule {}\n'
  const flightRuntimeFile = 'packages/authoring/modules/fixed-tick-flight-runtime.ts'
  const libraryText = 'export const vectorLength = () => 0\n'
  const libraryFile = 'packages/authoring/projects/mmoomm-authoring/scripts/libraries/flight-math.ts'
  const manifest = {
    schemaVersion: 1,
    projectCodename: 'mmoomm_authoring',
    name,
    settings: {},
    scenes: [
      { codename: 'main-scene', name: { en: 'Main Scene', ru: 'Главная сцена' }, file: 'scenes/main-scene.json', sha256: hash(sceneText) }
    ],
    scripts: scripts.map(({ assetId, file, scriptName, sha256 }) => ({
      assetId,
      file: file.slice('packages/authoring/projects/mmoomm-authoring/'.length),
      scriptName,
      sha256
    })),
    libraries: [{ sourcefileId: 'flight-math', file: 'scripts/libraries/flight-math.ts', sha256: hash(libraryText) }]
  }
  const sources = [
    { file: manifestFile, text: JSON.stringify(manifest), sha256: hash(JSON.stringify(manifest)) },
    { file: sceneFile, text: sceneText, sha256: hash(sceneText) },
    ...scripts.map(({ file, text, sha256 }) => ({ file, text, sha256 })),
    { file: libraryFile, text: libraryText, sha256: hash(libraryText) },
    { file: moduleFile, text: moduleText, sha256: hash(moduleText) },
    { file: flightRuntimeFile, text: flightRuntimeText, sha256: hash(flightRuntimeText) }
  ]
  const bundle = validateMmoommAuthoringBundle({
    schemaVersion: 1,
    product: 'universo-mmoomm',
    productVersion: '0.1.0',
    platformCompatibility: {
      platformRevision: 'a'.repeat(40),
      editor: 'v2.30.4-vendor',
      editorBuildLockHash: `sha256:${'a'.repeat(64)}`,
      runtimeEngine: '2.21.4',
      colyseusProtocol: 1
    },
    projects: [
      {
        codename: 'mmoomm_authoring',
        name,
        manifestFile,
        scenes: [{ codename: 'main-scene', file: sceneFile, sha256: hash(sceneText) }],
        scripts: scripts.map(({ assetId, file, scriptName, sha256 }) => ({ assetId, file, scriptName, sha256 })),
        sourcefiles: [{ sourcefileId: 'flight-math', file: libraryFile, sha256: hash(libraryText) }],
        assets: []
      }
    ],
    files: sources.map(({ file, sha256 }) => ({ file, sha256 })),
    modules: [
      { codename: 'mmoomm-economy-posting-module', file: moduleFile, sha256: hash(moduleText) },
      { codename: 'fixed-tick-flight-runtime', file: flightRuntimeFile, sha256: hash(flightRuntimeText) }
    ],
    provenance: { generator: 'test', sourceRevision, normalization: [] }
  })
  const definition = {
    metahub: {
      name: { en: 'Universo MMOOMM', ru: 'Universo MMOOMM' },
      description: name,
      codename: 'UniversoMmoomm',
      template: 'playcanvas'
    },
    packages: [
      {
        label: 'PlayCanvas Editor',
        packageName: '@universo-react/playcanvas-editor-frontend',
        version: '0.1.0',
        target: null,
        upstreamVersion: '2.30.4'
      }
    ],
    projects: [{ codename: 'mmoomm_authoring', name, manifestFile, defaultSceneCodename: 'main-scene' }],
    runtimeModules: [
      {
        codename: 'mmoomm-economy-posting-module',
        name: { en: 'Mmoomm Economy Posting Module', ru: 'Модуль проведения операций экономики MMOOMM' },
        role: 'module',
        scope: 'metahub',
        capabilities: ['records.read'],
        file: moduleFile
      },
      {
        codename: 'fixed-tick-flight-runtime',
        name: { en: 'Fixed Tick Flight Runtime', ru: 'Runtime полёта с фиксированным шагом' },
        role: 'module',
        scope: 'metahub',
        capabilities: ['metadata.read', 'records.read'],
        file: flightRuntimeFile
      }
    ],
    defaultProjectCodename: 'mmoomm_authoring',
    objectCollections: [],
    movementCommands: {},
    simulationConstants: {},
    welcomePage: {},
    domainData: { objects: [], rows: [] },
    economy: {
      operationBehavior: { objectCodename: 'Operation', moduleCodename: 'mmoomm-economy-posting-module' },
      enumerations: [],
      constants: {},
      objects: [],
      ledgers: [],
      flightStationMarketComponents: [],
      seedRows: []
    },
    mining: { object: { codename: 'Asteroid' }, enumeration: {}, constants: {}, seedRows: [] },
    layouts: { baseLayout: { key: 'default' }, scopedLayouts: [], welcome: {}, widgets: [] },
    publication: {},
    application: {},
    verification: {}
  }
  return { sourceBundle: bundle, sourceRevision, sources, definition }
}

describe('MMOOMM generator plan', () => {
  it('uses canonical step order, stable ids, dependencies and deterministic params', () => {
    const input = createInput()
    const first = buildMmoommGeneratorPlan(input)
    const second = buildMmoommGeneratorPlan({ ...input, sources: [...input.sources].reverse() })
    expect(first.steps.map((step) => step.type)).toEqual([...MMOOMM_GENERATOR_STEP_TYPES])
    expect(first.steps.map((step) => step.id)).toEqual([...MMOOMM_GENERATOR_STEP_TYPES])
    expect(first.steps[0]?.dependsOn).toBeUndefined()
    for (const [index, step] of first.steps.entries()) {
      expect(step.dependsOn).toEqual(index === 0 ? undefined : [MMOOMM_GENERATOR_STEP_TYPES[index - 1]])
    }
    expect(canonicalizeMmoommGeneratorPlan(first)).toBe(canonicalizeMmoommGeneratorPlan(second))
    expect(first.steps.find((step) => step.type === 'connectPackages')?.params).toEqual({
      packages: [
        {
          label: 'PlayCanvas Editor',
          packageName: '@universo-react/playcanvas-editor-frontend',
          version: '0.1.0',
          target: null,
          upstreamVersion: '2.30.4'
        }
      ]
    })
    expect(first.sourceBundle.files.map((entry) => entry.file)).toEqual([...first.sourceBundle.files.map((entry) => entry.file)].sort())
  })

  it('authors a base scene before scripts and reapplies every native binding afterwards', () => {
    const plan = buildMmoommGeneratorPlan(createInput())
    const authorScene = plan.steps.find((step) => step.type === 'authorScene')?.params as unknown as MmoommAuthorSceneParams
    const bindScene = plan.steps.find((step) => step.type === 'bindSceneScripts')?.params as unknown as MmoommBindSceneScriptsParams
    expect(authorScene.scenes[0]?.payload.entities).toHaveLength(3)
    for (const entity of authorScene.scenes[0]?.payload.entities as Array<{ components: Record<string, unknown> }>) {
      expect(entity.components).not.toHaveProperty('script')
    }
    expect((authorScene.scenes[0]?.payload.entities as Array<{ components: Record<string, unknown> }>)[1]?.components.render).toEqual({
      enabled: true,
      type: 'box'
    })
    expect(bindScene.bindings.map((binding) => binding.scriptName)).toEqual(['flightControl', 'remoteShips', 'followCamera'])
    expect(bindScene.bindings.map((binding) => binding.sortOrder)).toEqual([0, 1, 0])
    expect(bindScene.bindings.every((binding) => binding.enabled)).toBe(true)
    expect(bindScene.bindings[0]?.attributeValues).toEqual({
      controlledEntityId: 'mmoomm-ship',
      shipHalfExtents: { x: 6, y: 2, z: 2 }
    })
    expect(canonicalScene.entities[1]?.components).toHaveProperty('script.order', ['flightControl', 'remoteShips'])
  })

  it('generates strict domain Object and seed-row steps before publication', () => {
    const input = createInput()
    const domainData = {
      objects: [
        {
          codename: 'GameWorld',
          name: { en: 'Game World', ru: 'Игровой мир' },
          components: [
            { codename: 'Code', dataType: 'STRING' as const, required: true },
            { codename: 'ObservedAtMs', dataType: 'NUMBER' as const, precision: 15 }
          ]
        }
      ],
      rows: [{ objectCodename: 'GameWorld', key: 'sol', data: { Code: 'SOL' } }]
    }
    const plan = buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData } })
    const objectIndex = plan.steps.findIndex((step) => step.type === 'createDomainObjects')
    const rowsIndex = plan.steps.findIndex((step) => step.type === 'seedDomainRows')
    const publishIndex = plan.steps.findIndex((step) => step.type === 'publishProjects')

    expect(plan.steps[objectIndex]?.params).toEqual({ objects: domainData.objects })
    expect(plan.steps[rowsIndex]?.params).toEqual({ rows: domainData.rows })
    expect(objectIndex).toBeGreaterThan(plan.steps.findIndex((step) => step.type === 'createObjectCollections'))
    expect(rowsIndex).toBeGreaterThan(objectIndex)
    expect(rowsIndex).toBeLessThan(publishIndex)

    const invalidPrecision = {
      ...domainData,
      objects: [{ ...domainData.objects[0]!, components: [{ codename: 'ObservedAtMs', dataType: 'NUMBER' as const, precision: 16 }] }]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: invalidPrecision } })).toThrow()

    const incompatibleScale = {
      ...domainData,
      objects: [
        { ...domainData.objects[0]!, components: [{ codename: 'ObservedAtMs', dataType: 'NUMBER' as const, precision: 2, scale: 2 }] }
      ]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: incompatibleScale } })).toThrow(
      /Scale must be lower than precision/u
    )
  })

  it('rejects duplicate Object codenames and seed rows that do not match their schema', () => {
    const input = createInput()
    const domainData = {
      objects: [
        {
          codename: 'GameWorld',
          name: { en: 'Game World', ru: 'Игровой мир' },
          components: [{ codename: 'Code', dataType: 'STRING' as const, required: true }]
        }
      ],
      rows: [{ objectCodename: 'GameWorld', key: 'sol', data: { Code: 'SOL' } }]
    }
    const duplicateObjectDefinition = {
      ...input.definition,
      objectCollections: [{ codename: 'GameWorld', name: { en: 'Space', ru: 'Космос' } }],
      domainData
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: duplicateObjectDefinition })).toThrow(/already declared/u)

    const invalidRows = { ...domainData, rows: [{ objectCodename: 'GameWorld', key: 'sol', data: {} }] }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: invalidRows } })).toThrow(
      /Required Object components/u
    )
  })

  it('requires generic domain steps without increasing the schema version', () => {
    const input = createInput()
    const currentPlan = buildMmoommGeneratorPlan(input)
    expect(currentPlan.schemaVersion).toBe(1)
    expect(currentPlan.steps.find((step) => step.type === 'createDomainObjects')?.params).toEqual({ objects: [] })
    expect(currentPlan.steps.find((step) => step.type === 'seedDomainRows')?.params).toEqual({ rows: [] })

    const planWithoutDomainSteps = currentPlan.steps
      .filter((step) => step.type !== 'createDomainObjects' && step.type !== 'seedDomainRows')
      .map((step, index, steps) => ({
        id: step.id,
        type: step.type,
        ...(index === 0 ? {} : { dependsOn: [steps[index - 1]!.type] }),
        params: step.params
      }))

    expect(() => validateMmoommGeneratorPlan({ ...currentPlan, steps: planWithoutDomainSteps })).toThrow(/canonical order/u)
  })

  it('validates generic domain row scalar types, declared refs and earlier row order in plans', () => {
    const input = createInput()
    const domainData = {
      objects: [
        {
          codename: 'GameWorld',
          name: { en: 'Game World', ru: 'Игровой мир' },
          components: [
            { codename: 'Code', dataType: 'STRING' as const, required: true },
            { codename: 'IsDefault', dataType: 'BOOLEAN' as const, required: true }
          ]
        },
        {
          codename: 'FlightGate',
          name: { en: 'Flight Gate', ru: 'Прыжковые врата' },
          components: [
            {
              codename: 'WorldId',
              dataType: 'REF' as const,
              required: true,
              ref: { kind: 'object' as const, codename: 'GameWorld' }
            }
          ]
        }
      ],
      rows: [
        { objectCodename: 'GameWorld', key: 'sol', data: { Code: 'SOL', IsDefault: true } },
        {
          objectCodename: 'FlightGate',
          key: 'sol-gate',
          data: { WorldId: { $objectRef: { objectCodename: 'GameWorld', key: 'sol' } } }
        }
      ]
    }

    const plan = buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData } })
    expect(validateMmoommGeneratorPlan(plan).steps).toHaveLength(MMOOMM_GENERATOR_STEP_TYPES.length)

    const invalidScalar = {
      ...domainData,
      rows: [{ ...domainData.rows[0]!, data: { Code: 42, IsDefault: true } }, domainData.rows[1]!]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: invalidScalar } })).toThrow(
      /Seed value does not match/u
    )

    const invalidReference = {
      ...domainData,
      rows: [
        domainData.rows[0]!,
        {
          ...domainData.rows[1]!,
          data: { WorldId: { $objectRef: { objectCodename: 'FlightGate', key: 'sol-gate' } } }
        }
      ]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: invalidReference } })).toThrow(
      /Seed value does not match/u
    )

    const futureReferenceData = { ...domainData, rows: [...domainData.rows].reverse() }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: futureReferenceData } })).toThrow(
      /earlier seed row/u
    )

    const tamperedPlan = {
      ...plan,
      steps: plan.steps.map((step) => (step.type === 'seedDomainRows' ? { ...step, params: { rows: invalidScalar.rows } } : step))
    }
    expect(() => validateMmoommGeneratorPlan(tamperedPlan)).toThrow(/Seed value does not match/u)
  })

  it('enforces seeded number precision and calendar-valid dates', () => {
    const input = createInput()
    const domainData = {
      objects: [
        {
          codename: 'NumericProbe',
          name,
          components: [
            { codename: 'PrecisionOnly', dataType: 'NUMBER' as const, precision: 3 },
            { codename: 'FixedPoint', dataType: 'NUMBER' as const, precision: 5, scale: 2 },
            { codename: 'ObservedAt', dataType: 'DATE' as const }
          ]
        }
      ],
      rows: [
        {
          objectCodename: 'NumericProbe',
          key: 'valid',
          data: { PrecisionOnly: 999, FixedPoint: 999.99, ObservedAt: '2024-02-29T12:00:00Z' }
        }
      ]
    }

    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData } })).not.toThrow()

    const overPrecision = {
      ...domainData,
      rows: [{ ...domainData.rows[0]!, data: { ...domainData.rows[0]!.data, PrecisionOnly: 1000 } }]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: overPrecision } })).toThrow(
      /declared precision/u
    )

    const overIntegerCapacity = {
      ...domainData,
      rows: [{ ...domainData.rows[0]!, data: { ...domainData.rows[0]!.data, FixedPoint: 1000 } }]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: overIntegerCapacity } })).toThrow(
      /declared precision/u
    )

    const impossibleLeapDay = {
      ...domainData,
      rows: [{ ...domainData.rows[0]!, data: { ...domainData.rows[0]!.data, ObservedAt: '2023-02-29' } }]
    }
    expect(() => buildMmoommGeneratorPlan({ ...input, definition: { ...input.definition, domainData: impossibleLeapDay } })).toThrow(
      /Seed value does not match/u
    )
  })

  it('accepts references to keyed rows seeded by prior steps and rejects missing targets', () => {
    const input = createInput()
    const domainData = {
      objects: [
        {
          codename: 'StarterEquipment',
          name,
          components: [
            {
              codename: 'ItemId',
              dataType: 'REF' as const,
              required: true,
              ref: { kind: 'object' as const, codename: 'CatalogItem' }
            }
          ]
        }
      ],
      rows: [
        {
          objectCodename: 'StarterEquipment',
          key: 'starter',
          data: { ItemId: { $objectRef: { objectCodename: 'CatalogItem', key: 'ore' } } }
        }
      ]
    }
    const definition = {
      ...input.definition,
      economy: {
        ...input.definition.economy,
        objects: [{ codename: 'CatalogItem' }],
        seedRows: [{ objectCodename: 'CatalogItem', key: 'ore', data: { Code: 'ORE' } }]
      },
      domainData
    }

    const plan = buildMmoommGeneratorPlan({ ...input, definition })
    expect(validateMmoommGeneratorPlan(plan).steps).toHaveLength(MMOOMM_GENERATOR_STEP_TYPES.length)

    const missingEarlierRow = {
      ...plan,
      steps: plan.steps.map((step) => (step.type === 'seedEconomyRows' ? { ...step, params: { rows: [] } } : step))
    }
    expect(() => validateMmoommGeneratorPlan(missingEarlierRow)).toThrow(/earlier seed row/u)
  })

  it('embeds script and module source text with inventory hashes', () => {
    const plan = buildMmoommGeneratorPlan(createInput())
    const scripts = plan.steps.find((step) => step.type === 'authorScripts')?.params as unknown as MmoommAuthorScriptsParams
    const modules = plan.steps.find((step) => step.type === 'createRuntimeModules')?.params as unknown as MmoommCreateRuntimeModulesParams
    expect(scripts.scripts).toHaveLength(3)
    expect(scripts.scripts[0]?.source.text).toContain('class FlightControl extends Script')
    expect(scripts.scripts.every((script) => hash(script.source.text) === script.source.sha256)).toBe(true)
    expect(modules.modules.map((module) => module.codename)).toEqual(['fixed-tick-flight-runtime'])
    expect(modules.modules[0]).not.toHaveProperty('file')
    expect(modules.modules[0]?.source.text).toContain('class FixedTickFlightRuntime')
    expect(hash(modules.modules[0]?.source.text ?? '')).toBe(modules.modules[0]?.source.sha256)
    const posting = plan.steps.find((step) => step.type === 'createEconomyPostingModule')?.params as {
      source: { text: string; sha256: string }
    }
    expect(posting.source.text).toContain('class MmoommEconomyPostingModule')
    expect(hash(posting.source.text)).toBe(posting.source.sha256)
  })

  it('fails closed on missing or mismatched embedded sources and invalid step order', () => {
    const input = createInput()
    expect(() => buildMmoommGeneratorPlan({ ...input, sources: input.sources.slice(1) })).toThrow(/every inventory file exactly once/u)
    expect(() =>
      buildMmoommGeneratorPlan({
        ...input,
        sources: input.sources.map((source, index) => (index === 0 ? { ...source, sha256: 'f'.repeat(64) } : source))
      })
    ).toThrow(/hash does not match/u)
    const plan = buildMmoommGeneratorPlan(input)
    const reordered = { ...plan, steps: [...plan.steps].reverse() }
    expect(() => validateMmoommGeneratorPlan(reordered)).toThrow(/canonical order/u)
  })

  it('rejects changed source text when its digest metadata and source revision are unchanged', () => {
    const input = createInput()
    const source = input.sources[0]!
    const tamperedSources = input.sources.map((entry) => (entry.file === source.file ? { ...entry, text: `${entry.text} ` } : entry))
    expect(tamperedSources[0]?.sha256).toBe(source.sha256)
    expect(input.sourceRevision).toBe(input.sourceBundle.provenance.sourceRevision)
    expect(() => buildMmoommGeneratorPlan({ ...input, sources: tamperedSources })).toThrow(
      /Embedded source text does not match the inventory hash/u
    )
  })

  it('resolves root-level project manifests without dropping the manifest basename', () => {
    const input = createInput()
    const baseName = (file: string) => file.slice(file.lastIndexOf('/') + 1)
    const originalManifest = JSON.parse(input.sources.find((source) => source.file === manifestFile)?.text ?? '{}') as {
      scenes: Array<{ file: string }>
      scripts: Array<{ file: string }>
      libraries: Array<{ file: string }>
    }
    const rootManifest = {
      ...originalManifest,
      scenes: originalManifest.scenes.map((scene) => ({ ...scene, file: 'scene.json' })),
      scripts: originalManifest.scripts.map((script) => ({ ...script, file: baseName(script.file) })),
      libraries: originalManifest.libraries.map((library) => ({ ...library, file: baseName(library.file) }))
    }
    const rootManifestText = JSON.stringify(rootManifest)
    const sources = input.sources.map((source) => {
      if (source.file === manifestFile) return { file: 'manifest.json', text: rootManifestText, sha256: hash(rootManifestText) }
      if (source.file === sceneFile) return { ...source, file: 'scene.json' }
      if (source.file === 'packages/authoring/projects/mmoomm-authoring/scripts/libraries/flight-math.ts') {
        return { ...source, file: 'flight-math.ts' }
      }
      if (source.file.startsWith('packages/authoring/projects/mmoomm-authoring/scripts/') && !source.file.includes('/libraries/')) {
        return { ...source, file: baseName(source.file) }
      }
      return source
    })
    const project = input.sourceBundle.projects[0]
    if (!project) throw new Error('Fixture project is missing')
    const sourceBundle = validateMmoommAuthoringBundle({
      ...input.sourceBundle,
      projects: [
        {
          ...project,
          manifestFile: 'manifest.json',
          scenes: project.scenes.map((scene) => ({ ...scene, file: 'scene.json' })),
          scripts: project.scripts.map((script) => ({ ...script, file: baseName(script.file) })),
          sourcefiles: project.sourcefiles.map((sourcefile) => ({ ...sourcefile, file: 'flight-math.ts' }))
        }
      ],
      files: sources.map(({ file, sha256 }) => ({ file, sha256 }))
    })
    const definition = {
      ...input.definition,
      projects: input.definition.projects.map((entry) => ({ ...entry, manifestFile: 'manifest.json' }))
    }
    const plan = buildMmoommGeneratorPlan({ sourceBundle, sourceRevision: input.sourceRevision, sources, definition })
    const authorScene = plan.steps.find((step) => step.type === 'authorScene')?.params as unknown as MmoommAuthorSceneParams
    expect(authorScene.scenes[0]?.source.file).toBe('scene.json')
    expect(plan.steps.find((step) => step.type === 'createProject')?.params).toMatchObject({
      projects: [{ manifest: { file: 'manifest.json' } }]
    })
  })

  it('rejects empty bundle inventories and unsafe paths or hash disagreement', () => {
    const input = createInput()
    expect(() => validateMmoommAuthoringBundle({ ...input.sourceBundle, files: [] })).toThrow(/inventory must not be empty/u)
    const unsafe = {
      ...input.sourceBundle,
      projects: [{ ...input.sourceBundle.projects[0], manifestFile: '../escape.json' }]
    }
    expect(() => validateMmoommAuthoringBundle(unsafe)).toThrow()
    const mismatch = {
      ...input.sourceBundle,
      projects: [{ ...input.sourceBundle.projects[0], scenes: [{ ...input.sourceBundle.projects[0]?.scenes[0], sha256: 'f'.repeat(64) }] }]
    }
    expect(() => validateMmoommAuthoringBundle(mismatch)).toThrow()
    expect(input.sourceBundle).toBeInstanceOf(Object)
  })

  it('rejects reserved JSON keys and non-approved compatibility lock forms', () => {
    const plan = buildMmoommGeneratorPlan(createInput())
    const unsafeParams = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>
    expect(
      mmoommGeneratorPlanSchema.safeParse({
        ...plan,
        steps: plan.steps.map((step, index) => (index === 0 ? { ...step, params: unsafeParams } : step))
      }).success
    ).toBe(false)
    expect(
      mmoommGeneratorPlanSchema.safeParse({
        ...plan,
        platformCompatibility: { ...plan.platformCompatibility, editorBuildLockHash: 'a'.repeat(64) },
        sourceBundle: {
          ...plan.sourceBundle,
          platformCompatibility: { ...plan.sourceBundle.platformCompatibility, editorBuildLockHash: 'a'.repeat(64) }
        }
      }).success
    ).toBe(false)
    expect(
      mmoommGeneratorPlanSchema.safeParse({
        ...plan,
        platformCompatibility: { ...plan.platformCompatibility, platformRevision: 'a'.repeat(64) },
        sourceBundle: {
          ...plan.sourceBundle,
          platformCompatibility: { ...plan.sourceBundle.platformCompatibility, platformRevision: 'a'.repeat(64) }
        }
      }).success
    ).toBe(false)
  })
})
