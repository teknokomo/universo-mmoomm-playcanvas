"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMmoommGeneratorPlan = exports.buildMmoommGeneratorPlan = exports.buildMmoommGeneratorPlanInputSchema = exports.mmoommGeneratorSourceSchema = exports.mmoommGeneratorDefinitionSchema = exports.mmoommProjectManifestSchema = exports.mmoommGeneratorPlanSchema = exports.mmoommGeneratorStepSchema = exports.MMOOMM_GENERATOR_STEP_TYPES = exports.mmoommGeneratorSourcePayloadSchema = exports.mmoommGeneratorSourceRefSchema = exports.mmoommLocalizedNameSchema = exports.mmoommGeneratorRecordSchema = exports.mmoommGeneratorJsonValueSchema = void 0;
const zod_1 = require("zod");
const bundle_1 = require("./bundle");
const codec_1 = require("./codec");
const unsafeJsonKeys = new Set(['__proto__', 'prototype', 'constructor']);
const safeJsonObjectInput = (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        return value;
    try {
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null)
            return undefined;
        return Object.keys(value).some((key) => unsafeJsonKeys.has(key)) ? undefined : value;
    }
    catch {
        return undefined;
    }
};
exports.mmoommGeneratorJsonValueSchema = zod_1.z.lazy(() => zod_1.z.union([
    zod_1.z.string(),
    zod_1.z.number().finite(),
    zod_1.z.boolean(),
    zod_1.z.null(),
    zod_1.z.array(exports.mmoommGeneratorJsonValueSchema),
    zod_1.z.preprocess(safeJsonObjectInput, zod_1.z.record(zod_1.z.string(), exports.mmoommGeneratorJsonValueSchema))
]));
/** Bounded JSON object used by declarative step params and product definitions. */
exports.mmoommGeneratorRecordSchema = zod_1.z.preprocess(safeJsonObjectInput, zod_1.z.record(zod_1.z.string(), exports.mmoommGeneratorJsonValueSchema));
exports.mmoommLocalizedNameSchema = zod_1.z.object({ en: zod_1.z.string().min(1), ru: zod_1.z.string().min(1) }).strict();
exports.mmoommGeneratorSourceRefSchema = zod_1.z.object({ file: bundle_1.mmoommRelativePathSchema, sha256: bundle_1.mmoommSha256Schema }).strict();
exports.mmoommGeneratorSourcePayloadSchema = exports.mmoommGeneratorSourceRefSchema.extend({ text: zod_1.z.string().max(5 * 1024 * 1024) }).strict();
/** Canonical execution order; step ids are the corresponding type strings. */
exports.MMOOMM_GENERATOR_STEP_TYPES = [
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
];
/** One declarative step. Params contain product identities/constants, never Platformo row ids. */
exports.mmoommGeneratorStepSchema = zod_1.z
    .object({
    id: zod_1.z.string().min(1).max(160),
    type: zod_1.z.enum(exports.MMOOMM_GENERATOR_STEP_TYPES),
    dependsOn: zod_1.z.array(zod_1.z.string().min(1).max(160)).optional(),
    params: exports.mmoommGeneratorRecordSchema
})
    .strict();
/** Self-contained shadow-execution plan; this is not a Platformo snapshot envelope. */
exports.mmoommGeneratorPlanSchema = zod_1.z
    .object({
    schemaVersion: zod_1.z.literal(1),
    product: zod_1.z.literal('universo-mmoomm'),
    productVersion: zod_1.z.string().min(1).max(80),
    platformCompatibility: bundle_1.mmoommPlatformCompatibilitySchema,
    sourceBundle: bundle_1.mmoommAuthoringBundleSchema,
    steps: zod_1.z.array(exports.mmoommGeneratorStepSchema)
})
    .strict()
    .superRefine((plan, context) => {
    if (plan.productVersion !== plan.sourceBundle.productVersion) {
        context.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['productVersion'],
            message: 'Plan and source bundle product versions must match'
        });
    }
    if (JSON.stringify(plan.platformCompatibility) !== JSON.stringify(plan.sourceBundle.platformCompatibility)) {
        context.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['platformCompatibility'],
            message: 'Plan and source bundle compatibility must match'
        });
    }
    if (plan.sourceBundle.files.length === 0) {
        context.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['sourceBundle', 'files'],
            message: 'Generator plans require a source inventory'
        });
    }
    for (const [index, project] of plan.sourceBundle.projects.entries()) {
        if (!project.manifestFile) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['sourceBundle', 'projects', index, 'manifestFile'],
                message: 'Generator plan projects require manifests'
            });
        }
    }
    if (plan.steps.length !== exports.MMOOMM_GENERATOR_STEP_TYPES.length) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['steps'], message: 'Plan must contain every canonical generator step' });
        return;
    }
    const seen = new Set();
    for (const [index, step] of plan.steps.entries()) {
        if (step.type !== exports.MMOOMM_GENERATOR_STEP_TYPES[index] || step.id !== step.type) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['steps', index, 'id'],
                message: 'Generator steps must use canonical order and stable ids'
            });
        }
        if (seen.has(step.id)) {
            context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['steps', index, 'id'], message: 'Generator step ids must be unique' });
        }
        seen.add(step.id);
        for (const dependency of step.dependsOn ?? []) {
            if (!seen.has(dependency) || dependency === step.id) {
                context.addIssue({
                    code: zod_1.z.ZodIssueCode.custom,
                    path: ['steps', index, 'dependsOn'],
                    message: 'Step dependencies must refer to earlier steps'
                });
            }
        }
    }
});
/** Product-owned project manifest; paths are relative to the manifest directory. */
exports.mmoommProjectManifestSchema = zod_1.z
    .object({
    schemaVersion: zod_1.z.literal(1),
    projectCodename: zod_1.z.string().min(1).max(160),
    name: exports.mmoommLocalizedNameSchema,
    settings: exports.mmoommGeneratorRecordSchema,
    scenes: zod_1.z.array(zod_1.z
        .object({
        codename: zod_1.z.string().min(1).max(160),
        name: exports.mmoommLocalizedNameSchema,
        file: bundle_1.mmoommRelativePathSchema,
        sha256: bundle_1.mmoommSha256Schema
    })
        .strict()),
    scripts: zod_1.z.array(zod_1.z
        .object({
        assetId: zod_1.z.string().min(1).max(160),
        file: bundle_1.mmoommRelativePathSchema,
        scriptName: zod_1.z.string().min(1).max(160),
        sha256: bundle_1.mmoommSha256Schema
    })
        .strict()),
    libraries: zod_1.z.array(zod_1.z
        .object({
        sourcefileId: zod_1.z.string().min(1).max(160),
        file: bundle_1.mmoommRelativePathSchema,
        sha256: bundle_1.mmoommSha256Schema
    })
        .strict())
})
    .strict();
const definitionPackageSchema = zod_1.z
    .object({
    label: zod_1.z.string().min(1),
    packageName: zod_1.z.string().min(1),
    version: zod_1.z.string().min(1),
    target: zod_1.z.enum(['client', 'server']).nullable(),
    upstreamVersion: zod_1.z.string().min(1)
})
    .strict();
const definitionProjectSchema = zod_1.z
    .object({
    codename: zod_1.z.string().min(1),
    name: exports.mmoommLocalizedNameSchema,
    manifestFile: bundle_1.mmoommRelativePathSchema,
    defaultSceneCodename: zod_1.z.string().min(1)
})
    .strict();
const definitionModuleSchema = zod_1.z
    .object({
    codename: zod_1.z.string().min(1),
    name: exports.mmoommLocalizedNameSchema,
    role: zod_1.z.enum(['library', 'module']),
    scope: zod_1.z.enum(['general', 'metahub']),
    capabilities: zod_1.z.array(zod_1.z.string().min(1)),
    file: bundle_1.mmoommRelativePathSchema
})
    .strict();
exports.mmoommGeneratorDefinitionSchema = zod_1.z
    .object({
    metahub: zod_1.z
        .object({
        name: exports.mmoommLocalizedNameSchema,
        description: exports.mmoommLocalizedNameSchema,
        codename: zod_1.z.string().min(1),
        template: zod_1.z.literal('playcanvas')
    })
        .strict(),
    packages: zod_1.z.array(definitionPackageSchema),
    projects: zod_1.z.array(definitionProjectSchema),
    runtimeModules: zod_1.z.array(definitionModuleSchema),
    defaultProjectCodename: zod_1.z.string().min(1),
    objectCollections: zod_1.z.array(exports.mmoommGeneratorRecordSchema),
    movementCommands: exports.mmoommGeneratorRecordSchema,
    simulationConstants: exports.mmoommGeneratorRecordSchema,
    welcomePage: exports.mmoommGeneratorRecordSchema,
    economy: exports.mmoommGeneratorRecordSchema,
    mining: exports.mmoommGeneratorRecordSchema,
    layouts: exports.mmoommGeneratorRecordSchema,
    publication: exports.mmoommGeneratorRecordSchema,
    application: exports.mmoommGeneratorRecordSchema,
    verification: exports.mmoommGeneratorRecordSchema
})
    .strict();
exports.mmoommGeneratorSourceSchema = exports.mmoommGeneratorSourcePayloadSchema;
exports.buildMmoommGeneratorPlanInputSchema = zod_1.z
    .object({
    sourceBundle: bundle_1.mmoommAuthoringBundleSchema,
    sourceRevision: bundle_1.mmoommSha256Schema,
    sources: zod_1.z.array(exports.mmoommGeneratorSourceSchema),
    definition: exports.mmoommGeneratorDefinitionSchema
})
    .strict();
const compareCodeUnits = (left, right) => (left < right ? -1 : left > right ? 1 : 0);
const posixDirname = (file) => {
    const separator = file.lastIndexOf('/');
    return separator < 0 ? '' : file.slice(0, separator);
};
const joinPosix = (directory, file) => {
    const normalizedFile = file.replace(/^\/+/u, '');
    return directory ? `${directory.replace(/\/+$/u, '')}/${normalizedFile}` : normalizedFile;
};
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const requireRecord = (value, label) => {
    if (!isRecord(value))
        throw new Error(`${label} must be an object`);
    return value;
};
const requireArray = (value, label) => {
    if (!Array.isArray(value))
        throw new Error(`${label} must be an array`);
    return value;
};
const requireString = (value, label) => {
    if (typeof value !== 'string' || value.length === 0)
        throw new Error(`${label} must be a non-empty string`);
    return value;
};
const canonicalBundle = (bundle) => (0, codec_1.validateMmoommAuthoringBundle)({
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
});
const sceneBasePayload = (payload) => {
    const entities = requireArray(payload.entities, 'Scene entities');
    return {
        ...payload,
        entities: entities.map((entry) => {
            const entity = requireRecord(entry, 'Scene entity');
            const components = requireRecord(entity.components, 'Scene entity components');
            const baseComponents = Object.fromEntries(Object.entries(components).filter(([key]) => key !== 'script'));
            return { ...entity, components: baseComponents };
        })
    };
};
const readSceneBindings = (payload) => {
    const bindings = [];
    for (const entry of requireArray(payload.entities, 'Scene entities')) {
        const entity = requireRecord(entry, 'Scene entity');
        const components = requireRecord(entity.components, 'Scene entity components');
        if (!('script' in components))
            continue;
        const scriptComponent = requireRecord(components.script, 'Native script component');
        const order = requireArray(scriptComponent.order, 'Native script order').map((value) => requireString(value, 'Native script name'));
        const scripts = requireRecord(scriptComponent.scripts, 'Native scripts');
        if (new Set(order).size !== order.length || order.length !== Object.keys(scripts).length) {
            throw new Error('Native script order must list every script exactly once');
        }
        for (const scriptName of order) {
            const script = requireRecord(scripts[scriptName], `Native script ${scriptName}`);
            if (typeof script.enabled !== 'boolean')
                throw new Error(`Native script ${scriptName} must declare enabled`);
            bindings.push({
                sceneEntityStableId: requireString(entity.id, 'Scene entity id'),
                scriptName,
                attributeValues: requireRecord(script.attributes, `Native script ${scriptName} attributes`),
                sortOrder: bindings.length,
                enabled: script.enabled
            });
        }
    }
    return bindings;
};
/** Builds a self-contained declarative plan; it performs no I/O and imports no Node or Platformo APIs. */
const buildMmoommGeneratorPlan = (input) => {
    const parsedInput = exports.buildMmoommGeneratorPlanInputSchema.parse(input);
    const bundle = canonicalBundle(parsedInput.sourceBundle);
    if (bundle.provenance.sourceRevision !== parsedInput.sourceRevision) {
        throw new Error('sourceRevision must match sourceBundle.provenance.sourceRevision');
    }
    const inventory = new Map(bundle.files.map((entry) => [entry.file, entry]));
    const sourceByFile = new Map(parsedInput.sources.map((entry) => [entry.file, entry]));
    if (sourceByFile.size !== parsedInput.sources.length || inventory.size !== sourceByFile.size) {
        throw new Error('Embedded sources must contain every inventory file exactly once');
    }
    for (const [file, source] of sourceByFile) {
        if (inventory.get(file)?.sha256 !== source.sha256) {
            throw new Error(`Embedded source hash does not match the inventory: ${file}`);
        }
    }
    const sourcePayload = (file) => {
        const source = sourceByFile.get(file);
        const reference = inventory.get(file);
        if (!source || !reference)
            throw new Error(`Missing embedded source: ${file}`);
        return { file, sha256: reference.sha256, text: source.text };
    };
    const readJson = (file) => {
        try {
            return JSON.parse(sourcePayload(file).text);
        }
        catch (error) {
            throw new Error(`Invalid JSON source ${file}: ${error instanceof Error ? error.message : String(error)}`);
        }
    };
    const definition = parsedInput.definition;
    const projectInputs = definition.projects.map((project) => {
        const bundledProject = bundle.projects.find((candidate) => candidate.codename === project.codename);
        if (!bundledProject?.manifestFile || bundledProject.manifestFile !== project.manifestFile) {
            throw new Error(`Project definition has no matching source bundle project: ${project.codename}`);
        }
        const manifest = exports.mmoommProjectManifestSchema.parse(readJson(project.manifestFile));
        if (manifest.projectCodename !== project.codename || JSON.stringify(manifest.name) !== JSON.stringify(project.name)) {
            throw new Error(`Project manifest identity does not match the product definition: ${project.codename}`);
        }
        return { project, bundledProject, manifest };
    });
    if (new Set(projectInputs.map((entry) => entry.project.codename)).size !== projectInputs.length) {
        throw new Error('Project definitions must be unique');
    }
    if (!projectInputs.some((entry) => entry.project.codename === definition.defaultProjectCodename)) {
        throw new Error('Default project is not defined');
    }
    const scenes = projectInputs.flatMap(({ project, bundledProject, manifest }) => {
        if (manifest.scenes.length === 0)
            throw new Error(`Project ${project.codename} must declare a scene`);
        return manifest.scenes.map((scene) => {
            const bundledScene = bundledProject.scenes.find((candidate) => candidate.codename === scene.codename);
            const sceneFile = joinPosix(posixDirname(project.manifestFile), scene.file);
            if (!bundledScene || bundledScene.file !== sceneFile || bundledScene.sha256 !== scene.sha256) {
                throw new Error(`Scene manifest does not match the source bundle: ${sceneFile}`);
            }
            const payload = requireRecord(readJson(sceneFile), `Scene payload ${sceneFile}`);
            if (project.codename !== definition.defaultProjectCodename && readSceneBindings(payload).length > 0) {
                throw new Error(`Non-authoring project scene must not contain native script bindings: ${sceneFile}`);
            }
            return {
                projectCodename: project.codename,
                codename: scene.codename,
                name: scene.name,
                payloadSchemaVersion: '1',
                source: { file: sceneFile, sha256: scene.sha256 },
                payload: sceneBasePayload(payload)
            };
        });
    });
    const authoringProject = projectInputs.find((entry) => entry.project.codename === definition.defaultProjectCodename);
    if (!authoringProject)
        throw new Error('Authoring project is missing');
    const scripts = authoringProject.bundledProject.scripts.map((script) => ({
        assetId: script.assetId,
        scriptName: script.scriptName,
        source: sourcePayload(script.file)
    }));
    const authoringScene = authoringProject.manifest.scenes.find((scene) => scene.codename === authoringProject.project.defaultSceneCodename);
    if (!authoringScene)
        throw new Error('Authoring default scene is missing');
    const authoringSceneFile = joinPosix(posixDirname(authoringProject.project.manifestFile), authoringScene.file);
    const canonicalAuthoringPayload = requireRecord(readJson(authoringSceneFile), 'Authoring scene payload');
    const bindings = readSceneBindings(canonicalAuthoringPayload);
    if (bindings.length === 0)
        throw new Error('Authoring scene must declare canonical native script bindings');
    for (const binding of bindings) {
        if (!scripts.some((script) => script.scriptName === binding.scriptName)) {
            throw new Error(`Native scene binding references an unknown script: ${binding.scriptName}`);
        }
    }
    for (const script of scripts) {
        if (!bindings.some((binding) => binding.scriptName === script.scriptName)) {
            throw new Error(`Authoring script has no canonical native scene binding: ${script.scriptName}`);
        }
    }
    const layouts = requireRecord(definition.layouts, 'Layouts');
    const economy = requireRecord(definition.economy, 'Economy');
    const mining = requireRecord(definition.mining, 'Mining');
    const operationBehavior = requireRecord(economy.operationBehavior, 'Operation behavior');
    const postingModuleCodename = requireString(operationBehavior.moduleCodename, 'Posting module codename');
    const runtimeModules = definition.runtimeModules.map(({ file, ...module }) => ({ ...module, source: sourcePayload(file) }));
    const postingModule = runtimeModules.find((module) => module.codename === postingModuleCodename);
    if (!postingModule)
        throw new Error('Economy posting module source is missing');
    const stepsWithoutDependencies = [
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
                        file: bundledProject.manifestFile,
                        sha256: inventory.get(bundledProject.manifestFile)?.sha256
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
            params: { objectCodename: mining.object.codename, rows: mining.seedRows }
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
            params: { baseLayoutKey: layouts.baseLayout.key, welcome: layouts.welcome, widgets: layouts.widgets }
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
    ];
    const steps = stepsWithoutDependencies.map((step, index) => ({
        id: step.type,
        type: step.type,
        ...(index > 0 ? { dependsOn: [stepsWithoutDependencies[index - 1]?.type] } : {}),
        params: step.params
    }));
    return exports.mmoommGeneratorPlanSchema.parse({
        schemaVersion: 1,
        product: 'universo-mmoomm',
        productVersion: bundle.productVersion,
        platformCompatibility: bundle.platformCompatibility,
        sourceBundle: bundle,
        steps
    });
};
exports.buildMmoommGeneratorPlan = buildMmoommGeneratorPlan;
/** Parses unknown input and throws a Zod error when the plan contract is invalid. */
const validateMmoommGeneratorPlan = (value) => exports.mmoommGeneratorPlanSchema.parse(value);
exports.validateMmoommGeneratorPlan = validateMmoommGeneratorPlan;
//# sourceMappingURL=generator.js.map