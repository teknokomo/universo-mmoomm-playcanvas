import { z } from 'zod';
export type MmoommGeneratorJsonValue = string | number | boolean | null | MmoommGeneratorJsonValue[] | {
    [key: string]: MmoommGeneratorJsonValue;
};
export declare const mmoommGeneratorJsonValueSchema: z.ZodType<MmoommGeneratorJsonValue>;
/** Bounded JSON object used by declarative step params and product definitions. */
export declare const mmoommGeneratorRecordSchema: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
export declare const mmoommLocalizedNameSchema: z.ZodObject<{
    en: z.ZodString;
    ru: z.ZodString;
}, z.core.$strict>;
export declare const mmoommGeneratorSourceRefSchema: z.ZodObject<{
    file: z.ZodString;
    sha256: z.ZodString;
}, z.core.$strict>;
export declare const mmoommGeneratorSourcePayloadSchema: z.ZodObject<{
    file: z.ZodString;
    sha256: z.ZodString;
    text: z.ZodString;
}, z.core.$strict>;
/** Canonical execution order; step ids are the corresponding type strings. */
export declare const MMOOMM_GENERATOR_STEP_TYPES: readonly ["deleteCanonicalMmoommMetahubs", "createMetahub", "connectPackages", "createProject", "setDefaultProject", "authorScene", "createObjectCollections", "createMovementCommands", "createSimulationConstants", "authorWelcomePage", "createEconomyEnumerations", "createEconomyConstants", "createEconomyObjects", "configureEconomyRegisters", "createEconomyPostingModule", "configureOperationPosting", "addFlightStationMarketComponents", "seedEconomyRows", "createMiningEnumerationAndConstants", "createMiningObjects", "createDomainObjects", "seedAsteroidRows", "seedDomainRows", "authorScripts", "bindSceneScripts", "createRuntimeModules", "publishProjects", "createLayouts", "configureRuntimeLayout", "publishAndCreateApplication", "verifyRuntime", "exportSnapshot"];
export type MmoommGeneratorStepType = (typeof MMOOMM_GENERATOR_STEP_TYPES)[number];
/** One declarative step. Params contain product identities/constants, never Platformo row ids. */
export declare const mmoommGeneratorStepSchema: z.ZodObject<{
    id: z.ZodString;
    type: z.ZodEnum<{
        deleteCanonicalMmoommMetahubs: "deleteCanonicalMmoommMetahubs";
        createMetahub: "createMetahub";
        connectPackages: "connectPackages";
        createProject: "createProject";
        setDefaultProject: "setDefaultProject";
        authorScene: "authorScene";
        createObjectCollections: "createObjectCollections";
        createMovementCommands: "createMovementCommands";
        createSimulationConstants: "createSimulationConstants";
        authorWelcomePage: "authorWelcomePage";
        createEconomyEnumerations: "createEconomyEnumerations";
        createEconomyConstants: "createEconomyConstants";
        createEconomyObjects: "createEconomyObjects";
        configureEconomyRegisters: "configureEconomyRegisters";
        createEconomyPostingModule: "createEconomyPostingModule";
        configureOperationPosting: "configureOperationPosting";
        addFlightStationMarketComponents: "addFlightStationMarketComponents";
        seedEconomyRows: "seedEconomyRows";
        createMiningEnumerationAndConstants: "createMiningEnumerationAndConstants";
        createMiningObjects: "createMiningObjects";
        createDomainObjects: "createDomainObjects";
        seedAsteroidRows: "seedAsteroidRows";
        seedDomainRows: "seedDomainRows";
        authorScripts: "authorScripts";
        bindSceneScripts: "bindSceneScripts";
        createRuntimeModules: "createRuntimeModules";
        publishProjects: "publishProjects";
        createLayouts: "createLayouts";
        configureRuntimeLayout: "configureRuntimeLayout";
        publishAndCreateApplication: "publishAndCreateApplication";
        verifyRuntime: "verifyRuntime";
        exportSnapshot: "exportSnapshot";
    }>;
    dependsOn: z.ZodOptional<z.ZodArray<z.ZodString>>;
    params: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
}, z.core.$strict>;
export type MmoommGeneratorStep = z.infer<typeof mmoommGeneratorStepSchema>;
/** Self-contained shadow-execution plan; this is not a Platformo snapshot envelope. */
export declare const mmoommGeneratorPlanSchema: z.ZodObject<{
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
    sourceBundle: z.ZodObject<{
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
    steps: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        type: z.ZodEnum<{
            deleteCanonicalMmoommMetahubs: "deleteCanonicalMmoommMetahubs";
            createMetahub: "createMetahub";
            connectPackages: "connectPackages";
            createProject: "createProject";
            setDefaultProject: "setDefaultProject";
            authorScene: "authorScene";
            createObjectCollections: "createObjectCollections";
            createMovementCommands: "createMovementCommands";
            createSimulationConstants: "createSimulationConstants";
            authorWelcomePage: "authorWelcomePage";
            createEconomyEnumerations: "createEconomyEnumerations";
            createEconomyConstants: "createEconomyConstants";
            createEconomyObjects: "createEconomyObjects";
            configureEconomyRegisters: "configureEconomyRegisters";
            createEconomyPostingModule: "createEconomyPostingModule";
            configureOperationPosting: "configureOperationPosting";
            addFlightStationMarketComponents: "addFlightStationMarketComponents";
            seedEconomyRows: "seedEconomyRows";
            createMiningEnumerationAndConstants: "createMiningEnumerationAndConstants";
            createMiningObjects: "createMiningObjects";
            createDomainObjects: "createDomainObjects";
            seedAsteroidRows: "seedAsteroidRows";
            seedDomainRows: "seedDomainRows";
            authorScripts: "authorScripts";
            bindSceneScripts: "bindSceneScripts";
            createRuntimeModules: "createRuntimeModules";
            publishProjects: "publishProjects";
            createLayouts: "createLayouts";
            configureRuntimeLayout: "configureRuntimeLayout";
            publishAndCreateApplication: "publishAndCreateApplication";
            verifyRuntime: "verifyRuntime";
            exportSnapshot: "exportSnapshot";
        }>;
        dependsOn: z.ZodOptional<z.ZodArray<z.ZodString>>;
        params: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    }, z.core.$strict>>;
}, z.core.$strict>;
/** Validated product plan consumed by the Platformo shadow adapter. */
export type MmoommGeneratorPlan = z.infer<typeof mmoommGeneratorPlanSchema>;
/** Product-owned project manifest; paths are relative to the manifest directory. */
export declare const mmoommProjectManifestSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    projectCodename: z.ZodString;
    name: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    settings: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    scenes: z.ZodArray<z.ZodObject<{
        codename: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        file: z.ZodString;
        sha256: z.ZodString;
    }, z.core.$strict>>;
    scripts: z.ZodArray<z.ZodObject<{
        assetId: z.ZodString;
        file: z.ZodString;
        scriptName: z.ZodString;
        sha256: z.ZodString;
    }, z.core.$strict>>;
    libraries: z.ZodArray<z.ZodObject<{
        sourcefileId: z.ZodString;
        file: z.ZodString;
        sha256: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommProjectManifest = z.infer<typeof mmoommProjectManifestSchema>;
export declare const mmoommGeneratorDefinitionSchema: z.ZodObject<{
    metahub: z.ZodObject<{
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        description: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        codename: z.ZodString;
        template: z.ZodLiteral<"playcanvas">;
    }, z.core.$strict>;
    packages: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        packageName: z.ZodString;
        version: z.ZodString;
        target: z.ZodNullable<z.ZodEnum<{
            client: "client";
            server: "server";
        }>>;
        upstreamVersion: z.ZodString;
    }, z.core.$strict>>;
    projects: z.ZodArray<z.ZodObject<{
        codename: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        manifestFile: z.ZodString;
        defaultSceneCodename: z.ZodString;
    }, z.core.$strict>>;
    runtimeModules: z.ZodArray<z.ZodObject<{
        codename: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        role: z.ZodEnum<{
            module: "module";
            library: "library";
        }>;
        scope: z.ZodEnum<{
            general: "general";
            metahub: "metahub";
        }>;
        capabilities: z.ZodArray<z.ZodString>;
        file: z.ZodString;
    }, z.core.$strict>>;
    defaultProjectCodename: z.ZodString;
    objectCollections: z.ZodArray<z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>>;
    movementCommands: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    simulationConstants: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    welcomePage: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    economy: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    mining: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    domainData: z.ZodDefault<z.ZodObject<{
        objects: z.ZodArray<z.ZodObject<{
            codename: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            components: z.ZodArray<z.ZodObject<{
                codename: z.ZodString;
                dataType: z.ZodEnum<{
                    STRING: "STRING";
                    NUMBER: "NUMBER";
                    DATE: "DATE";
                    BOOLEAN: "BOOLEAN";
                    REF: "REF";
                }>;
                precision: z.ZodOptional<z.ZodNumber>;
                scale: z.ZodOptional<z.ZodNumber>;
                required: z.ZodOptional<z.ZodBoolean>;
                serverOwned: z.ZodOptional<z.ZodBoolean>;
                ref: z.ZodOptional<z.ZodObject<{
                    kind: z.ZodEnum<{
                        object: "object";
                        enumeration: "enumeration";
                    }>;
                    codename: z.ZodString;
                }, z.core.$strict>>;
            }, z.core.$strict>>;
        }, z.core.$strict>>;
        rows: z.ZodArray<z.ZodObject<{
            objectCodename: z.ZodString;
            key: z.ZodString;
            data: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean, z.ZodNull, z.ZodObject<{
                $objectRef: z.ZodObject<{
                    objectCodename: z.ZodString;
                    key: z.ZodString;
                }, z.core.$strict>;
            }, z.core.$strict>, z.ZodObject<{
                enumerationCodename: z.ZodString;
                valueCodename: z.ZodString;
            }, z.core.$strict>]>>;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    layouts: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    publication: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    application: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    verification: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
}, z.core.$strict>;
export type MmoommGeneratorDefinition = z.infer<typeof mmoommGeneratorDefinitionSchema>;
export declare const mmoommGeneratorSourceSchema: z.ZodObject<{
    file: z.ZodString;
    sha256: z.ZodString;
    text: z.ZodString;
}, z.core.$strict>;
export declare const buildMmoommGeneratorPlanInputSchema: z.ZodObject<{
    sourceBundle: z.ZodObject<{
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
    sourceRevision: z.ZodString;
    sources: z.ZodArray<z.ZodObject<{
        file: z.ZodString;
        sha256: z.ZodString;
        text: z.ZodString;
    }, z.core.$strict>>;
    definition: z.ZodObject<{
        metahub: z.ZodObject<{
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            description: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            codename: z.ZodString;
            template: z.ZodLiteral<"playcanvas">;
        }, z.core.$strict>;
        packages: z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            packageName: z.ZodString;
            version: z.ZodString;
            target: z.ZodNullable<z.ZodEnum<{
                client: "client";
                server: "server";
            }>>;
            upstreamVersion: z.ZodString;
        }, z.core.$strict>>;
        projects: z.ZodArray<z.ZodObject<{
            codename: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            manifestFile: z.ZodString;
            defaultSceneCodename: z.ZodString;
        }, z.core.$strict>>;
        runtimeModules: z.ZodArray<z.ZodObject<{
            codename: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            role: z.ZodEnum<{
                module: "module";
                library: "library";
            }>;
            scope: z.ZodEnum<{
                general: "general";
                metahub: "metahub";
            }>;
            capabilities: z.ZodArray<z.ZodString>;
            file: z.ZodString;
        }, z.core.$strict>>;
        defaultProjectCodename: z.ZodString;
        objectCollections: z.ZodArray<z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>>;
        movementCommands: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        simulationConstants: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        welcomePage: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        economy: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        mining: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        domainData: z.ZodDefault<z.ZodObject<{
            objects: z.ZodArray<z.ZodObject<{
                codename: z.ZodString;
                name: z.ZodObject<{
                    en: z.ZodString;
                    ru: z.ZodString;
                }, z.core.$strict>;
                components: z.ZodArray<z.ZodObject<{
                    codename: z.ZodString;
                    dataType: z.ZodEnum<{
                        STRING: "STRING";
                        NUMBER: "NUMBER";
                        DATE: "DATE";
                        BOOLEAN: "BOOLEAN";
                        REF: "REF";
                    }>;
                    precision: z.ZodOptional<z.ZodNumber>;
                    scale: z.ZodOptional<z.ZodNumber>;
                    required: z.ZodOptional<z.ZodBoolean>;
                    serverOwned: z.ZodOptional<z.ZodBoolean>;
                    ref: z.ZodOptional<z.ZodObject<{
                        kind: z.ZodEnum<{
                            object: "object";
                            enumeration: "enumeration";
                        }>;
                        codename: z.ZodString;
                    }, z.core.$strict>>;
                }, z.core.$strict>>;
            }, z.core.$strict>>;
            rows: z.ZodArray<z.ZodObject<{
                objectCodename: z.ZodString;
                key: z.ZodString;
                data: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean, z.ZodNull, z.ZodObject<{
                    $objectRef: z.ZodObject<{
                        objectCodename: z.ZodString;
                        key: z.ZodString;
                    }, z.core.$strict>;
                }, z.core.$strict>, z.ZodObject<{
                    enumerationCodename: z.ZodString;
                    valueCodename: z.ZodString;
                }, z.core.$strict>]>>;
            }, z.core.$strict>>;
        }, z.core.$strict>>;
        layouts: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        publication: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        application: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
        verification: z.ZodPreprocess<z.ZodRecord<z.ZodString, z.ZodType<MmoommGeneratorJsonValue, unknown, z.core.$ZodTypeInternals<MmoommGeneratorJsonValue, unknown>>>, unknown>;
    }, z.core.$strict>;
}, z.core.$strict>;
export type BuildMmoommGeneratorPlanInput = z.input<typeof buildMmoommGeneratorPlanInputSchema>;
export type MmoommAuthorSceneParams = {
    scenes: Array<{
        projectCodename: string;
        codename: string;
        name: {
            en: string;
            ru: string;
        };
        payloadSchemaVersion: '1';
        source: {
            file: string;
            sha256: string;
        };
        payload: Record<string, unknown>;
    }>;
};
/** CLI-enriched authorScene params consumed by the self-contained shadow plan. */
export type MmoommSelfContainedAuthorSceneParams = {
    scenes: Array<MmoommAuthorSceneParams['scenes'][number] & {
        payloadSha256: string;
    }>;
};
export type MmoommAuthorScriptsParams = {
    projectCodename: string;
    scripts: Array<{
        assetId: string;
        scriptName: string;
        source: {
            file: string;
            sha256: string;
            text: string;
        };
    }>;
};
export type MmoommBindSceneScriptsParams = {
    projectCodename: string;
    sceneCodename: string;
    bindings: Array<{
        sceneEntityStableId: string;
        scriptName: string;
        attributeValues: Record<string, unknown>;
        sortOrder: number;
        enabled: boolean;
    }>;
};
export type MmoommCreateRuntimeModulesParams = {
    modules: Array<{
        codename: string;
        name: {
            en: string;
            ru: string;
        };
        role: 'library' | 'module';
        scope: 'general' | 'metahub';
        capabilities: string[];
        source: {
            file: string;
            sha256: string;
            text: string;
        };
    }>;
};
export type MmoommCreateEconomyPostingModuleParams = {
    codename: string;
    name: {
        en: string;
        ru: string;
    };
    role: 'module';
    scope: 'metahub';
    capabilities: string[];
    attachedToObjectCodename: string;
    source: {
        file: string;
        sha256: string;
        text: string;
    };
};
export type MmoommCreateLayoutsParams = {
    baseLayout: {
        key: 'default';
        name: {
            en: string;
            ru: string;
        };
        isDefault: true;
    };
    scopedLayouts: Array<{
        key: string;
        name: {
            en: string;
            ru: string;
        };
        scopeObjectCodename: string;
        behaviorConfig: {
            objectBehavior: {
                showCreateButton: false;
            };
        };
    }>;
};
export type MmoommConfigureRuntimeLayoutParams = {
    baseLayoutKey: 'default';
    welcome: Record<string, unknown>;
    widgets: Array<{
        layoutKey: string;
        widgetKey: string;
        title: {
            en: string;
            ru: string;
        };
        projectCodename: string;
        sceneCodename: string;
        realtimeServerModuleCodename?: string;
    }>;
};
export type MmoommPublishAndCreateApplicationParams = {
    publication: {
        key: string;
        name: {
            en: string;
            ru: string;
        };
    };
    application: {
        key: string;
        name: {
            en: string;
            ru: string;
        };
    };
    createConnectorSchema: true;
};
export type MmoommExportSnapshotParams = {
    format: 'platformo-shadow-export-v1';
    include: ['metahub', 'snapshot'];
    snapshotOwner: 'platformo';
};
/** Builds a self-contained declarative plan; it performs no I/O and imports no Node or Platformo APIs. */
export declare const buildMmoommGeneratorPlan: (input: BuildMmoommGeneratorPlanInput) => MmoommGeneratorPlan;
/** Parses unknown input and throws a Zod error when the plan contract is invalid. */
export declare const validateMmoommGeneratorPlan: (value: unknown) => MmoommGeneratorPlan;
//# sourceMappingURL=generator.d.ts.map