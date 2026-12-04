"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMmoommAuthoringBundle = exports.mmoommAuthoringBundleSchema = exports.mmoommPlatformCompatibilitySchema = exports.mmoommRelativePathSchema = exports.mmoommEditorBuildLockHashSchema = exports.mmoommRevisionSchema = exports.mmoommSha256Schema = void 0;
const zod_1 = require("zod");
exports.mmoommSha256Schema = zod_1.z.string().regex(/^[a-f0-9]{64}$/u);
exports.mmoommRevisionSchema = zod_1.z.string().regex(/^[a-f0-9]{40}$/u);
exports.mmoommEditorBuildLockHashSchema = zod_1.z.string().regex(/^sha256:[a-f0-9]{64}$/u);
exports.mmoommRelativePathSchema = zod_1.z
    .string()
    .min(1)
    .max(1024)
    .refine((value) => !value.startsWith('/') && !value.includes('\\') && !value.includes('\0') && !value.split('/').includes('..'), {
    message: 'Expected a safe repository-relative path'
});
exports.mmoommPlatformCompatibilitySchema = zod_1.z
    .object({
    platformRevision: exports.mmoommRevisionSchema,
    editor: zod_1.z.string().min(1).max(120),
    editorBuildLockHash: exports.mmoommEditorBuildLockHashSchema,
    runtimeEngine: zod_1.z.string().min(1).max(80),
    colyseusProtocol: zod_1.z.number().int().positive()
})
    .strict();
exports.mmoommAuthoringBundleSchema = zod_1.z
    .object({
    schemaVersion: zod_1.z.literal(1),
    product: zod_1.z.literal('universo-mmoomm'),
    productVersion: zod_1.z.string().min(1).max(80),
    platformCompatibility: exports.mmoommPlatformCompatibilitySchema,
    projects: zod_1.z.array(zod_1.z
        .object({
        codename: zod_1.z.string().min(1).max(160),
        name: zod_1.z.object({ en: zod_1.z.string().min(1), ru: zod_1.z.string().min(1) }).strict(),
        manifestFile: exports.mmoommRelativePathSchema.optional(),
        settingsFile: exports.mmoommRelativePathSchema.optional(),
        scenes: zod_1.z.array(zod_1.z
            .object({
            codename: zod_1.z.string().min(1).max(160),
            file: exports.mmoommRelativePathSchema,
            sha256: exports.mmoommSha256Schema
        })
            .strict()),
        scripts: zod_1.z.array(zod_1.z
            .object({
            assetId: zod_1.z.string().min(1).max(160),
            file: exports.mmoommRelativePathSchema,
            scriptName: zod_1.z.string().min(1).max(160),
            sha256: exports.mmoommSha256Schema
        })
            .strict()),
        sourcefiles: zod_1.z.array(zod_1.z
            .object({
            sourcefileId: zod_1.z.string().min(1).max(160),
            file: exports.mmoommRelativePathSchema,
            sha256: exports.mmoommSha256Schema
        })
            .strict()),
        assets: zod_1.z.array(zod_1.z
            .object({
            assetId: zod_1.z.string().min(1).max(160),
            file: exports.mmoommRelativePathSchema,
            mime: zod_1.z.string().min(1).max(160),
            sha256: exports.mmoommSha256Schema
        })
            .strict())
    })
        .strict()),
    files: zod_1.z
        .array(zod_1.z
        .object({
        file: exports.mmoommRelativePathSchema,
        sha256: exports.mmoommSha256Schema
    })
        .strict())
        .min(1, 'Authoring bundle source inventory must not be empty'),
    modules: zod_1.z.array(zod_1.z
        .object({
        codename: zod_1.z.string().min(1).max(160),
        file: exports.mmoommRelativePathSchema,
        sha256: exports.mmoommSha256Schema
    })
        .strict()),
    provenance: zod_1.z
        .object({
        generator: zod_1.z.string().min(1).max(160),
        sourceRevision: exports.mmoommSha256Schema,
        normalization: zod_1.z.array(zod_1.z.string().min(1).max(160)).default([])
    })
        .strict()
})
    .strict()
    .superRefine((bundle, context) => {
    const requireUnique = (values, path, label) => {
        if (new Set(values).size !== values.length) {
            context.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: [path], message: `${label} must be unique` });
        }
    };
    requireUnique(bundle.files.map((entry) => entry.file), 'files', 'Source file paths');
    requireUnique(bundle.projects.map((entry) => entry.codename), 'projects', 'Project codenames');
    requireUnique(bundle.modules.map((entry) => entry.codename), 'modules', 'Module codenames');
    const hashes = new Map(bundle.files.map((entry) => [entry.file, entry.sha256]));
    const references = [];
    for (const [projectIndex, project] of bundle.projects.entries()) {
        if (project.manifestFile)
            references.push({
                file: project.manifestFile,
                sha256: hashes.get(project.manifestFile) ?? '',
                path: ['projects', projectIndex, 'manifestFile']
            });
        if (project.settingsFile)
            references.push({
                file: project.settingsFile,
                sha256: hashes.get(project.settingsFile) ?? '',
                path: ['projects', projectIndex, 'settingsFile']
            });
        for (const [collection, entries] of [
            ['scenes', project.scenes],
            ['scripts', project.scripts],
            ['sourcefiles', project.sourcefiles],
            ['assets', project.assets]
        ]) {
            for (const [entryIndex, entry] of entries.entries()) {
                references.push({ file: entry.file, sha256: entry.sha256, path: ['projects', projectIndex, collection, entryIndex, 'sha256'] });
            }
        }
    }
    for (const [moduleIndex, module] of bundle.modules.entries()) {
        references.push({ file: module.file, sha256: module.sha256, path: ['modules', moduleIndex, 'sha256'] });
    }
    for (const reference of references) {
        if (hashes.get(reference.file) !== reference.sha256) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: reference.path,
                message: 'Source reference does not match the file inventory'
            });
        }
    }
});
const validateMmoommAuthoringBundle = (value) => exports.mmoommAuthoringBundleSchema.parse(value);
exports.validateMmoommAuthoringBundle = validateMmoommAuthoringBundle;
//# sourceMappingURL=bundle.js.map