import { z } from 'zod'
import { mmoommAuthoringBundleSchema, mmoommPlatformCompatibilitySchema, mmoommRelativePathSchema, mmoommSha256Schema } from './bundle'
import type { MmoommAuthoringBundle } from './bundle'
import { validateMmoommAuthoringBundle } from './codec'

export type MmoommGeneratorJsonValue =
  | string
  | number
  | boolean
  | null
  | MmoommGeneratorJsonValue[]
  | { [key: string]: MmoommGeneratorJsonValue }

const unsafeJsonKeys = new Set(['__proto__', 'prototype', 'constructor'])

const safeJsonObjectInput = (value: unknown): unknown => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  try {
    const prototype = Object.getPrototypeOf(value)
    if (prototype !== Object.prototype && prototype !== null) return undefined
    return Object.keys(value).some((key) => unsafeJsonKeys.has(key)) ? undefined : value
  } catch {
    return undefined
  }
}

export const mmoommGeneratorJsonValueSchema: z.ZodType<MmoommGeneratorJsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(mmoommGeneratorJsonValueSchema),
    z.preprocess(safeJsonObjectInput, z.record(z.string(), mmoommGeneratorJsonValueSchema))
  ])
)

/** Bounded JSON object used by declarative step params and product definitions. */
export const mmoommGeneratorRecordSchema = z.preprocess(safeJsonObjectInput, z.record(z.string(), mmoommGeneratorJsonValueSchema))
export const mmoommLocalizedNameSchema = z.object({ en: z.string().min(1), ru: z.string().min(1) }).strict()
export const mmoommGeneratorSourceRefSchema = z.object({ file: mmoommRelativePathSchema, sha256: mmoommSha256Schema }).strict()
export const mmoommGeneratorSourcePayloadSchema = mmoommGeneratorSourceRefSchema.extend({ text: z.string().max(5 * 1024 * 1024) }).strict()

/** Canonical execution order; step ids are the corresponding type strings. */
export const MMOOMM_GENERATOR_STEP_TYPES = [
  'deleteCanonicalMmoommMetahubs',
  'createMetahub',
  'connectPackages',
  'createProject',
  'setDefaultProject',
  'authorScene',
  'createObjectCollections',
  'createMovementCommands',
  'createSimulationConstants',
  'authorWelcomePage',
  'createEconomyEnumerations',
  'createEconomyConstants',
  'createEconomyObjects',
  'configureEconomyRegisters',
  'createEconomyPostingModule',
  'configureOperationPosting',
  'addFlightStationMarketComponents',
  'seedEconomyRows',
  'createMiningEnumerationAndConstants',
  'createMiningObjects',
  'seedAsteroidRows',
  'authorScripts',
  'bindSceneScripts',
  'createRuntimeModules',
  'publishProjects',
  'createLayouts',
  'configureRuntimeLayout',
  'publishAndCreateApplication',
  'verifyRuntime',
  'exportSnapshot'
] as const

export type MmoommGeneratorStepType = (typeof MMOOMM_GENERATOR_STEP_TYPES)[number]

/** One declarative step. Params contain product identities/constants, never Platformo row ids. */
export const mmoommGeneratorStepSchema = z
  .object({
    id: z.string().min(1).max(160),
    type: z.enum(MMOOMM_GENERATOR_STEP_TYPES),
    dependsOn: z.array(z.string().min(1).max(160)).optional(),
    params: mmoommGeneratorRecordSchema
  })
  .strict()

export type MmoommGeneratorStep = z.infer<typeof mmoommGeneratorStepSchema>

/** Self-contained shadow-execution plan; this is not a Platformo snapshot envelope. */
export const mmoommGeneratorPlanSchema = z
  .object({
    schemaVersion: z.literal(1),
    product: z.literal('universo-mmoomm'),
    productVersion: z.string().min(1).max(80),
    platformCompatibility: mmoommPlatformCompatibilitySchema,
    sourceBundle: mmoommAuthoringBundleSchema,
    steps: z.array(mmoommGeneratorStepSchema)
  })
  .strict()
  .superRefine((plan, context) => {
    if (plan.productVersion !== plan.sourceBundle.productVersion) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['productVersion'],
        message: 'Plan and source bundle product versions must match'
      })
    }
    if (JSON.stringify(plan.platformCompatibility) !== JSON.stringify(plan.sourceBundle.platformCompatibility)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['platformCompatibility'],
        message: 'Plan and source bundle compatibility must match'
      })
    }
    if (plan.sourceBundle.files.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourceBundle', 'files'],
        message: 'Generator plans require a source inventory'
      })
    }
    for (const [index, project] of plan.sourceBundle.projects.entries()) {
      if (!project.manifestFile) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sourceBundle', 'projects', index, 'manifestFile'],
          message: 'Generator plan projects require manifests'
        })
      }
    }
    if (plan.steps.length !== MMOOMM_GENERATOR_STEP_TYPES.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['steps'], message: 'Plan must contain every canonical generator step' })
      return
    }
    const seen = new Set<string>()
    for (const [index, step] of plan.steps.entries()) {
      if (step.type !== MMOOMM_GENERATOR_STEP_TYPES[index] || step.id !== step.type) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['steps', index, 'id'],
          message: 'Generator steps must use canonical order and stable ids'
        })
      }
      if (seen.has(step.id)) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['steps', index, 'id'], message: 'Generator step ids must be unique' })
      }
      seen.add(step.id)
      for (const dependency of step.dependsOn ?? []) {
        if (!seen.has(dependency) || dependency === step.id) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['steps', index, 'dependsOn'],
            message: 'Step dependencies must refer to earlier steps'
          })
        }
      }
    }
  })

/** Validated product plan consumed by the Platformo shadow adapter. */
export type MmoommGeneratorPlan = z.infer<typeof mmoommGeneratorPlanSchema>

/** Product-owned project manifest; paths are relative to the manifest directory. */
export const mmoommProjectManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    projectCodename: z.string().min(1).max(160),
    name: mmoommLocalizedNameSchema,
    settings: mmoommGeneratorRecordSchema,
    scenes: z.array(
      z
        .object({
          codename: z.string().min(1).max(160),
          name: mmoommLocalizedNameSchema,
          file: mmoommRelativePathSchema,
          sha256: mmoommSha256Schema
        })
        .strict()
    ),
    scripts: z.array(
      z
        .object({
          assetId: z.string().min(1).max(160),
          file: mmoommRelativePathSchema,
          scriptName: z.string().min(1).max(160),
          sha256: mmoommSha256Schema
        })
        .strict()
    ),
    libraries: z.array(
      z
        .object({
          sourcefileId: z.string().min(1).max(160),
          file: mmoommRelativePathSchema,
          sha256: mmoommSha256Schema
        })
        .strict()
    )
  })
  .strict()

export type MmoommProjectManifest = z.infer<typeof mmoommProjectManifestSchema>

const definitionPackageSchema = z
  .object({
    label: z.string().min(1),
    packageName: z.string().min(1),
    version: z.string().min(1),
    target: z.enum(['client', 'server']).nullable(),
    upstreamVersion: z.string().min(1)
  })
  .strict()

const definitionProjectSchema = z
  .object({
    codename: z.string().min(1),
    name: mmoommLocalizedNameSchema,
    manifestFile: mmoommRelativePathSchema,
    defaultSceneCodename: z.string().min(1)
  })
  .strict()

const definitionModuleSchema = z
  .object({
    codename: z.string().min(1),
    name: mmoommLocalizedNameSchema,
    role: z.enum(['library', 'module']),
    scope: z.enum(['general', 'metahub']),
    capabilities: z.array(z.string().min(1)),
    file: mmoommRelativePathSchema
  })
  .strict()

export const mmoommGeneratorDefinitionSchema = z
  .object({
    metahub: z
      .object({
        name: mmoommLocalizedNameSchema,
        description: mmoommLocalizedNameSchema,
        codename: z.string().min(1),
        template: z.literal('playcanvas')
      })
      .strict(),
    packages: z.array(definitionPackageSchema),
    projects: z.array(definitionProjectSchema),
    runtimeModules: z.array(definitionModuleSchema),
    defaultProjectCodename: z.string().min(1),
    objectCollections: z.array(mmoommGeneratorRecordSchema),
    movementCommands: mmoommGeneratorRecordSchema,
    simulationConstants: mmoommGeneratorRecordSchema,
    welcomePage: mmoommGeneratorRecordSchema,
    economy: mmoommGeneratorRecordSchema,
    mining: mmoommGeneratorRecordSchema,
    layouts: mmoommGeneratorRecordSchema,
    publication: mmoommGeneratorRecordSchema,
    application: mmoommGeneratorRecordSchema,
    verification: mmoommGeneratorRecordSchema
  })
  .strict()

export type MmoommGeneratorDefinition = z.infer<typeof mmoommGeneratorDefinitionSchema>

export const mmoommGeneratorSourceSchema = mmoommGeneratorSourcePayloadSchema

export const buildMmoommGeneratorPlanInputSchema = z
  .object({
    sourceBundle: mmoommAuthoringBundleSchema,
    sourceRevision: mmoommSha256Schema,
    sources: z.array(mmoommGeneratorSourceSchema),
    definition: mmoommGeneratorDefinitionSchema
  })
  .strict()

export type BuildMmoommGeneratorPlanInput = z.input<typeof buildMmoommGeneratorPlanInputSchema>

export type MmoommAuthorSceneParams = {
  scenes: Array<{
    projectCodename: string
    codename: string
    name: { en: string; ru: string }
    payloadSchemaVersion: '1'
    source: { file: string; sha256: string }
    payload: Record<string, unknown>
  }>
}

/** CLI-enriched authorScene params consumed by the self-contained shadow plan. */
export type MmoommSelfContainedAuthorSceneParams = {
  scenes: Array<MmoommAuthorSceneParams['scenes'][number] & { payloadSha256: string }>
}

export type MmoommAuthorScriptsParams = {
  projectCodename: string
  scripts: Array<{ assetId: string; scriptName: string; source: { file: string; sha256: string; text: string } }>
}

export type MmoommBindSceneScriptsParams = {
  projectCodename: string
  sceneCodename: string
  bindings: Array<{
    sceneEntityStableId: string
    scriptName: string
    attributeValues: Record<string, unknown>
    sortOrder: number
    enabled: boolean
  }>
}

export type MmoommCreateRuntimeModulesParams = {
  modules: Array<{
    codename: string
    name: { en: string; ru: string }
    role: 'library' | 'module'
    scope: 'general' | 'metahub'
    capabilities: string[]
    source: { file: string; sha256: string; text: string }
  }>
}

export type MmoommCreateEconomyPostingModuleParams = {
  codename: string
  name: { en: string; ru: string }
  role: 'module'
  scope: 'metahub'
  capabilities: string[]
  attachedToObjectCodename: string
  source: { file: string; sha256: string; text: string }
}

export type MmoommCreateLayoutsParams = {
  baseLayout: { key: 'default'; name: { en: string; ru: string }; isDefault: true }
  scopedLayouts: Array<{
    key: string
    name: { en: string; ru: string }
    scopeObjectCodename: string
    behaviorConfig: { objectBehavior: { showCreateButton: false } }
  }>
}

export type MmoommConfigureRuntimeLayoutParams = {
  baseLayoutKey: 'default'
  welcome: Record<string, unknown>
  widgets: Array<{
    layoutKey: string
    widgetKey: string
    title: { en: string; ru: string }
    projectCodename: string
    sceneCodename: string
    realtimeServerModuleCodename?: string
  }>
}

export type MmoommPublishAndCreateApplicationParams = {
  publication: { key: string; name: { en: string; ru: string } }
  application: { key: string; name: { en: string; ru: string } }
  createConnectorSchema: true
}

export type MmoommExportSnapshotParams = {
  format: 'platformo-shadow-export-v1'
  include: ['metahub', 'snapshot']
  snapshotOwner: 'platformo'
}

const compareCodeUnits = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0)
const posixDirname = (file: string): string => {
  const separator = file.lastIndexOf('/')
  return separator < 0 ? '' : file.slice(0, separator)
}

const joinPosix = (directory: string, file: string): string => {
  const normalizedFile = file.replace(/^\/+/u, '')
  return directory ? `${directory.replace(/\/+$/u, '')}/${normalizedFile}` : normalizedFile
}

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

const requireRecord = (value: unknown, label: string): Record<string, unknown> => {
  if (!isRecord(value)) throw new Error(`${label} must be an object`)
  return value
}

const requireArray = (value: unknown, label: string): unknown[] => {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`)
  return value
}

const requireString = (value: unknown, label: string): string => {
  if (typeof value !== 'string' || value.length === 0) throw new Error(`${label} must be a non-empty string`)
  return value
}

const canonicalBundle = (bundle: MmoommAuthoringBundle): MmoommAuthoringBundle =>
  validateMmoommAuthoringBundle({
    ...bundle,
    files: [...bundle.files].sort((left, right) => compareCodeUnits(left.file, right.file)),
    projects: [...bundle.projects]
      .sort((left, right) => compareCodeUnits(left.codename, right.codename))
      .map((project) => ({
        ...project,
        scenes: [...project.scenes].sort((left, right) => compareCodeUnits(left.codename, right.codename)),
        scripts: [...project.scripts].sort((left, right) => compareCodeUnits(left.assetId, right.assetId)),
        sourcefiles: [...project.sourcefiles].sort((left, right) => compareCodeUnits(left.sourcefileId, right.sourcefileId)),
        assets: [...project.assets].sort((left, right) => compareCodeUnits(left.assetId, right.assetId))
      })),
    modules: [...bundle.modules].sort((left, right) => compareCodeUnits(left.codename, right.codename))
  })

const sceneBasePayload = (payload: Record<string, unknown>): Record<string, unknown> => {
  const entities = requireArray(payload.entities, 'Scene entities')
  return {
    ...payload,
    entities: entities.map((entry) => {
      const entity = requireRecord(entry, 'Scene entity')
      const components = requireRecord(entity.components, 'Scene entity components')
      const baseComponents = Object.fromEntries(Object.entries(components).filter(([key]) => key !== 'script'))
      return { ...entity, components: baseComponents }
    })
  }
}

type SceneBinding = {
  sceneEntityStableId: string
  scriptName: string
  attributeValues: Record<string, unknown>
  sortOrder: number
  enabled: boolean
}

const readSceneBindings = (payload: Record<string, unknown>): SceneBinding[] => {
  const bindings: SceneBinding[] = []
  for (const entry of requireArray(payload.entities, 'Scene entities')) {
    const entity = requireRecord(entry, 'Scene entity')
    const components = requireRecord(entity.components, 'Scene entity components')
    if (!('script' in components)) continue
    const scriptComponent = requireRecord(components.script, 'Native script component')
    const order = requireArray(scriptComponent.order, 'Native script order').map((value) => requireString(value, 'Native script name'))
    const scripts = requireRecord(scriptComponent.scripts, 'Native scripts')
    if (new Set(order).size !== order.length || order.length !== Object.keys(scripts).length) {
      throw new Error('Native script order must list every script exactly once')
    }
    for (const scriptName of order) {
      const script = requireRecord(scripts[scriptName], `Native script ${scriptName}`)
      if (typeof script.enabled !== 'boolean') throw new Error(`Native script ${scriptName} must declare enabled`)
      bindings.push({
        sceneEntityStableId: requireString(entity.id, 'Scene entity id'),
        scriptName,
        attributeValues: requireRecord(script.attributes, `Native script ${scriptName} attributes`),
        sortOrder: bindings.length,
        enabled: script.enabled
      })
    }
  }
  return bindings
}

/** Builds a self-contained declarative plan; it performs no I/O and imports no Node or Platformo APIs. */
export const buildMmoommGeneratorPlan = (input: BuildMmoommGeneratorPlanInput): MmoommGeneratorPlan => {
  const parsedInput = buildMmoommGeneratorPlanInputSchema.parse(input)
  const bundle = canonicalBundle(parsedInput.sourceBundle)
  if (bundle.provenance.sourceRevision !== parsedInput.sourceRevision) {
    throw new Error('sourceRevision must match sourceBundle.provenance.sourceRevision')
  }
  const inventory = new Map(bundle.files.map((entry) => [entry.file, entry]))
  const sourceByFile = new Map(parsedInput.sources.map((entry) => [entry.file, entry]))
  if (sourceByFile.size !== parsedInput.sources.length || inventory.size !== sourceByFile.size) {
    throw new Error('Embedded sources must contain every inventory file exactly once')
  }
  for (const [file, source] of sourceByFile) {
    if (inventory.get(file)?.sha256 !== source.sha256) {
      throw new Error(`Embedded source hash does not match the inventory: ${file}`)
    }
  }
  const sourcePayload = (file: string): { file: string; sha256: string; text: string } => {
    const source = sourceByFile.get(file)
    const reference = inventory.get(file)
    if (!source || !reference) throw new Error(`Missing embedded source: ${file}`)
    return { file, sha256: reference.sha256, text: source.text }
  }
  const readJson = (file: string): unknown => {
    try {
      return JSON.parse(sourcePayload(file).text)
    } catch (error) {
      throw new Error(`Invalid JSON source ${file}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const definition = parsedInput.definition
  const projectInputs = definition.projects.map((project) => {
    const bundledProject = bundle.projects.find((candidate) => candidate.codename === project.codename)
    if (!bundledProject?.manifestFile || bundledProject.manifestFile !== project.manifestFile) {
      throw new Error(`Project definition has no matching source bundle project: ${project.codename}`)
    }
    const manifest = mmoommProjectManifestSchema.parse(readJson(project.manifestFile))
    if (manifest.projectCodename !== project.codename || JSON.stringify(manifest.name) !== JSON.stringify(project.name)) {
      throw new Error(`Project manifest identity does not match the product definition: ${project.codename}`)
    }
    return { project, bundledProject, manifest }
  })
  if (new Set(projectInputs.map((entry) => entry.project.codename)).size !== projectInputs.length) {
    throw new Error('Project definitions must be unique')
  }
  if (!projectInputs.some((entry) => entry.project.codename === definition.defaultProjectCodename)) {
    throw new Error('Default project is not defined')
  }

  const scenes = projectInputs.flatMap(({ project, bundledProject, manifest }) => {
    if (manifest.scenes.length === 0) throw new Error(`Project ${project.codename} must declare a scene`)
    return manifest.scenes.map((scene) => {
      const bundledScene = bundledProject.scenes.find((candidate) => candidate.codename === scene.codename)
      const sceneFile = joinPosix(posixDirname(project.manifestFile), scene.file)
      if (!bundledScene || bundledScene.file !== sceneFile || bundledScene.sha256 !== scene.sha256) {
        throw new Error(`Scene manifest does not match the source bundle: ${sceneFile}`)
      }
      const payload = requireRecord(readJson(sceneFile), `Scene payload ${sceneFile}`)
      if (project.codename !== definition.defaultProjectCodename && readSceneBindings(payload).length > 0) {
        throw new Error(`Non-authoring project scene must not contain native script bindings: ${sceneFile}`)
      }
      return {
        projectCodename: project.codename,
        codename: scene.codename,
        name: scene.name,
        payloadSchemaVersion: '1' as const,
        source: { file: sceneFile, sha256: scene.sha256 },
        payload: sceneBasePayload(payload)
      }
    })
  })

  const authoringProject = projectInputs.find((entry) => entry.project.codename === definition.defaultProjectCodename)
  if (!authoringProject) throw new Error('Authoring project is missing')
  const scripts = authoringProject.bundledProject.scripts.map((script) => ({
    assetId: script.assetId,
    scriptName: script.scriptName,
    source: sourcePayload(script.file)
  }))
  const authoringScene = authoringProject.manifest.scenes.find((scene) => scene.codename === authoringProject.project.defaultSceneCodename)
  if (!authoringScene) throw new Error('Authoring default scene is missing')
  const authoringSceneFile = joinPosix(posixDirname(authoringProject.project.manifestFile), authoringScene.file)
  const canonicalAuthoringPayload = requireRecord(readJson(authoringSceneFile), 'Authoring scene payload')
  const bindings = readSceneBindings(canonicalAuthoringPayload)
  if (bindings.length === 0) throw new Error('Authoring scene must declare canonical native script bindings')
  for (const binding of bindings) {
    if (!scripts.some((script) => script.scriptName === binding.scriptName)) {
      throw new Error(`Native scene binding references an unknown script: ${binding.scriptName}`)
    }
  }
  for (const script of scripts) {
    if (!bindings.some((binding) => binding.scriptName === script.scriptName)) {
      throw new Error(`Authoring script has no canonical native scene binding: ${script.scriptName}`)
    }
  }

  const layouts = requireRecord(definition.layouts, 'Layouts')
  const economy = requireRecord(definition.economy, 'Economy')
  const mining = requireRecord(definition.mining, 'Mining')
  const operationBehavior = requireRecord(economy.operationBehavior, 'Operation behavior')
  const postingModuleCodename = requireString(operationBehavior.moduleCodename, 'Posting module codename')
  const runtimeModules = definition.runtimeModules.map(({ file, ...module }) => ({ ...module, source: sourcePayload(file) }))
  const postingModule = runtimeModules.find((module) => module.codename === postingModuleCodename)
  if (!postingModule) throw new Error('Economy posting module source is missing')
  const stepsWithoutDependencies: Array<{ type: MmoommGeneratorStepType; params: Record<string, unknown> }> = [
    { type: 'deleteCanonicalMmoommMetahubs', params: { codenames: [definition.metahub.codename], names: [definition.metahub.name] } },
    { type: 'createMetahub', params: { ...definition.metahub } },
    { type: 'connectPackages', params: { packages: definition.packages } },
    {
      type: 'createProject',
      params: {
        projects: projectInputs.map(({ project, bundledProject }) => ({
          codename: project.codename,
          name: project.name,
          manifest: {
            file: bundledProject.manifestFile as string,
            sha256: inventory.get(bundledProject.manifestFile as string)?.sha256 as string
          }
        }))
      }
    },
    { type: 'setDefaultProject', params: { projectCodename: definition.defaultProjectCodename } },
    { type: 'authorScene', params: { scenes } },
    { type: 'createObjectCollections', params: { objects: definition.objectCollections } },
    { type: 'createMovementCommands', params: { ...definition.movementCommands } },
    { type: 'createSimulationConstants', params: { ...definition.simulationConstants } },
    { type: 'authorWelcomePage', params: { ...definition.welcomePage } },
    { type: 'createEconomyEnumerations', params: { enumerations: economy.enumerations } },
    { type: 'createEconomyConstants', params: { constants: economy.constants } },
    { type: 'createEconomyObjects', params: { objects: economy.objects } },
    { type: 'configureEconomyRegisters', params: { registers: economy.ledgers } },
    {
      type: 'createEconomyPostingModule',
      params: {
        codename: postingModule.codename,
        name: postingModule.name,
        role: postingModule.role,
        scope: postingModule.scope,
        capabilities: postingModule.capabilities,
        attachedToObjectCodename: operationBehavior.objectCodename,
        source: postingModule.source
      }
    },
    { type: 'configureOperationPosting', params: { behavior: economy.operationBehavior } },
    {
      type: 'addFlightStationMarketComponents',
      params: { objectCodename: 'FlightStation', components: economy.flightStationMarketComponents }
    },
    { type: 'seedEconomyRows', params: { rows: economy.seedRows } },
    {
      type: 'createMiningEnumerationAndConstants',
      params: { enumeration: mining.enumeration, constants: mining.constants }
    },
    { type: 'createMiningObjects', params: { object: mining.object } },
    {
      type: 'seedAsteroidRows',
      params: { objectCodename: (mining.object as Record<string, unknown>).codename, rows: mining.seedRows }
    },
    {
      type: 'authorScripts',
      params: { projectCodename: authoringProject.project.codename, scripts }
    },
    {
      type: 'bindSceneScripts',
      params: {
        projectCodename: authoringProject.project.codename,
        sceneCodename: authoringScene.codename,
        bindings
      }
    },
    {
      type: 'createRuntimeModules',
      params: { modules: runtimeModules.filter((module) => module.codename !== postingModuleCodename) }
    },
    { type: 'publishProjects', params: { projectCodenames: projectInputs.map((entry) => entry.project.codename) } },
    { type: 'createLayouts', params: { baseLayout: layouts.baseLayout, scopedLayouts: layouts.scopedLayouts } },
    {
      type: 'configureRuntimeLayout',
      params: { baseLayoutKey: (layouts.baseLayout as Record<string, unknown>).key, welcome: layouts.welcome, widgets: layouts.widgets }
    },
    {
      type: 'publishAndCreateApplication',
      params: { publication: definition.publication, application: definition.application, createConnectorSchema: true }
    },
    {
      type: 'verifyRuntime',
      params: {
        ...definition.verification,
        projects: projectInputs.map(({ project, manifest }) => ({
          projectCodename: project.codename,
          expectedScriptNames: manifest.scripts.map((script) => script.scriptName),
          expectNoScripts: manifest.scripts.length === 0
        }))
      }
    },
    {
      type: 'exportSnapshot',
      params: {
        format: 'platformo-shadow-export-v1',
        include: ['metahub', 'snapshot'],
        snapshotOwner: 'platformo'
      }
    }
  ]

  const steps = stepsWithoutDependencies.map((step, index) => ({
    id: step.type,
    type: step.type,
    ...(index > 0 ? { dependsOn: [stepsWithoutDependencies[index - 1]?.type as string] } : {}),
    params: step.params
  }))

  return mmoommGeneratorPlanSchema.parse({
    schemaVersion: 1,
    product: 'universo-mmoomm',
    productVersion: bundle.productVersion,
    platformCompatibility: bundle.platformCompatibility,
    sourceBundle: bundle,
    steps
  })
}

/** Parses unknown input and throws a Zod error when the plan contract is invalid. */
export const validateMmoommGeneratorPlan = (value: unknown): MmoommGeneratorPlan => mmoommGeneratorPlanSchema.parse(value)
