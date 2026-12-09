import { z } from 'zod'

export const MMOOMM_SHIP_OPERATIONS_COMMAND_NAMES = [
  'mmoomm.ship.operations.snapshot',
  'mmoomm.ship.inventory.transfer',
  'mmoomm.ship.fitting.preview',
  'mmoomm.ship.fitting.apply',
  'mmoomm.ship.fitting.preset.save',
  'mmoomm.ship.fitting.preset.apply'
] as const

export const mmoommShipOperationsUuidV7Schema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)

const codeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z][A-Za-z0-9_-]*$/u)
const localizedNameSchema = z.object({ en: z.string().min(1).max(120), ru: z.string().min(1).max(120) }).strict()
const quantitySchema = z.number().int().min(1).max(1_000_000)

export const mmoommShipItemDefinitionSchema = z
  .object({
    itemCode: codeSchema,
    name: localizedNameSchema,
    category: z.enum(['ore', 'component', 'fuel', 'goods', 'equipment']),
    unitCode: codeSchema,
    massGrams: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    volumeMilliliters: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    isStackable: z.boolean(),
    compatibleSlotKinds: z.array(codeSchema).max(16),
    allowedShipModelCodes: z.array(codeSchema).max(64),
    powerDraw: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    cargoMassBonusGrams: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    cargoVolumeBonusMilliliters: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
  })
  .strict()

export const mmoommShipSlotSchema = z
  .object({
    code: codeSchema,
    kind: codeSchema,
    name: localizedNameSchema,
    maxPowerDraw: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
  })
  .strict()

export const mmoommShipModelSchema = z
  .object({
    modelCode: codeSchema,
    name: localizedNameSchema,
    cargoMassCapacityGrams: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    cargoVolumeCapacityMilliliters: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    powerCapacity: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    slots: z.array(mmoommShipSlotSchema).min(1).max(16)
  })
  .strict()

export const mmoommShipCargoEntrySchema = z.object({ itemCode: codeSchema, quantity: quantitySchema }).strict()

export const mmoommShipFittingEntrySchema = z
  .object({
    slotCode: codeSchema,
    slotName: localizedNameSchema,
    itemCode: codeSchema.nullable(),
    itemName: localizedNameSchema.nullable()
  })
  .strict()

export const mmoommShipOperationsPresetSchema = z
  .object({ presetId: mmoommShipOperationsUuidV7Schema, name: z.string().trim().min(1).max(80) })
  .strict()

export const mmoommShipOperationsSnapshotSchema = z
  .object({
    shipId: mmoommShipOperationsUuidV7Schema,
    shipName: localizedNameSchema,
    model: mmoommShipModelSchema,
    items: z.array(mmoommShipItemDefinitionSchema).max(500),
    cargo: z.array(mmoommShipCargoEntrySchema).max(500),
    fitting: z.array(mmoommShipFittingEntrySchema).max(16),
    presets: z.array(mmoommShipOperationsPresetSchema).max(20),
    capacity: z
      .object({
        massGrams: z.number().int().nonnegative(),
        massCapacityGrams: z.number().int().positive(),
        volumeMilliliters: z.number().int().nonnegative(),
        volumeCapacityMilliliters: z.number().int().positive()
      })
      .strict(),
    power: z.object({ used: z.number().int().nonnegative(), capacity: z.number().int().nonnegative() }).strict(),
    nearbyStations: z
      .array(
        z
          .object({
            stationId: mmoommShipOperationsUuidV7Schema,
            name: localizedNameSchema,
            inventory: z.array(mmoommShipCargoEntrySchema).max(500)
          })
          .strict()
      )
      .max(20)
  })
  .strict()

const fitAssignmentSchema = z
  .object({ slotCode: codeSchema, itemCode: codeSchema.nullable() })
  .strict()
  .array()
  .min(1)
  .max(16)
  .refine((assignments) => new Set(assignments.map((entry) => entry.slotCode)).size === assignments.length)

const payloadByCommand = {
  'mmoomm.ship.operations.snapshot': z.object({ shipId: mmoommShipOperationsUuidV7Schema }).strict(),
  'mmoomm.ship.inventory.transfer': z
    .object({
      shipId: mmoommShipOperationsUuidV7Schema,
      stationId: mmoommShipOperationsUuidV7Schema,
      direction: z.enum(['to_ship', 'to_station']),
      itemCode: codeSchema,
      quantity: quantitySchema
    })
    .strict(),
  'mmoomm.ship.fitting.preview': z.object({ shipId: mmoommShipOperationsUuidV7Schema, assignments: fitAssignmentSchema }).strict(),
  'mmoomm.ship.fitting.apply': z.object({ shipId: mmoommShipOperationsUuidV7Schema, assignments: fitAssignmentSchema }).strict(),
  'mmoomm.ship.fitting.preset.save': z
    .object({ shipId: mmoommShipOperationsUuidV7Schema, name: z.string().trim().min(1).max(80), assignments: fitAssignmentSchema })
    .strict(),
  'mmoomm.ship.fitting.preset.apply': z
    .object({ shipId: mmoommShipOperationsUuidV7Schema, presetId: mmoommShipOperationsUuidV7Schema })
    .strict()
} as const

const shipOperationsCommandBase = {
  contractVersion: z.literal(1),
  operationId: mmoommShipOperationsUuidV7Schema,
  scope: z.literal('runtime')
} as const

export const mmoommShipOperationsCommandSchema = z.discriminatedUnion('commandName', [
  z
    .object({
      ...shipOperationsCommandBase,
      commandName: z.literal('mmoomm.ship.operations.snapshot'),
      payload: payloadByCommand['mmoomm.ship.operations.snapshot']
    })
    .strict(),
  z
    .object({
      ...shipOperationsCommandBase,
      commandName: z.literal('mmoomm.ship.inventory.transfer'),
      payload: payloadByCommand['mmoomm.ship.inventory.transfer']
    })
    .strict(),
  z
    .object({
      ...shipOperationsCommandBase,
      commandName: z.literal('mmoomm.ship.fitting.preview'),
      payload: payloadByCommand['mmoomm.ship.fitting.preview']
    })
    .strict(),
  z
    .object({
      ...shipOperationsCommandBase,
      commandName: z.literal('mmoomm.ship.fitting.apply'),
      payload: payloadByCommand['mmoomm.ship.fitting.apply']
    })
    .strict(),
  z
    .object({
      ...shipOperationsCommandBase,
      commandName: z.literal('mmoomm.ship.fitting.preset.save'),
      payload: payloadByCommand['mmoomm.ship.fitting.preset.save']
    })
    .strict(),
  z
    .object({
      ...shipOperationsCommandBase,
      commandName: z.literal('mmoomm.ship.fitting.preset.apply'),
      payload: payloadByCommand['mmoomm.ship.fitting.preset.apply']
    })
    .strict()
])

export type MmoommShipOperationsCommand = z.infer<typeof mmoommShipOperationsCommandSchema>
export type MmoommShipItemDefinition = z.infer<typeof mmoommShipItemDefinitionSchema>
export type MmoommShipModel = z.infer<typeof mmoommShipModelSchema>
export type MmoommShipOperationsSnapshot = z.infer<typeof mmoommShipOperationsSnapshotSchema>
export type MmoommShipFitAssignment = z.infer<typeof fitAssignmentSchema>[number]

export const mmoommShipOperationsFailureCodeSchema = z.enum([
  'INVALID_COMMAND',
  'SHIP_NOT_FOUND',
  'SHIP_NOT_OWNED',
  'CATALOG_UNAVAILABLE',
  'SHIP_STATE_CONFLICT',
  'ITEM_UNAVAILABLE',
  'INSUFFICIENT_STOCK',
  'CARGO_MASS_LIMIT',
  'CARGO_VOLUME_LIMIT',
  'INVALID_SLOT',
  'INCOMPATIBLE_ITEM',
  'INSUFFICIENT_POWER',
  'INSUFFICIENT_SLOT_POWER',
  'PRESET_NOT_FOUND',
  'PRESET_NAME_TAKEN',
  'INVALID_PRESET_NAME',
  'INVALID_QUANTITY',
  'STATION_UNAVAILABLE',
  'STATION_OUT_OF_RANGE',
  'STATION_ACCESS_DENIED',
  'STORAGE_UNAVAILABLE'
])

export type MmoommShipOperationsFailureCode = z.infer<typeof mmoommShipOperationsFailureCodeSchema>

export const mmoommShipFitCalculationSchema = z
  .object({
    massGrams: z.number().int().nonnegative(),
    massCapacityGrams: z.number().int().positive(),
    volumeMilliliters: z.number().int().nonnegative(),
    volumeCapacityMilliliters: z.number().int().positive(),
    powerUsed: z.number().int().nonnegative(),
    powerCapacity: z.number().int().nonnegative()
  })
  .strict()

export const mmoommShipOperationsCommandResponseSchema = z
  .object({
    contractVersion: z.literal(1),
    operationId: mmoommShipOperationsUuidV7Schema,
    status: z.literal('completed'),
    result: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('snapshot'), snapshot: mmoommShipOperationsSnapshotSchema }).strict(),
      z.object({ kind: z.literal('transfer'), snapshot: mmoommShipOperationsSnapshotSchema }).strict(),
      z
        .object({
          kind: z.literal('fit-preview'),
          valid: z.boolean(),
          code: mmoommShipOperationsFailureCodeSchema.optional(),
          calculation: mmoommShipFitCalculationSchema
        })
        .strict(),
      z.object({ kind: z.literal('fit-applied'), snapshot: mmoommShipOperationsSnapshotSchema }).strict(),
      z.object({ kind: z.literal('preset-saved'), snapshot: mmoommShipOperationsSnapshotSchema }).strict(),
      z.object({ kind: z.literal('preset-applied'), snapshot: mmoommShipOperationsSnapshotSchema }).strict()
    ])
  })
  .strict()
