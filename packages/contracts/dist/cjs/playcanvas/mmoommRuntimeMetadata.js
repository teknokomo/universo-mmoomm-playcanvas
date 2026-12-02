"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizePlayCanvasRuntimeManifestMetadata = exports.normalizeMmoommRuntimeMetadata = exports.mmoommRuntimeMetadataSchema = exports.mmoommVisualLabSceneSchema = exports.mmoommRuntimeSceneSchema = exports.MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS = exports.MMOOMM_VISUAL_LAB_MAX_OBJECTS = void 0;
const zod_1 = require("zod");
exports.MMOOMM_VISUAL_LAB_MAX_OBJECTS = 128;
exports.MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS = 16;
const mmoommRuntimeVector3Schema = zod_1.z
    .object({
    x: zod_1.z.number().finite(),
    y: zod_1.z.number().finite(),
    z: zod_1.z.number().finite()
})
    .strict();
const mmoommRuntimeSceneObjectSchema = zod_1.z
    .object({
    id: zod_1.z.string().min(1).max(128),
    role: zod_1.z.enum(['camera', 'mesh']).optional(),
    position: mmoommRuntimeVector3Schema,
    scale: mmoommRuntimeVector3Schema,
    selectable: zod_1.z.boolean().optional(),
    guard: zod_1.z.boolean().optional()
})
    .strict();
exports.mmoommRuntimeSceneSchema = zod_1.z
    .object({
    objects: zod_1.z.array(mmoommRuntimeSceneObjectSchema).max(64).optional(),
    controlledObjectId: zod_1.z.string().min(1).max(128).optional(),
    targetObjectId: zod_1.z.string().min(1).max(128).optional()
})
    .strip();
const mmoommVisualLabColorSchema = zod_1.z
    .object({
    r: zod_1.z.number().finite().min(0).max(1),
    g: zod_1.z.number().finite().min(0).max(1),
    b: zod_1.z.number().finite().min(0).max(1)
})
    .strict();
const mmoommVisualLabMaterialEvidenceSchema = zod_1.z
    .object({
    role: zod_1.z.enum(['core', 'glow', 'variantMarker']),
    diffuse: zod_1.z.tuple([zod_1.z.number().finite().min(0).max(1), zod_1.z.number().finite().min(0).max(1), zod_1.z.number().finite().min(0).max(1)]),
    opacity: zod_1.z.number().finite().min(0.02).max(1),
    emissive: zod_1.z.tuple([zod_1.z.number().finite().min(0).max(1), zod_1.z.number().finite().min(0).max(1), zod_1.z.number().finite().min(0).max(1)]).optional(),
    emissiveIntensity: zod_1.z.number().finite().min(0).max(8).optional(),
    blendType: zod_1.z.enum(['normal', 'additive']),
    depthWrite: zod_1.z.boolean().optional(),
    useFog: zod_1.z.boolean().optional()
})
    .strip();
const mmoommVisualLabObjectSchema = zod_1.z
    .object({
    id: zod_1.z.string().min(1).max(128),
    name: zod_1.z.string().min(1).max(160),
    variant: zod_1.z.string().min(1).max(80),
    family: zod_1.z.string().min(1).max(80),
    objectType: zod_1.z.enum(['ship', 'station', 'rockAsteroid', 'iceAsteroid']),
    primitive: zod_1.z.enum(['box', 'sphere']),
    position: mmoommRuntimeVector3Schema,
    scale: mmoommRuntimeVector3Schema,
    coreOpacity: zod_1.z.number().finite().min(0.05).max(1),
    glowColor: mmoommVisualLabColorSchema,
    glowOpacity: zod_1.z.number().finite().min(0.02).max(1),
    shellScale: zod_1.z.number().finite().min(1).max(2),
    lowPolyBands: zod_1.z.number().int().min(3).max(exports.MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS).nullable().optional(),
    material: zod_1.z
        .object({
        core: mmoommVisualLabMaterialEvidenceSchema,
        glow: mmoommVisualLabMaterialEvidenceSchema
    })
        .strip()
        .optional()
})
    .strip();
const mmoommVisualLabVariantSchema = zod_1.z
    .object({
    index: zod_1.z.number().int().min(1).max(64),
    slug: zod_1.z.string().min(1).max(80),
    title: zod_1.z.string().min(1).max(120),
    family: zod_1.z.string().min(1).max(80),
    fogDensity: zod_1.z.number().finite().min(0).max(1),
    coreOpacity: zod_1.z.number().finite().min(0.05).max(1),
    glowOpacity: zod_1.z.number().finite().min(0.02).max(1),
    shellScale: zod_1.z.number().finite().min(1).max(2),
    lowPolyBands: zod_1.z.number().int().min(3).max(exports.MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS).optional()
})
    .strip();
exports.mmoommVisualLabSceneSchema = zod_1.z
    .object({
    version: zod_1.z.number().int().min(1).max(1).optional(),
    projectRole: zod_1.z.literal('visual-linkup-lab'),
    variantCount: zod_1.z.number().int().min(1).max(64),
    objectTypes: zod_1.z.array(zod_1.z.enum(['ship', 'station', 'rockAsteroid', 'iceAsteroid'])).max(8),
    variants: zod_1.z.array(mmoommVisualLabVariantSchema).max(64).optional(),
    sceneFog: zod_1.z
        .object({
        type: zod_1.z.enum(['none', 'linear', 'exp', 'exp2']),
        color: zod_1.z.tuple([zod_1.z.number().finite().min(0).max(1), zod_1.z.number().finite().min(0).max(1), zod_1.z.number().finite().min(0).max(1)]),
        density: zod_1.z.number().finite().min(0).max(1)
    })
        .strip()
        .optional(),
    objects: zod_1.z.array(mmoommVisualLabObjectSchema).min(1).max(exports.MMOOMM_VISUAL_LAB_MAX_OBJECTS)
})
    .strip();
exports.mmoommRuntimeMetadataSchema = zod_1.z
    .object({
    scene: exports.mmoommRuntimeSceneSchema.optional(),
    visualLab: exports.mmoommVisualLabSceneSchema.optional()
})
    .strip();
const normalizeMmoommRuntimeMetadata = (value) => {
    const parsed = exports.mmoommRuntimeMetadataSchema.safeParse(value);
    if (!parsed.success)
        return null;
    const normalized = {};
    if (parsed.data.scene)
        normalized.scene = parsed.data.scene;
    if (parsed.data.visualLab)
        normalized.visualLab = parsed.data.visualLab;
    return Object.keys(normalized).length > 0 ? normalized : null;
};
exports.normalizeMmoommRuntimeMetadata = normalizeMmoommRuntimeMetadata;
const playCanvasRuntimeManifestMetadataSchema = zod_1.z
    .object({
    generatedFrom: zod_1.z.literal('playcanvasProjectStorageModel').optional(),
    sourceProjectChecksum: zod_1.z
        .string()
        .regex(/^[a-f0-9]{64}$/iu)
        .optional(),
    mmoomm: exports.mmoommRuntimeMetadataSchema.optional()
})
    .strip();
const normalizePlayCanvasRuntimeManifestMetadata = (value) => {
    const parsed = playCanvasRuntimeManifestMetadataSchema.safeParse(value);
    if (!parsed.success)
        return undefined;
    const normalized = {};
    if (parsed.data.generatedFrom !== undefined)
        normalized.generatedFrom = parsed.data.generatedFrom;
    if (parsed.data.sourceProjectChecksum !== undefined)
        normalized.sourceProjectChecksum = parsed.data.sourceProjectChecksum;
    const mmoomm = parsed.data.mmoomm ? (0, exports.normalizeMmoommRuntimeMetadata)(parsed.data.mmoomm) : null;
    if (mmoomm)
        normalized.mmoomm = mmoomm;
    return Object.keys(normalized).length > 0 ? normalized : undefined;
};
exports.normalizePlayCanvasRuntimeManifestMetadata = normalizePlayCanvasRuntimeManifestMetadata;
//# sourceMappingURL=mmoommRuntimeMetadata.js.map