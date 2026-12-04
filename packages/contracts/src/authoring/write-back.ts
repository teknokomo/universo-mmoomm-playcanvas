import { z } from 'zod'
import { mmoommRelativePathSchema, mmoommSha256Schema } from './bundle'

export const MMOOMM_WRITE_BACK_SCHEMA_VERSION = 1 as const
export const MMOOMM_WRITE_BACK_MAX_TEXT_BYTES = 5 * 1024 * 1024
export const MMOOMM_EMPTY_SHA256 = '0'.repeat(64)

const windowsReservedName = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/iu
const hasControlCharacter = (value: string): boolean => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

/** POSIX paths that are also unambiguous on Windows; filesystem resolution still verifies every ancestor. */
export const mmoommWriteBackPathSchema = mmoommRelativePathSchema
  .refine((value) => !value.split('/').some((segment) => segment === '' || segment === '.'), {
    message: 'Expected a canonical repository-relative path without empty or current-directory segments'
  })
  .refine((value) => /^packages\/authoring\/(?:src|modules|projects)\//u.test(value), {
    message: 'Write-back targets must stay under packages/authoring/src, packages/authoring/modules, or packages/authoring/projects'
  })
  .refine((value) => !value.includes(':') && !value.split('/').some((segment) => /[.\s]$/u.test(segment)), {
    message: 'Expected a portable repository-relative path without drive prefixes or ambiguous segments'
  })
  .refine((value) => !value.split('/').some((segment) => windowsReservedName.test(segment)), {
    message: 'Expected a portable repository-relative path without reserved device names'
  })
  .refine((value) => !hasControlCharacter(value), {
    message: 'Expected a repository-relative path without control characters'
  })

const isWellFormedUnicode = (value: string): boolean => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1)
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false
      index += 1
    } else if (code >= 0xdc00 && code <= 0xdfff) return false
  }
  return true
}

export const mmoommWriteBackTextSchema = z
  .string()
  .max(MMOOMM_WRITE_BACK_MAX_TEXT_BYTES)
  .refine(
    (value) => isWellFormedUnicode(value) && new TextEncoder().encode(value).byteLength <= MMOOMM_WRITE_BACK_MAX_TEXT_BYTES,
    'Expected well-formed UTF-8 text bounded to 5 MiB'
  )

const writeBackFileSchema = z
  .object({
    file: mmoommWriteBackPathSchema,
    baseSha256: mmoommSha256Schema,
    sha256: mmoommSha256Schema,
    text: mmoommWriteBackTextSchema
  })
  .strict()

/** A complete, reviewable repository write-back. No executable or semantic operation metadata is accepted. */
export const mmoommWriteBackBundleSchema = z
  .object({
    schemaVersion: z.literal(MMOOMM_WRITE_BACK_SCHEMA_VERSION),
    product: z.literal('universo-mmoomm'),
    productVersion: z.string().min(1).max(80),
    sourceRevision: mmoommSha256Schema,
    files: z.array(writeBackFileSchema).min(1).max(10000)
  })
  .strict()
  .superRefine((bundle, context) => {
    const paths = new Set<string>()
    for (const [index, entry] of bundle.files.entries()) {
      const portableKey = entry.file.toLowerCase()
      if (paths.has(portableKey)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['files', index, 'file'],
          message: 'File paths must be unique on case-insensitive filesystems'
        })
      }
      paths.add(portableKey)
    }
  })

export type MmoommWriteBackBundle = z.infer<typeof mmoommWriteBackBundleSchema>

export const validateMmoommWriteBackBundle = (value: unknown): MmoommWriteBackBundle => mmoommWriteBackBundleSchema.parse(value)

export const mmoommWriteBackReceiptSchema = z
  .object({
    schemaVersion: z.literal(MMOOMM_WRITE_BACK_SCHEMA_VERSION),
    product: z.literal('universo-mmoomm'),
    productVersion: z.string().min(1).max(80),
    sourceRevision: mmoommSha256Schema,
    status: z.enum(['applied', 'noop']),
    files: z.array(
      z
        .object({
          file: mmoommWriteBackPathSchema,
          status: z.enum(['created', 'updated', 'unchanged']),
          beforeSha256: mmoommSha256Schema,
          afterSha256: mmoommSha256Schema
        })
        .strict()
    ),
    changedPaths: z.array(mmoommWriteBackPathSchema)
  })
  .strict()

export type MmoommWriteBackReceipt = z.infer<typeof mmoommWriteBackReceiptSchema>
