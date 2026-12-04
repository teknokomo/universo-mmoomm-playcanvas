import { z } from 'zod';
export declare const MMOOMM_WRITE_BACK_SCHEMA_VERSION: 1;
export declare const MMOOMM_WRITE_BACK_MAX_TEXT_BYTES: number;
export declare const MMOOMM_EMPTY_SHA256: string;
/** POSIX paths that are also unambiguous on Windows; filesystem resolution still verifies every ancestor. */
export declare const mmoommWriteBackPathSchema: z.ZodString;
export declare const mmoommWriteBackTextSchema: z.ZodString;
/** A complete, reviewable repository write-back. No executable or semantic operation metadata is accepted. */
export declare const mmoommWriteBackBundleSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    product: z.ZodLiteral<"universo-mmoomm">;
    productVersion: z.ZodString;
    sourceRevision: z.ZodString;
    files: z.ZodArray<z.ZodObject<{
        file: z.ZodString;
        baseSha256: z.ZodString;
        sha256: z.ZodString;
        text: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommWriteBackBundle = z.infer<typeof mmoommWriteBackBundleSchema>;
export declare const validateMmoommWriteBackBundle: (value: unknown) => MmoommWriteBackBundle;
export declare const mmoommWriteBackReceiptSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    product: z.ZodLiteral<"universo-mmoomm">;
    productVersion: z.ZodString;
    sourceRevision: z.ZodString;
    status: z.ZodEnum<{
        applied: "applied";
        noop: "noop";
    }>;
    files: z.ZodArray<z.ZodObject<{
        file: z.ZodString;
        status: z.ZodEnum<{
            created: "created";
            updated: "updated";
            unchanged: "unchanged";
        }>;
        beforeSha256: z.ZodString;
        afterSha256: z.ZodString;
    }, z.core.$strict>>;
    changedPaths: z.ZodArray<z.ZodString>;
}, z.core.$strict>;
export type MmoommWriteBackReceipt = z.infer<typeof mmoommWriteBackReceiptSchema>;
//# sourceMappingURL=write-back.d.ts.map