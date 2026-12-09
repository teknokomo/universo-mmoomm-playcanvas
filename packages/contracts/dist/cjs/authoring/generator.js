"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMmoommGeneratorPlan = exports.buildMmoommGeneratorPlan = exports.buildMmoommGeneratorPlanInputSchema = exports.mmoommGeneratorSourceSchema = exports.mmoommGeneratorDefinitionSchema = exports.mmoommProjectManifestSchema = exports.mmoommGeneratorPlanSchema = exports.mmoommGeneratorStepSchema = exports.MMOOMM_GENERATOR_STEP_TYPES = exports.mmoommGeneratorSourcePayloadSchema = exports.mmoommGeneratorSourceRefSchema = exports.mmoommLocalizedNameSchema = exports.mmoommGeneratorRecordSchema = exports.mmoommGeneratorJsonValueSchema = void 0;
const sha2_js_1 = require("@noble/hashes/sha2.js");
const utils_js_1 = require("@noble/hashes/utils.js");
const zod_1 = require("zod");
const bundle_1 = require("./bundle");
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
    'createDomainObjects',
    'seedAsteroidRows',
    'seedDomainRows',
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
const hasCanonicalStepOrder = (steps, expected) => steps.length === expected.length && steps.every((step, index) => step.type === expected[index] && step.id === step.type);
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
    const isCurrentPlan = hasCanonicalStepOrder(plan.steps, exports.MMOOMM_GENERATOR_STEP_TYPES);
    if (!isCurrentPlan) {
        context.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['steps'],
            message: 'Plan must use canonical order for the schemaVersion 1 step set'
        });
        return;
    }
    const expectedStepTypes = exports.MMOOMM_GENERATOR_STEP_TYPES;
    const seen = new Set();
    for (const [index, step] of plan.steps.entries()) {
        if (step.type !== expectedStepTypes[index] || step.id !== step.type) {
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
    const objectsStepIndex = plan.steps.findIndex((step) => step.type === 'createDomainObjects');
    const rowsStepIndex = plan.steps.findIndex((step) => step.type === 'seedDomainRows');
    const objectsStep = plan.steps[objectsStepIndex];
    const rowsStep = plan.steps[rowsStepIndex];
    if (objectsStep && rowsStep) {
        if (Object.keys(objectsStep.params).some((key) => key !== 'objects')) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['steps', objectsStepIndex, 'params'],
                message: 'Domain object step accepts only its objects field'
            });
        }
        if (Object.keys(rowsStep.params).some((key) => key !== 'rows')) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['steps', rowsStepIndex, 'params'],
                message: 'Domain row step accepts only its rows field'
            });
        }
        const domainData = generatorDomainDataSchema.safeParse({
            objects: objectsStep.params.objects,
            rows: rowsStep.params.rows
        });
        if (!domainData.success) {
            for (const issue of domainData.error.issues) {
                const [section, ...nestedPath] = issue.path;
                const stepIndex = section === 'rows' ? rowsStepIndex : objectsStepIndex;
                context.addIssue({
                    ...issue,
                    path: ['steps', stepIndex, 'params', ...(section === undefined ? [] : [section]), ...nestedPath]
                });
            }
        }
        else {
            const objectCodenames = new Set();
            const enumerationValues = new Map();
            const paramsFor = (type) => plan.steps.find((step) => step.type === type)?.params;
            const addObjectCodenames = (value) => {
                if (!Array.isArray(value))
                    return;
                for (const entry of value) {
                    if (isGeneratorRecord(entry) && typeof entry.codename === 'string')
                        objectCodenames.add(entry.codename);
                }
            };
            const addEnumeration = (value) => {
                if (!isGeneratorRecord(value) || typeof value.codename !== 'string' || !Array.isArray(value.values))
                    return;
                enumerationValues.set(value.codename, new Set(value.values.flatMap((entry) => (isGeneratorRecord(entry) && typeof entry.codename === 'string' ? [entry.codename] : []))));
            };
            addObjectCodenames(paramsFor('createObjectCollections')?.objects);
            addObjectCodenames(paramsFor('createEconomyObjects')?.objects);
            addObjectCodenames(paramsFor('configureEconomyRegisters')?.registers);
            const miningObject = paramsFor('createMiningObjects')?.object;
            if (isGeneratorRecord(miningObject) && typeof miningObject.codename === 'string')
                objectCodenames.add(miningObject.codename);
            for (const object of domainData.data.objects)
                objectCodenames.add(object.codename);
            const marketObjectCodename = paramsFor('addFlightStationMarketComponents')?.objectCodename;
            if (typeof marketObjectCodename === 'string')
                objectCodenames.add(marketObjectCodename);
            addEnumeration(paramsFor('createMovementCommands'));
            const economyEnumerations = paramsFor('createEconomyEnumerations')?.enumerations;
            if (Array.isArray(economyEnumerations))
                economyEnumerations.forEach(addEnumeration);
            const miningEnumeration = paramsFor('createMiningEnumerationAndConstants')?.enumeration;
            addEnumeration(miningEnumeration);
            for (const [objectIndex, object] of domainData.data.objects.entries()) {
                for (const [componentIndex, component] of object.components.entries()) {
                    if (component.dataType !== 'REF' || !component.ref)
                        continue;
                    const targetExists = component.ref.kind === 'object' ? objectCodenames.has(component.ref.codename) : enumerationValues.has(component.ref.codename);
                    if (!targetExists) {
                        context.addIssue({
                            code: zod_1.z.ZodIssueCode.custom,
                            path: ['steps', objectsStepIndex, 'params', 'objects', objectIndex, 'components', componentIndex, 'ref', 'codename'],
                            message: `REF target ${component.ref.codename} is not declared by the planned steps`
                        });
                    }
                }
            }
            for (const [rowIndex, row] of domainData.data.rows.entries()) {
                const object = domainData.data.objects.find((entry) => entry.codename === row.objectCodename);
                if (!object)
                    continue;
                for (const component of object.components) {
                    if (component.dataType !== 'REF' || component.ref?.kind !== 'enumeration')
                        continue;
                    const value = row.data[component.codename];
                    if (!isGeneratorRecord(value) ||
                        !('enumerationCodename' in value) ||
                        !('valueCodename' in value) ||
                        typeof value.valueCodename !== 'string') {
                        continue;
                    }
                    if (!enumerationValues.get(component.ref.codename)?.has(value.valueCodename)) {
                        context.addIssue({
                            code: zod_1.z.ZodIssueCode.custom,
                            path: ['steps', rowsStepIndex, 'params', 'rows', rowIndex, 'data', component.codename],
                            message: `Enumeration reference ${component.ref.codename}/${value.valueCodename} is not declared by the planned steps`
                        });
                    }
                }
            }
            const earlierSeedRowsByObject = new Map();
            addEarlierSeedRows(earlierSeedRowsByObject, paramsFor('seedEconomyRows')?.rows);
            for (const unresolved of findUnseededEarlierStepReferences(domainData.data, earlierSeedRowsByObject)) {
                context.addIssue({
                    code: zod_1.z.ZodIssueCode.custom,
                    path: ['steps', rowsStepIndex, 'params', 'rows', unresolved.rowIndex, 'data', unresolved.componentCodename],
                    message: 'Object references must target an earlier seed row of the declared Object'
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
const generatorDomainCodenameSchema = zod_1.z
    .string()
    .min(1)
    .max(160)
    .regex(/^[A-Za-z][A-Za-z0-9_-]*$/u);
const isGeneratorRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const numberScale = (value) => {
    const [coefficient = '', exponentText] = value.toString().toLowerCase().split('e');
    const fractionLength = coefficient.split('.')[1]?.length ?? 0;
    const exponent = exponentText === undefined ? 0 : Number(exponentText);
    return Math.max(0, fractionLength - exponent);
};
const numberPrecision = (value) => {
    const [coefficient = '', exponentText] = value.toString().toLowerCase().split('e');
    const [integerPart = '', fractionalPart = ''] = coefficient.replace('-', '').split('.');
    const digits = `${integerPart}${fractionalPart}`;
    const exponent = exponentText === undefined ? 0 : Number(exponentText);
    const integerLength = Math.max(0, integerPart.length + exponent);
    const expandedDigits = integerLength > digits.length ? digits.padEnd(integerLength, '0') : digits;
    return expandedDigits.replace(/^0+/u, '').length || 1;
};
const numberIntegerDigits = (value) => {
    const [coefficient = '', exponentText] = value.toString().toLowerCase().split('e');
    const [integerPart = '', fractionalPart = ''] = coefficient.replace('-', '').split('.');
    const integerLength = integerPart.length + (exponentText === undefined ? 0 : Number(exponentText));
    if (integerLength <= 0)
        return 0;
    const digits = `${integerPart}${fractionalPart}`;
    return digits.slice(0, integerLength).padEnd(integerLength, '0').replace(/^0+/u, '').length;
};
const generatorDatePattern = /^\d{4}-(\d{2})-(\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/u;
const isValidGeneratorDate = (value) => {
    const match = generatorDatePattern.exec(value);
    if (!match || !Number.isFinite(Date.parse(value)))
        return false;
    const year = Number(value.slice(0, 4));
    const month = Number(match[1]);
    const day = Number(match[2]);
    if (month < 1 || month > 12)
        return false;
    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysPerMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return day >= 1 && day <= (daysPerMonth[month - 1] ?? 0);
};
const generatorDomainSeedValueSchema = zod_1.z.union([
    zod_1.z.string().max(2 * 1024 * 1024),
    zod_1.z.number().finite(),
    zod_1.z.boolean(),
    zod_1.z.null(),
    zod_1.z
        .object({
        $objectRef: zod_1.z
            .object({
            objectCodename: generatorDomainCodenameSchema,
            key: zod_1.z
                .string()
                .min(1)
                .max(160)
                .regex(/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/u)
        })
            .strict()
    })
        .strict(),
    zod_1.z
        .object({
        enumerationCodename: generatorDomainCodenameSchema,
        valueCodename: generatorDomainCodenameSchema
    })
        .strict()
]);
const generatorDomainComponentSchema = zod_1.z
    .object({
    codename: generatorDomainCodenameSchema,
    dataType: zod_1.z.enum(['STRING', 'NUMBER', 'DATE', 'BOOLEAN', 'REF']),
    precision: zod_1.z.number().int().min(1).max(15).optional(),
    scale: zod_1.z.number().int().min(0).max(12).optional(),
    required: zod_1.z.boolean().optional(),
    serverOwned: zod_1.z.boolean().optional(),
    ref: zod_1.z
        .object({
        kind: zod_1.z.enum(['object', 'enumeration']),
        codename: generatorDomainCodenameSchema
    })
        .strict()
        .optional()
})
    .strict()
    .superRefine((component, context) => {
    if (component.dataType === 'REF' && !component.ref) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['ref'], message: 'REF components require a target' });
    }
    if (component.dataType !== 'REF' && component.ref) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['ref'], message: 'Only REF components may declare a target' });
    }
    if (component.dataType !== 'NUMBER' && component.scale !== undefined) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['scale'], message: 'Only NUMBER components may declare a scale' });
    }
    if (component.dataType !== 'NUMBER' && component.precision !== undefined) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['precision'], message: 'Only NUMBER components may declare precision' });
    }
    if (component.precision !== undefined && component.scale !== undefined && component.scale >= component.precision) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['scale'], message: 'Scale must be lower than precision' });
    }
});
const generatorDomainObjectSchema = zod_1.z
    .object({
    codename: generatorDomainCodenameSchema,
    name: exports.mmoommLocalizedNameSchema,
    components: zod_1.z.array(generatorDomainComponentSchema).min(1).max(128)
})
    .strict()
    .superRefine((object, context) => {
    const codenames = object.components.map((component) => component.codename);
    if (new Set(codenames).size !== codenames.length) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['components'], message: 'Component codenames must be unique per Object' });
    }
});
const generatorDomainSeedRowSchema = zod_1.z
    .object({
    objectCodename: generatorDomainCodenameSchema,
    key: zod_1.z
        .string()
        .min(1)
        .max(160)
        .regex(/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/u),
    data: zod_1.z.record(generatorDomainCodenameSchema, generatorDomainSeedValueSchema).superRefine((data, context) => {
        if (Object.keys(data).length > 128) {
            context.addIssue({ code: zod_1.z.ZodIssueCode.custom, message: 'Seed rows may contain at most 128 component values' });
        }
    })
})
    .strict();
const generatorDomainDataSchema = zod_1.z
    .object({
    objects: zod_1.z.array(generatorDomainObjectSchema).max(128),
    rows: zod_1.z.array(generatorDomainSeedRowSchema).max(10_000)
})
    .strict()
    .superRefine((domainData, context) => {
    const objectsByCodename = new Map(domainData.objects.map((object) => [object.codename, object]));
    if (objectsByCodename.size !== domainData.objects.length) {
        context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: ['objects'], message: 'Object codenames must be unique' });
    }
    const rowKeysByObject = new Map();
    const earlierRowsByObject = new Map();
    for (const [index, row] of domainData.rows.entries()) {
        const object = objectsByCodename.get(row.objectCodename);
        if (!object) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['rows', index, 'objectCodename'],
                message: 'Seed rows must target an Object declared in domainData'
            });
            continue;
        }
        const rowKeys = rowKeysByObject.get(row.objectCodename) ?? new Set();
        if (rowKeys.has(row.key)) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['rows', index, 'key'],
                message: 'Seed row keys must be unique within an Object'
            });
        }
        rowKeys.add(row.key);
        rowKeysByObject.set(row.objectCodename, rowKeys);
        const components = new Map(object.components.map((component) => [component.codename, component]));
        for (const field of Object.keys(row.data)) {
            if (!components.has(field)) {
                context.addIssue({
                    code: zod_1.z.ZodIssueCode.custom,
                    path: ['rows', index, 'data', field],
                    message: 'Seed row fields must match the declared Object components'
                });
            }
        }
        for (const component of object.components) {
            const fieldPath = ['rows', index, 'data', component.codename];
            const hasValue = Object.prototype.hasOwnProperty.call(row.data, component.codename);
            if (component.required && !hasValue) {
                context.addIssue({
                    code: zod_1.z.ZodIssueCode.custom,
                    path: fieldPath,
                    message: 'Required Object components must be provided for every seed row'
                });
                continue;
            }
            if (!hasValue)
                continue;
            const value = row.data[component.codename];
            const invalidValue = () => {
                context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: fieldPath, message: 'Seed value does not match its Object component type' });
            };
            if (value === null) {
                if (component.required)
                    invalidValue();
                continue;
            }
            switch (component.dataType) {
                case 'STRING':
                    if (typeof value !== 'string' || value.length > 4096)
                        invalidValue();
                    break;
                case 'NUMBER':
                    if (typeof value !== 'number' || !Number.isFinite(value)) {
                        invalidValue();
                    }
                    else {
                        if (component.precision !== undefined &&
                            (numberPrecision(value) > component.precision ||
                                (component.scale !== undefined && numberIntegerDigits(value) > component.precision - component.scale))) {
                            context.addIssue({
                                code: zod_1.z.ZodIssueCode.custom,
                                path: fieldPath,
                                message: `Seed number exceeds the declared precision of ${component.precision}`
                            });
                        }
                        if (component.scale !== undefined && numberScale(value) > component.scale) {
                            context.addIssue({
                                code: zod_1.z.ZodIssueCode.custom,
                                path: fieldPath,
                                message: `Seed number exceeds the declared scale of ${component.scale}`
                            });
                        }
                    }
                    break;
                case 'DATE':
                    if (typeof value !== 'string' || value.length > 128 || !isValidGeneratorDate(value)) {
                        invalidValue();
                    }
                    break;
                case 'BOOLEAN':
                    if (typeof value !== 'boolean')
                        invalidValue();
                    break;
                case 'REF': {
                    const ref = component.ref;
                    if (!ref || !isGeneratorRecord(value)) {
                        invalidValue();
                        break;
                    }
                    const referenceValue = value;
                    if (ref.kind === 'object') {
                        const reference = referenceValue.$objectRef;
                        if (Object.keys(referenceValue).length !== 1 ||
                            !isGeneratorRecord(reference) ||
                            Object.keys(reference).length !== 2 ||
                            reference.objectCodename !== ref.codename ||
                            typeof reference.key !== 'string' ||
                            !/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/u.test(reference.key)) {
                            invalidValue();
                            break;
                        }
                        const referenceObjectCodename = reference.objectCodename;
                        const earlierKeys = earlierRowsByObject.get(referenceObjectCodename);
                        if (objectsByCodename.has(referenceObjectCodename) && !earlierKeys?.has(reference.key)) {
                            context.addIssue({
                                code: zod_1.z.ZodIssueCode.custom,
                                path: fieldPath,
                                message: 'Object references must target an earlier seed row of the declared Object'
                            });
                        }
                    }
                    else if (Object.keys(referenceValue).length !== 2 ||
                        referenceValue.enumerationCodename !== ref.codename ||
                        typeof referenceValue.valueCodename !== 'string' ||
                        !generatorDomainCodenameSchema.safeParse(referenceValue.valueCodename).success) {
                        invalidValue();
                    }
                    break;
                }
            }
        }
        const earlierKeys = earlierRowsByObject.get(row.objectCodename) ?? new Set();
        earlierKeys.add(row.key);
        earlierRowsByObject.set(row.objectCodename, earlierKeys);
    }
});
const getGeneratorObjectReference = (value) => {
    if (!isGeneratorRecord(value))
        return undefined;
    const reference = value.$objectRef;
    return isGeneratorRecord(reference) ? reference : undefined;
};
const addEarlierSeedRows = (rowsByObject, rows) => {
    if (!Array.isArray(rows))
        return;
    for (const row of rows) {
        if (!isGeneratorRecord(row) || typeof row.objectCodename !== 'string' || typeof row.key !== 'string')
            continue;
        const keys = rowsByObject.get(row.objectCodename) ?? new Set();
        keys.add(row.key);
        rowsByObject.set(row.objectCodename, keys);
    }
};
const findUnseededEarlierStepReferences = (domainData, earlierRowsByObject) => {
    const domainObjectCodenames = new Set(domainData.objects.map((object) => object.codename));
    const unresolved = [];
    for (const [rowIndex, row] of domainData.rows.entries()) {
        const object = domainData.objects.find((entry) => entry.codename === row.objectCodename);
        if (!object)
            continue;
        for (const component of object.components) {
            if (component.dataType !== 'REF' || component.ref?.kind !== 'object')
                continue;
            const reference = getGeneratorObjectReference(row.data[component.codename]);
            if (!reference)
                continue;
            if (typeof reference.objectCodename !== 'string' || typeof reference.key !== 'string')
                continue;
            if (domainObjectCodenames.has(reference.objectCodename))
                continue;
            if (!earlierRowsByObject.get(reference.objectCodename)?.has(reference.key)) {
                unresolved.push({ rowIndex, componentCodename: component.codename });
            }
        }
    }
    return unresolved;
};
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
    domainData: generatorDomainDataSchema.default({ objects: [], rows: [] }),
    layouts: exports.mmoommGeneratorRecordSchema,
    publication: exports.mmoommGeneratorRecordSchema,
    application: exports.mmoommGeneratorRecordSchema,
    verification: exports.mmoommGeneratorRecordSchema
})
    .strict()
    .superRefine((definition, context) => {
    const codenameEntries = [];
    const addCodename = (value, source) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            const codename = value.codename;
            if (typeof codename === 'string')
                codenameEntries.push({ codename, source });
        }
    };
    definition.objectCollections.forEach((object, index) => addCodename(object, `objectCollections.${index}`));
    const economy = definition.economy;
    if (Array.isArray(economy.objects))
        economy.objects.forEach((object, index) => addCodename(object, `economy.objects.${index}`));
    const mining = definition.mining;
    addCodename(mining.object, 'mining.object');
    definition.domainData.objects.forEach((object, index) => addCodename(object, `domainData.objects.${index}`));
    const firstSourceByCodename = new Map();
    for (const entry of codenameEntries) {
        const previous = firstSourceByCodename.get(entry.codename);
        if (previous) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['domainData', 'objects'],
                message: `Object codename ${entry.codename} is already declared by ${previous}`
            });
        }
        else {
            firstSourceByCodename.set(entry.codename, entry.source);
        }
    }
    const plannedObjects = new Set(firstSourceByCodename.keys());
    const enumerationValues = new Map();
    const addEnumeration = (value) => {
        if (!isGeneratorRecord(value) || typeof value.codename !== 'string' || !Array.isArray(value.values))
            return;
        const values = new Set(value.values.flatMap((entry) => (isGeneratorRecord(entry) && typeof entry.codename === 'string' ? [entry.codename] : [])));
        enumerationValues.set(value.codename, values);
    };
    addEnumeration(definition.movementCommands);
    const economyEnumerations = economy.enumerations;
    if (Array.isArray(economyEnumerations))
        economyEnumerations.forEach(addEnumeration);
    addEnumeration(mining.enumeration);
    for (const [objectIndex, object] of definition.domainData.objects.entries()) {
        for (const [componentIndex, component] of object.components.entries()) {
            if (component.dataType !== 'REF' || !component.ref)
                continue;
            const targets = component.ref.kind === 'object' ? plannedObjects : new Set(enumerationValues.keys());
            if (!targets.has(component.ref.codename)) {
                context.addIssue({
                    code: zod_1.z.ZodIssueCode.custom,
                    path: ['domainData', 'objects', objectIndex, 'components', componentIndex, 'ref', 'codename'],
                    message: `REF target ${component.ref.codename} is not declared by the product definition`
                });
            }
        }
    }
    for (const [rowIndex, row] of definition.domainData.rows.entries()) {
        const object = definition.domainData.objects.find((entry) => entry.codename === row.objectCodename);
        if (!object)
            continue;
        for (const component of object.components) {
            if (component.dataType !== 'REF' || component.ref?.kind !== 'enumeration')
                continue;
            const value = row.data[component.codename];
            if (!isGeneratorRecord(value) || typeof value.valueCodename !== 'string')
                continue;
            const valueCodename = value.valueCodename;
            const values = enumerationValues.get(component.ref.codename);
            if (!values?.has(valueCodename)) {
                context.addIssue({
                    code: zod_1.z.ZodIssueCode.custom,
                    path: ['domainData', 'rows', rowIndex, 'data', component.codename],
                    message: `Enumeration reference ${component.ref.codename}/${valueCodename} is not declared by the product definition`
                });
            }
        }
    }
    const earlierSeedRowsByObject = new Map();
    addEarlierSeedRows(earlierSeedRowsByObject, economy.seedRows);
    for (const unresolved of findUnseededEarlierStepReferences(definition.domainData, earlierSeedRowsByObject)) {
        context.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['domainData', 'rows', unresolved.rowIndex, 'data', unresolved.componentCodename],
            message: 'Object references must target an earlier seed row of the declared Object'
        });
    }
});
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
const canonicalBundle = (bundle) => (0, bundle_1.validateMmoommAuthoringBundle)({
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
        for (const [sortOrder, scriptName] of order.entries()) {
            const script = requireRecord(scripts[scriptName], `Native script ${scriptName}`);
            if (typeof script.enabled !== 'boolean')
                throw new Error(`Native script ${scriptName} must declare enabled`);
            bindings.push({
                sceneEntityStableId: requireString(entity.id, 'Scene entity id'),
                scriptName,
                attributeValues: requireRecord(script.attributes, `Native script ${scriptName} attributes`),
                sortOrder,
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
    const textEncoder = new TextEncoder();
    for (const [file, source] of sourceByFile) {
        const expectedHash = inventory.get(file)?.sha256;
        if (expectedHash !== source.sha256) {
            throw new Error(`Embedded source hash does not match the inventory: ${file}`);
        }
        if ((0, utils_js_1.bytesToHex)((0, sha2_js_1.sha256)(textEncoder.encode(source.text))) !== expectedHash) {
            throw new Error(`Embedded source text does not match the inventory hash: ${file}`);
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
        { type: 'createDomainObjects', params: { objects: definition.domainData.objects } },
        {
            type: 'seedAsteroidRows',
            params: { objectCodename: mining.object.codename, rows: mining.seedRows }
        },
        { type: 'seedDomainRows', params: { rows: definition.domainData.rows } },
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