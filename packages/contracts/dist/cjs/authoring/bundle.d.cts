import { z } from 'zod';
export declare const mmoommSha256Schema: z.ZodString;
export declare const mmoommRevisionSchema: z.ZodString;
export declare const mmoommEditorBuildLockHashSchema: z.ZodString;
export declare const mmoommRelativePathSchema: z.ZodString;
export declare const mmoommPlatformCompatibilitySchema: z.ZodObject<{
    platformRevision: z.ZodString;
    editor: z.ZodString;
    editorBuildLockHash: z.ZodString;
    runtimeEngine: z.ZodString;
    colyseusProtocol: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommAuthoringBundleSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    product: z.ZodLiteral<"universo-mmoomm">;
    productVersion: z.ZodString;
    platformCompatibility: z.ZodObject<{
        platformRevision: z.ZodString;
        editor: z.ZodString;
        editorBuildLockHash: z.ZodString;
        runtimeEngine: z.ZodString;
        colyseusProtocol: z.ZodNumber;
    }, z.core.$strict>;
    projects: z.ZodArray<z.ZodObject<{
        codename: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        manifestFile: z.ZodOptional<z.ZodString>;
        settingsFile: z.ZodOptional<z.ZodString>;
        scenes: z.ZodArray<z.ZodObject<{
            codename: z.ZodString;
            file: z.ZodString;
            sha256: z.ZodString;
        }, z.core.$strict>>;
        scripts: z.ZodArray<z.ZodObject<{
            assetId: z.ZodString;
            file: z.ZodString;
            scriptName: z.ZodString;
            sha256: z.ZodString;
        }, z.core.$strict>>;
        sourcefiles: z.ZodArray<z.ZodObject<{
            sourcefileId: z.ZodString;
            file: z.ZodString;
            sha256: z.ZodString;
        }, z.core.$strict>>;
        assets: z.ZodArray<z.ZodObject<{
            assetId: z.ZodString;
            file: z.ZodString;
            mime: z.ZodString;
            sha256: z.ZodString;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    files: z.ZodArray<z.ZodObject<{
        file: z.ZodString;
        sha256: z.ZodString;
    }, z.core.$strict>>;
    modules: z.ZodArray<z.ZodObject<{
        codename: z.ZodString;
        file: z.ZodString;
        sha256: z.ZodString;
    }, z.core.$strict>>;
    provenance: z.ZodObject<{
        generator: z.ZodString;
        sourceRevision: z.ZodString;
        normalization: z.ZodDefault<z.ZodArray<z.ZodString>>;
    }, z.core.$strict>;
}, z.core.$strict>;
export type MmoommAuthoringBundle = z.infer<typeof mmoommAuthoringBundleSchema>;
export declare const validateMmoommAuthoringBundle: (value: unknown) => MmoommAuthoringBundle;
//# sourceMappingURL=bundle.d.ts.map