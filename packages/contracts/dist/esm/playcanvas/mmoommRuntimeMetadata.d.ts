import { z } from 'zod';
export declare const MMOOMM_VISUAL_LAB_MAX_OBJECTS = 128;
export declare const MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS = 16;
export declare const mmoommRuntimeSceneSchema: z.ZodObject<{
    objects: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        role: z.ZodOptional<z.ZodEnum<{
            camera: "camera";
            mesh: "mesh";
        }>>;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        scale: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        selectable: z.ZodOptional<z.ZodBoolean>;
        guard: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strict>>>;
    controlledObjectId: z.ZodOptional<z.ZodString>;
    targetObjectId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type MmoommRuntimeScene = z.infer<typeof mmoommRuntimeSceneSchema>;
declare const mmoommVisualLabObjectSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    variant: z.ZodString;
    family: z.ZodString;
    objectType: z.ZodEnum<{
        ship: "ship";
        station: "station";
        rockAsteroid: "rockAsteroid";
        iceAsteroid: "iceAsteroid";
    }>;
    primitive: z.ZodEnum<{
        box: "box";
        sphere: "sphere";
    }>;
    position: z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, z.core.$strict>;
    scale: z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, z.core.$strict>;
    coreOpacity: z.ZodNumber;
    glowColor: z.ZodObject<{
        r: z.ZodNumber;
        g: z.ZodNumber;
        b: z.ZodNumber;
    }, z.core.$strict>;
    glowOpacity: z.ZodNumber;
    shellScale: z.ZodNumber;
    lowPolyBands: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    material: z.ZodOptional<z.ZodObject<{
        core: z.ZodObject<{
            role: z.ZodEnum<{
                core: "core";
                glow: "glow";
                variantMarker: "variantMarker";
            }>;
            diffuse: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            opacity: z.ZodNumber;
            emissive: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            emissiveIntensity: z.ZodOptional<z.ZodNumber>;
            blendType: z.ZodEnum<{
                normal: "normal";
                additive: "additive";
            }>;
            depthWrite: z.ZodOptional<z.ZodBoolean>;
            useFog: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>;
        glow: z.ZodObject<{
            role: z.ZodEnum<{
                core: "core";
                glow: "glow";
                variantMarker: "variantMarker";
            }>;
            diffuse: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            opacity: z.ZodNumber;
            emissive: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            emissiveIntensity: z.ZodOptional<z.ZodNumber>;
            blendType: z.ZodEnum<{
                normal: "normal";
                additive: "additive";
            }>;
            depthWrite: z.ZodOptional<z.ZodBoolean>;
            useFog: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type MmoommVisualLabObject = z.infer<typeof mmoommVisualLabObjectSchema>;
export declare const mmoommVisualLabSceneSchema: z.ZodObject<{
    version: z.ZodOptional<z.ZodNumber>;
    projectRole: z.ZodLiteral<"visual-linkup-lab">;
    variantCount: z.ZodNumber;
    objectTypes: z.ZodArray<z.ZodEnum<{
        ship: "ship";
        station: "station";
        rockAsteroid: "rockAsteroid";
        iceAsteroid: "iceAsteroid";
    }>>;
    variants: z.ZodOptional<z.ZodArray<z.ZodObject<{
        index: z.ZodNumber;
        slug: z.ZodString;
        title: z.ZodString;
        family: z.ZodString;
        fogDensity: z.ZodNumber;
        coreOpacity: z.ZodNumber;
        glowOpacity: z.ZodNumber;
        shellScale: z.ZodNumber;
        lowPolyBands: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
    sceneFog: z.ZodOptional<z.ZodObject<{
        type: z.ZodEnum<{
            none: "none";
            linear: "linear";
            exp: "exp";
            exp2: "exp2";
        }>;
        color: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        density: z.ZodNumber;
    }, z.core.$strip>>;
    objects: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        variant: z.ZodString;
        family: z.ZodString;
        objectType: z.ZodEnum<{
            ship: "ship";
            station: "station";
            rockAsteroid: "rockAsteroid";
            iceAsteroid: "iceAsteroid";
        }>;
        primitive: z.ZodEnum<{
            box: "box";
            sphere: "sphere";
        }>;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        scale: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strict>;
        coreOpacity: z.ZodNumber;
        glowColor: z.ZodObject<{
            r: z.ZodNumber;
            g: z.ZodNumber;
            b: z.ZodNumber;
        }, z.core.$strict>;
        glowOpacity: z.ZodNumber;
        shellScale: z.ZodNumber;
        lowPolyBands: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        material: z.ZodOptional<z.ZodObject<{
            core: z.ZodObject<{
                role: z.ZodEnum<{
                    core: "core";
                    glow: "glow";
                    variantMarker: "variantMarker";
                }>;
                diffuse: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                opacity: z.ZodNumber;
                emissive: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                emissiveIntensity: z.ZodOptional<z.ZodNumber>;
                blendType: z.ZodEnum<{
                    normal: "normal";
                    additive: "additive";
                }>;
                depthWrite: z.ZodOptional<z.ZodBoolean>;
                useFog: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strip>;
            glow: z.ZodObject<{
                role: z.ZodEnum<{
                    core: "core";
                    glow: "glow";
                    variantMarker: "variantMarker";
                }>;
                diffuse: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                opacity: z.ZodNumber;
                emissive: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                emissiveIntensity: z.ZodOptional<z.ZodNumber>;
                blendType: z.ZodEnum<{
                    normal: "normal";
                    additive: "additive";
                }>;
                depthWrite: z.ZodOptional<z.ZodBoolean>;
                useFog: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strip>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type MmoommVisualLabScene = z.infer<typeof mmoommVisualLabSceneSchema>;
export declare const mmoommRuntimeMetadataSchema: z.ZodObject<{
    scene: z.ZodOptional<z.ZodObject<{
        objects: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            role: z.ZodOptional<z.ZodEnum<{
                camera: "camera";
                mesh: "mesh";
            }>>;
            position: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strict>;
            scale: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strict>;
            selectable: z.ZodOptional<z.ZodBoolean>;
            guard: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strict>>>;
        controlledObjectId: z.ZodOptional<z.ZodString>;
        targetObjectId: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    visualLab: z.ZodOptional<z.ZodObject<{
        version: z.ZodOptional<z.ZodNumber>;
        projectRole: z.ZodLiteral<"visual-linkup-lab">;
        variantCount: z.ZodNumber;
        objectTypes: z.ZodArray<z.ZodEnum<{
            ship: "ship";
            station: "station";
            rockAsteroid: "rockAsteroid";
            iceAsteroid: "iceAsteroid";
        }>>;
        variants: z.ZodOptional<z.ZodArray<z.ZodObject<{
            index: z.ZodNumber;
            slug: z.ZodString;
            title: z.ZodString;
            family: z.ZodString;
            fogDensity: z.ZodNumber;
            coreOpacity: z.ZodNumber;
            glowOpacity: z.ZodNumber;
            shellScale: z.ZodNumber;
            lowPolyBands: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>>;
        sceneFog: z.ZodOptional<z.ZodObject<{
            type: z.ZodEnum<{
                none: "none";
                linear: "linear";
                exp: "exp";
                exp2: "exp2";
            }>;
            color: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            density: z.ZodNumber;
        }, z.core.$strip>>;
        objects: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            name: z.ZodString;
            variant: z.ZodString;
            family: z.ZodString;
            objectType: z.ZodEnum<{
                ship: "ship";
                station: "station";
                rockAsteroid: "rockAsteroid";
                iceAsteroid: "iceAsteroid";
            }>;
            primitive: z.ZodEnum<{
                box: "box";
                sphere: "sphere";
            }>;
            position: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strict>;
            scale: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strict>;
            coreOpacity: z.ZodNumber;
            glowColor: z.ZodObject<{
                r: z.ZodNumber;
                g: z.ZodNumber;
                b: z.ZodNumber;
            }, z.core.$strict>;
            glowOpacity: z.ZodNumber;
            shellScale: z.ZodNumber;
            lowPolyBands: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            material: z.ZodOptional<z.ZodObject<{
                core: z.ZodObject<{
                    role: z.ZodEnum<{
                        core: "core";
                        glow: "glow";
                        variantMarker: "variantMarker";
                    }>;
                    diffuse: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    opacity: z.ZodNumber;
                    emissive: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                    emissiveIntensity: z.ZodOptional<z.ZodNumber>;
                    blendType: z.ZodEnum<{
                        normal: "normal";
                        additive: "additive";
                    }>;
                    depthWrite: z.ZodOptional<z.ZodBoolean>;
                    useFog: z.ZodOptional<z.ZodBoolean>;
                }, z.core.$strip>;
                glow: z.ZodObject<{
                    role: z.ZodEnum<{
                        core: "core";
                        glow: "glow";
                        variantMarker: "variantMarker";
                    }>;
                    diffuse: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    opacity: z.ZodNumber;
                    emissive: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                    emissiveIntensity: z.ZodOptional<z.ZodNumber>;
                    blendType: z.ZodEnum<{
                        normal: "normal";
                        additive: "additive";
                    }>;
                    depthWrite: z.ZodOptional<z.ZodBoolean>;
                    useFog: z.ZodOptional<z.ZodBoolean>;
                }, z.core.$strip>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type MmoommRuntimeMetadata = z.infer<typeof mmoommRuntimeMetadataSchema>;
export interface MmoommEditorSceneMetadataProjectionInput {
    metadata: unknown;
    entities: readonly unknown[];
}
/** Projects MMOOMM runtime scene metadata from neutral, script-free Editor entity summaries. */
export declare const projectMmoommEditorSceneMetadata: (input: MmoommEditorSceneMetadataProjectionInput) => Record<string, unknown> | undefined;
export declare const normalizeMmoommRuntimeMetadata: (value: unknown) => MmoommRuntimeMetadata | null;
export declare const normalizePlayCanvasRuntimeManifestMetadata: (value: unknown) => Record<string, unknown> | undefined;
export declare const resolveRuntimeSceneConfig: (metadata: unknown) => {
    objects?: {
        selectable?: boolean;
        position: {
            x: number;
            y: number;
            z: number;
        };
        scale: {
            x: number;
            y: number;
            z: number;
        };
        role?: "camera" | "mesh";
        id: string;
    }[];
} | undefined;
export {};
//# sourceMappingURL=mmoommRuntimeMetadata.d.ts.map