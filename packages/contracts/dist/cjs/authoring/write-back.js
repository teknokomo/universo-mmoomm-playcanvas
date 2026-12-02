"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommWriteBackReceiptSchema = exports.validateMmoommWriteBackBundle = exports.mmoommWriteBackBundleSchema = exports.mmoommWriteBackTextSchema = exports.mmoommWriteBackPathSchema = exports.MMOOMM_EMPTY_SHA256 = exports.MMOOMM_WRITE_BACK_MAX_TEXT_BYTES = exports.MMOOMM_WRITE_BACK_SCHEMA_VERSION = void 0;
const zod_1 = require("zod");
const bundle_1 = require("./bundle");
exports.MMOOMM_WRITE_BACK_SCHEMA_VERSION = 1;
exports.MMOOMM_WRITE_BACK_MAX_TEXT_BYTES = 5 * 1024 * 1024;
exports.MMOOMM_EMPTY_SHA256 = '0'.repeat(64);
const windowsReservedName = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/iu;
const hasControlCharacter = (value) => {
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        if (code <= 0x1f || code === 0x7f)
            return true;
    }
    return false;
};
/** POSIX paths that are also unambiguous on Windows; filesystem resolution still verifies every ancestor. */
exports.mmoommWriteBackPathSchema = bundle_1.mmoommRelativePathSchema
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
});
const isWellFormedUnicode = (value) => {
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        if (code >= 0xd800 && code <= 0xdbff) {
            const next = value.charCodeAt(index + 1);
            if (!(next >= 0xdc00 && next <= 0xdfff))
                return false;
            index += 1;
        }
        else if (code >= 0xdc00 && code <= 0xdfff)
            return false;
    }
    return true;
};
exports.mmoommWriteBackTextSchema = zod_1.z
    .string()
    .max(exports.MMOOMM_WRITE_BACK_MAX_TEXT_BYTES)
    .refine((value) => isWellFormedUnicode(value) && new TextEncoder().encode(value).byteLength <= exports.MMOOMM_WRITE_BACK_MAX_TEXT_BYTES, 'Expected well-formed UTF-8 text bounded to 5 MiB');
const writeBackFileSchema = zod_1.z
    .object({
    file: exports.mmoommWriteBackPathSchema,
    baseSha256: bundle_1.mmoommSha256Schema,
    sha256: bundle_1.mmoommSha256Schema,
    text: exports.mmoommWriteBackTextSchema
})
    .strict();
/** A complete, reviewable repository write-back. No executable or semantic operation metadata is accepted. */
exports.mmoommWriteBackBundleSchema = zod_1.z
    .object({
    schemaVersion: zod_1.z.literal(exports.MMOOMM_WRITE_BACK_SCHEMA_VERSION),
    product: zod_1.z.literal('universo-mmoomm'),
    productVersion: zod_1.z.string().min(1).max(80),
    sourceRevision: bundle_1.mmoommSha256Schema,
    files: zod_1.z.array(writeBackFileSchema).min(1).max(10000)
})
    .strict()
    .superRefine((bundle, context) => {
    const paths = new Set();
    for (const [index, entry] of bundle.files.entries()) {
        const portableKey = entry.file.toLowerCase();
        if (paths.has(portableKey)) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ['files', index, 'file'],
                message: 'File paths must be unique on case-insensitive filesystems'
            });
        }
        paths.add(portableKey);
    }
});
const validateMmoommWriteBackBundle = (value) => exports.mmoommWriteBackBundleSchema.parse(value);
exports.validateMmoommWriteBackBundle = validateMmoommWriteBackBundle;
exports.mmoommWriteBackReceiptSchema = zod_1.z
    .object({
    schemaVersion: zod_1.z.literal(exports.MMOOMM_WRITE_BACK_SCHEMA_VERSION),
    product: zod_1.z.literal('universo-mmoomm'),
    productVersion: zod_1.z.string().min(1).max(80),
    sourceRevision: bundle_1.mmoommSha256Schema,
    status: zod_1.z.enum(['applied', 'noop']),
    files: zod_1.z.array(zod_1.z
        .object({
        file: exports.mmoommWriteBackPathSchema,
        status: zod_1.z.enum(['created', 'updated', 'unchanged']),
        beforeSha256: bundle_1.mmoommSha256Schema,
        afterSha256: bundle_1.mmoommSha256Schema
    })
        .strict()),
    changedPaths: zod_1.z.array(exports.mmoommWriteBackPathSchema)
})
    .strict();
//# sourceMappingURL=write-back.js.map