import { z } from 'zod'

export const MMOOMM_STRUCTURE_PLACEMENT_COMMAND_NAMES = ['mmoomm.structure-placement.snapshot', 'mmoomm.structure-placement.place'] as const

export const MMOOMM_STRUCTURE_PLACEMENT_UPDATED_MESSAGE_TYPE = 'mmoomm_structure_placement_updated' as const

const uuidV7Schema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
const codeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u)
const coordinateSchema = z.number().int().min(-1_000_000_000).max(1_000_000_000)
const localizedTextSchema = z.strictObject({
  en: z.string().trim().min(1).max(120),
  ru: z.string().trim().min(1).max(120)
})

export const mmoommStructurePlacementPayloadByCommand = {
  'mmoomm.structure-placement.snapshot': z.strictObject({}),
  'mmoomm.structure-placement.place': z.strictObject({ blueprintCode: codeSchema })
} as const

const structurePlacementRuntimeCommandBase = {
  contractVersion: z.literal(1),
  operationId: uuidV7Schema,
  scope: z.literal('runtime')
} as const

export const mmoommStructurePlacementRuntimeCommandSchema = z.discriminatedUnion('commandName', [
  z.strictObject({
    ...structurePlacementRuntimeCommandBase,
    commandName: z.literal('mmoomm.structure-placement.snapshot'),
    payload: mmoommStructurePlacementPayloadByCommand['mmoomm.structure-placement.snapshot']
  }),
  z.strictObject({
    ...structurePlacementRuntimeCommandBase,
    commandName: z.literal('mmoomm.structure-placement.place'),
    payload: mmoommStructurePlacementPayloadByCommand['mmoomm.structure-placement.place']
  })
])

export type MmoommStructurePlacementRuntimeCommand = z.infer<typeof mmoommStructurePlacementRuntimeCommandSchema>

const structureCostSnapshotSchema = z.strictObject({
  itemName: localizedTextSchema,
  requiredQuantity: z.number().int().min(1).max(1_000_000_000),
  availableQuantity: z.number().int().min(0).max(1_000_000_000)
})

const structureBlueprintSnapshotSchema = z.strictObject({
  blueprintCode: codeSchema,
  name: localizedTextSchema,
  description: localizedTextSchema,
  availableAtCurrentPosition: z.boolean(),
  costs: z.array(structureCostSnapshotSchema).min(1).max(32)
})

export const mmoommStructurePlacementSnapshotSchema = z.strictObject({
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  serverNowMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  worldName: localizedTextSchema,
  blueprints: z.array(structureBlueprintSnapshotSchema).max(64),
  placements: z
    .array(
      z.strictObject({
        placementId: uuidV7Schema,
        blueprintCode: codeSchema,
        zoneCode: codeSchema,
        position: z.strictObject({ x: coordinateSchema, y: coordinateSchema, z: coordinateSchema }),
        collisionRadiusMm: z.number().int().min(1).max(1_000_000),
        name: localizedTextSchema,
        placedAtMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
      })
    )
    .max(500)
})

export type MmoommStructurePlacementSnapshot = z.infer<typeof mmoommStructurePlacementSnapshotSchema>

const structurePlacementUpdatedSchema = z.strictObject({
  operationId: uuidV7Schema,
  revision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  placement: z.strictObject({
    placementId: uuidV7Schema,
    blueprintCode: codeSchema,
    zoneCode: codeSchema,
    position: z.strictObject({ x: coordinateSchema, y: coordinateSchema, z: coordinateSchema }),
    collisionRadiusMm: z.number().int().min(1).max(1_000_000),
    placedAtMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
  })
})

export const mmoommStructurePlacementUpdatedMessageSchema = structurePlacementUpdatedSchema
export type MmoommStructurePlacementUpdatedMessage = z.infer<typeof mmoommStructurePlacementUpdatedMessageSchema>
