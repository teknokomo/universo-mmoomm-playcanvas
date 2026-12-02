import { z } from 'zod'

export const mmoommSha256Schema = z.string().regex(/^[a-f0-9]{64}$/u)
export const mmoommRevisionSchema = z.string().regex(/^[a-f0-9]{40}$/u)
export const mmoommEditorBuildLockHashSchema = z.string().regex(/^sha256:[a-f0-9]{64}$/u)
export const mmoommRelativePathSchema = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !value.startsWith('/') && !value.includes('\\') && !value.includes('\0') && !value.split('/').includes('..'), {
    message: 'Expected a safe repository-relative path'
  })

export const mmoommPlatformCompatibilitySchema = z
  .object({
    platformRevision: mmoommRevisionSchema,
    editor: z.string().min(1).max(120),
    editorBuildLockHash: mmoommEditorBuildLockHashSchema,
    runtimeEngine: z.string().min(1).max(80),
    colyseusProtocol: z.number().int().positive()
  })
  .strict()

export const mmoommAuthoringBundleSchema = z
  .object({
    schemaVersion: z.literal(1),
    product: z.literal('universo-mmoomm'),
    productVersion: z.string().min(1).max(80),
    platformCompatibility: mmoommPlatformCompatibilitySchema,
    projects: z.array(
      z
        .object({
          codename: z.string().min(1).max(160),
          name: z.object({ en: z.string().min(1), ru: z.string().min(1) }).strict(),
          manifestFile: mmoommRelativePathSchema.optional(),
          settingsFile: mmoommRelativePathSchema.optional(),
          scenes: z.array(
            z
              .object({
                codename: z.string().min(1).max(160),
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
          sourcefiles: z.array(
            z
              .object({
                sourcefileId: z.string().min(1).max(160),
                file: mmoommRelativePathSchema,
                sha256: mmoommSha256Schema
              })
              .strict()
          ),
          assets: z.array(
            z
              .object({
                assetId: z.string().min(1).max(160),
                file: mmoommRelativePathSchema,
                mime: z.string().min(1).max(160),
                sha256: mmoommSha256Schema
              })
              .strict()
          )
        })
        .strict()
    ),
    files: z
      .array(
        z
          .object({
            file: mmoommRelativePathSchema,
            sha256: mmoommSha256Schema
          })
          .strict()
      )
      .min(1, 'Authoring bundle source inventory must not be empty'),
    modules: z.array(
      z
        .object({
          codename: z.string().min(1).max(160),
          file: mmoommRelativePathSchema,
          sha256: mmoommSha256Schema
        })
        .strict()
    ),
    provenance: z
      .object({
        generator: z.string().min(1).max(160),
        sourceRevision: mmoommSha256Schema,
        normalization: z.array(z.string().min(1).max(160)).default([])
      })
      .strict()
  })
  .strict()
  .superRefine((bundle, context) => {
    const requireUnique = (values: string[], path: string, label: string) => {
      if (new Set(values).size !== values.length) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message: `${label} must be unique` })
      }
    }
    requireUnique(
      bundle.files.map((entry) => entry.file),
      'files',
      'Source file paths'
    )
    requireUnique(
      bundle.projects.map((entry) => entry.codename),
      'projects',
      'Project codenames'
    )
    requireUnique(
      bundle.modules.map((entry) => entry.codename),
      'modules',
      'Module codenames'
    )
    const hashes = new Map(bundle.files.map((entry) => [entry.file, entry.sha256]))
    const references: Array<{ file: string; sha256: string; path: (string | number)[] }> = []
    for (const [projectIndex, project] of bundle.projects.entries()) {
      if (project.manifestFile)
        references.push({
          file: project.manifestFile,
          sha256: hashes.get(project.manifestFile) ?? '',
          path: ['projects', projectIndex, 'manifestFile']
        })
      if (project.settingsFile)
        references.push({
          file: project.settingsFile,
          sha256: hashes.get(project.settingsFile) ?? '',
          path: ['projects', projectIndex, 'settingsFile']
        })
      for (const [collection, entries] of [
        ['scenes', project.scenes],
        ['scripts', project.scripts],
        ['sourcefiles', project.sourcefiles],
        ['assets', project.assets]
      ] as const) {
        for (const [entryIndex, entry] of entries.entries()) {
          references.push({ file: entry.file, sha256: entry.sha256, path: ['projects', projectIndex, collection, entryIndex, 'sha256'] })
        }
      }
    }
    for (const [moduleIndex, module] of bundle.modules.entries()) {
      references.push({ file: module.file, sha256: module.sha256, path: ['modules', moduleIndex, 'sha256'] })
    }
    for (const reference of references) {
      if (hashes.get(reference.file) !== reference.sha256) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: reference.path,
          message: 'Source reference does not match the file inventory'
        })
      }
    }
  })

export type MmoommAuthoringBundle = z.infer<typeof mmoommAuthoringBundleSchema>

export const validateMmoommAuthoringBundle = (value: unknown): MmoommAuthoringBundle => mmoommAuthoringBundleSchema.parse(value)
