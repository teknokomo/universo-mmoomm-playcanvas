import { z } from 'zod'
import { MMOOMM_PRODUCT_ID } from '../colyseus/protocol'

export const MMOOMM_VISUAL_LAB_MAX_OBJECTS = 128
export const MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS = 16

const mmoommRuntimeVector3Schema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite()
  })
  .strict()

const mmoommRuntimeSceneObjectSchema = z
  .object({
    id: z.string().min(1).max(128),
    role: z.enum(['camera', 'mesh']).optional(),
    position: mmoommRuntimeVector3Schema,
    scale: mmoommRuntimeVector3Schema,
    selectable: z.boolean().optional(),
    guard: z.boolean().optional()
  })
  .strict()

export const mmoommRuntimeSceneSchema = z
  .object({
    objects: z.array(mmoommRuntimeSceneObjectSchema).max(64).optional(),
    controlledObjectId: z.string().min(1).max(128).optional(),
    targetObjectId: z.string().min(1).max(128).optional()
  })
  .strip()

export type MmoommRuntimeScene = z.infer<typeof mmoommRuntimeSceneSchema>

const mmoommVisualLabColorSchema = z
  .object({
    r: z.number().finite().min(0).max(1),
    g: z.number().finite().min(0).max(1),
    b: z.number().finite().min(0).max(1)
  })
  .strict()

const mmoommVisualLabMaterialEvidenceSchema = z
  .object({
    role: z.enum(['core', 'glow', 'variantMarker']),
    diffuse: z.tuple([z.number().finite().min(0).max(1), z.number().finite().min(0).max(1), z.number().finite().min(0).max(1)]),
    opacity: z.number().finite().min(0.02).max(1),
    emissive: z.tuple([z.number().finite().min(0).max(1), z.number().finite().min(0).max(1), z.number().finite().min(0).max(1)]).optional(),
    emissiveIntensity: z.number().finite().min(0).max(8).optional(),
    blendType: z.enum(['normal', 'additive']),
    depthWrite: z.boolean().optional(),
    useFog: z.boolean().optional()
  })
  .strip()

const mmoommVisualLabObjectSchema = z
  .object({
    id: z.string().min(1).max(128),
    name: z.string().min(1).max(160),
    variant: z.string().min(1).max(80),
    family: z.string().min(1).max(80),
    objectType: z.enum(['ship', 'station', 'rockAsteroid', 'iceAsteroid']),
    primitive: z.enum(['box', 'sphere']),
    position: mmoommRuntimeVector3Schema,
    scale: mmoommRuntimeVector3Schema,
    coreOpacity: z.number().finite().min(0.05).max(1),
    glowColor: mmoommVisualLabColorSchema,
    glowOpacity: z.number().finite().min(0.02).max(1),
    shellScale: z.number().finite().min(1).max(2),
    lowPolyBands: z.number().int().min(3).max(MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS).nullable().optional(),
    material: z
      .object({
        core: mmoommVisualLabMaterialEvidenceSchema,
        glow: mmoommVisualLabMaterialEvidenceSchema
      })
      .strip()
      .optional()
  })
  .strip()

export type MmoommVisualLabObject = z.infer<typeof mmoommVisualLabObjectSchema>

const mmoommVisualLabVariantSchema = z
  .object({
    index: z.number().int().min(1).max(64),
    slug: z.string().min(1).max(80),
    title: z.string().min(1).max(120),
    family: z.string().min(1).max(80),
    fogDensity: z.number().finite().min(0).max(1),
    coreOpacity: z.number().finite().min(0.05).max(1),
    glowOpacity: z.number().finite().min(0.02).max(1),
    shellScale: z.number().finite().min(1).max(2),
    lowPolyBands: z.number().int().min(3).max(MMOOMM_VISUAL_LAB_MAX_LOW_POLY_BANDS).optional()
  })
  .strip()

export const mmoommVisualLabSceneSchema = z
  .object({
    version: z.number().int().min(1).max(1).optional(),
    projectRole: z.literal('visual-linkup-lab'),
    variantCount: z.number().int().min(1).max(64),
    objectTypes: z.array(z.enum(['ship', 'station', 'rockAsteroid', 'iceAsteroid'])).max(8),
    variants: z.array(mmoommVisualLabVariantSchema).max(64).optional(),
    sceneFog: z
      .object({
        type: z.enum(['none', 'linear', 'exp', 'exp2']),
        color: z.tuple([z.number().finite().min(0).max(1), z.number().finite().min(0).max(1), z.number().finite().min(0).max(1)]),
        density: z.number().finite().min(0).max(1)
      })
      .strip()
      .optional(),
    objects: z.array(mmoommVisualLabObjectSchema).min(1).max(MMOOMM_VISUAL_LAB_MAX_OBJECTS)
  })
  .strip()

export type MmoommVisualLabScene = z.infer<typeof mmoommVisualLabSceneSchema>

export const mmoommRuntimeMetadataSchema = z
  .object({
    scene: mmoommRuntimeSceneSchema.optional(),
    visualLab: mmoommVisualLabSceneSchema.optional()
  })
  .strip()

export type MmoommRuntimeMetadata = z.infer<typeof mmoommRuntimeMetadataSchema>

export interface MmoommEditorSceneMetadataProjectionInput {
  metadata: unknown
  entities: readonly unknown[]
}

const editorSceneProjectionVector3Schema = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()])

const editorSceneProjectionEntitySchema = z
  .object({
    id: z.string().min(1).max(160),
    name: z.string().max(255),
    enabled: z.boolean(),
    renderable: z.boolean(),
    position: editorSceneProjectionVector3Schema.optional(),
    scale: editorSceneProjectionVector3Schema.optional()
  })
  .strict()

const editorSceneMetadataProjectionInputSchema = z
  .object({
    metadata: z.unknown().optional(),
    entities: z.array(editorSceneProjectionEntitySchema)
  })
  .strict()

type EditorSceneProjectionEntity = z.infer<typeof editorSceneProjectionEntitySchema>

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

const asRecord = (value: unknown): Record<string, unknown> => (isPlainRecord(value) ? value : {})

const toRuntimeVector3 = (tuple: readonly [number, number, number]) => ({ x: tuple[0], y: tuple[1], z: tuple[2] })

const stripMmoommRuntimeSceneMetadata = (metadata: Record<string, unknown> | undefined): Record<string, unknown> | undefined => {
  if (!metadata) return undefined
  const mmoomm = asRecord(metadata.mmoomm)
  if (Object.keys(mmoomm).length === 0) return metadata
  const { scene: _scene, provenance, ...mmoommRest } = mmoomm
  const { authoringFlow: _authoringFlow, ...provenanceRest } = asRecord(provenance)
  const nextMmoomm = {
    ...mmoommRest,
    ...(Object.keys(provenanceRest).length > 0 ? { provenance: provenanceRest } : {})
  }
  const { mmoomm: _mmoomm, ...metadataRest } = metadata
  return Object.keys(nextMmoomm).length > 0 ? { ...metadataRest, mmoomm: nextMmoomm } : metadataRest
}

const projectEditorSceneMetadata = (
  metadata: Record<string, unknown> | undefined,
  entities: readonly EditorSceneProjectionEntity[]
): Record<string, unknown> | undefined => {
  const ships = entities.filter((entity) => entity.name === 'MMOOMM Ship' && entity.enabled === true && entity.renderable === true)
  const stations = entities.filter((entity) => entity.name === 'MMOOMM Station' && entity.enabled === true && entity.renderable === true)
  const [ship] = ships
  const [station] = stations
  if (ships.length !== 1 || stations.length !== 1 || !ship || !station) return stripMmoommRuntimeSceneMetadata(metadata)

  const enabledCameras = entities.filter((entity) => entity.name === 'MMOOMM Follow Camera' && entity.enabled === true)
  const camera = enabledCameras.length === 1 ? enabledCameras[0] : undefined
  const existingMmoomm = asRecord(metadata?.mmoomm)
  const objects = [
    {
      id: ship.id,
      position: toRuntimeVector3(ship.position ?? [0, 0, 0]),
      scale: toRuntimeVector3(ship.scale ?? [12, 4, 4]),
      selectable: true
    },
    {
      id: station.id,
      position: toRuntimeVector3(station.position ?? [72, 0, -48]),
      scale: toRuntimeVector3(station.scale ?? [48, 16, 16]),
      selectable: true,
      guard: true
    },
    ...(camera
      ? [
          {
            id: camera.id,
            role: 'camera',
            position: toRuntimeVector3(camera.position ?? [0, 28, 48]),
            scale: { x: 1, y: 1, z: 1 },
            selectable: false
          }
        ]
      : [])
  ]

  return {
    ...metadata,
    mmoomm: {
      ...existingMmoomm,
      scene: {
        ...asRecord(existingMmoomm.scene),
        controlledObjectId: ship.id,
        targetObjectId: station.id,
        cruiseSpeed: 36,
        intentDistance: 720,
        objects
      },
      provenance: {
        ...asRecord(existingMmoomm.provenance),
        authoringFlow: 'playcanvas-editor-native-scene'
      }
    }
  }
}

/** Projects MMOOMM runtime scene metadata from neutral, script-free Editor entity summaries. */
export const projectMmoommEditorSceneMetadata = (input: MmoommEditorSceneMetadataProjectionInput): Record<string, unknown> | undefined => {
  const fallbackMetadata = isPlainRecord(input?.metadata) ? input.metadata : undefined
  const parsed = editorSceneMetadataProjectionInputSchema.safeParse(input)
  if (!parsed.success) return fallbackMetadata
  const metadata = isPlainRecord(parsed.data.metadata) ? parsed.data.metadata : undefined
  return projectEditorSceneMetadata(metadata, parsed.data.entities)
}

export const normalizeMmoommRuntimeMetadata = (value: unknown): MmoommRuntimeMetadata | null => {
  const parsed = mmoommRuntimeMetadataSchema.safeParse(value)
  if (!parsed.success) return null
  const normalized: MmoommRuntimeMetadata = {}
  if (parsed.data.scene) normalized.scene = parsed.data.scene
  if (parsed.data.visualLab) normalized.visualLab = parsed.data.visualLab
  return Object.keys(normalized).length > 0 ? normalized : null
}

const playCanvasRuntimeManifestMetadataSchema = z
  .object({
    productId: z.literal(MMOOMM_PRODUCT_ID),
    generatedFrom: z.literal('playcanvasProjectStorageModel').optional(),
    sourceProjectChecksum: z
      .string()
      .regex(/^[a-f0-9]{64}$/iu)
      .optional(),
    mmoomm: mmoommRuntimeMetadataSchema.optional()
  })
  .strip()

export const normalizePlayCanvasRuntimeManifestMetadata = (value: unknown): Record<string, unknown> | undefined => {
  const parsed = playCanvasRuntimeManifestMetadataSchema.safeParse(value)
  if (!parsed.success) return undefined

  const normalized: Record<string, unknown> = {}
  normalized.productId = parsed.data.productId
  if (parsed.data.generatedFrom !== undefined) normalized.generatedFrom = parsed.data.generatedFrom
  if (parsed.data.sourceProjectChecksum !== undefined) normalized.sourceProjectChecksum = parsed.data.sourceProjectChecksum
  const mmoomm = parsed.data.mmoomm ? normalizeMmoommRuntimeMetadata(parsed.data.mmoomm) : null
  if (mmoomm) normalized.mmoomm = mmoomm
  return Object.keys(normalized).length > 0 ? normalized : undefined
}

export const resolveRuntimeSceneConfig = (metadata: unknown) => {
  const parsed = playCanvasRuntimeManifestMetadataSchema.safeParse(metadata)
  if (!parsed.success) return undefined

  const scene = parsed.data.mmoomm?.scene
  if (!scene) return undefined

  return {
    ...(scene.objects !== undefined
      ? {
          objects: scene.objects.map(({ id, role, position, scale, selectable }) => ({
            id,
            ...(role !== undefined ? { role } : {}),
            position: { x: position.x, y: position.y, z: position.z },
            scale: { x: scale.x, y: scale.y, z: scale.z },
            ...(selectable !== undefined ? { selectable } : {})
          }))
        }
      : {})
  }
}
