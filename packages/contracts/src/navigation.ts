import { z } from 'zod'

export const MMOOMM_NAVIGATION_COMMAND_NAME = 'mmoomm.navigation.snapshot' as const

export const mmoommNavigationUuidV7Schema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)

const localizedNameSchema = z.object({ en: z.string().trim().min(1).max(256), ru: z.string().trim().min(1).max(256) }).strict()

export const mmoommNavigationCommandSchema = z
  .object({
    contractVersion: z.literal(1),
    operationId: mmoommNavigationUuidV7Schema,
    scope: z.literal('runtime'),
    commandName: z.literal(MMOOMM_NAVIGATION_COMMAND_NAME),
    payload: z.object({}).strict()
  })
  .strict()

export const mmoommNavigationWorldSchema = z
  .object({
    id: mmoommNavigationUuidV7Schema,
    code: z.string().trim().min(1).max(64),
    name: localizedNameSchema,
    isCurrent: z.boolean()
  })
  .strict()

export const mmoommNavigationTransferSchema = z
  .object({
    id: mmoommNavigationUuidV7Schema,
    sourceGateId: mmoommNavigationUuidV7Schema,
    destinationGateId: mmoommNavigationUuidV7Schema,
    status: z.enum(['reserved', 'committed', 'recovering'])
  })
  .strict()

export const mmoommNavigationGateSchema = z
  .object({
    id: mmoommNavigationUuidV7Schema,
    name: localizedNameSchema,
    routeCode: z.string().trim().min(1).max(64),
    destinationGateId: mmoommNavigationUuidV7Schema,
    destinationWorldId: mmoommNavigationUuidV7Schema,
    destinationWorldName: localizedNameSchema,
    distance: z.number().finite().min(0).max(300_000),
    interactionRange: z.number().finite().positive().max(300_000),
    inRange: z.boolean()
  })
  .strict()

const navigationBaseSchema = {
  shipName: localizedNameSchema,
  currentWorld: mmoommNavigationWorldSchema,
  worlds: z.array(mmoommNavigationWorldSchema).min(1).max(64),
  activeTransfer: mmoommNavigationTransferSchema.nullable(),
  hasPilotControl: z.boolean()
}

const noShipResultSchema = z
  .object({ status: z.literal('ship_required'), worlds: z.array(mmoommNavigationWorldSchema).min(1).max(64), gates: z.tuple([]) })
  .strict()

const sessionUnavailableResultSchema = z
  .object({
    ...navigationBaseSchema,
    status: z.literal('session_unavailable'),
    gates: z.tuple([])
  })
  .strict()

const readyResultSchema = z
  .object({
    ...navigationBaseSchema,
    status: z.literal('ready'),
    gates: z.array(mmoommNavigationGateSchema).max(256)
  })
  .strict()

export const mmoommNavigationSnapshotResultSchema = z.discriminatedUnion('status', [
  noShipResultSchema,
  sessionUnavailableResultSchema,
  readyResultSchema
])

export const mmoommNavigationSnapshotResponseSchema = z
  .object({
    contractVersion: z.literal(1),
    operationId: mmoommNavigationUuidV7Schema,
    status: z.literal('completed'),
    result: mmoommNavigationSnapshotResultSchema
  })
  .strict()

export type MmoommNavigationWorld = z.infer<typeof mmoommNavigationWorldSchema>
export type MmoommNavigationTransfer = z.infer<typeof mmoommNavigationTransferSchema>
export type MmoommNavigationGate = z.infer<typeof mmoommNavigationGateSchema>
export type MmoommNavigationSnapshotResult = z.infer<typeof mmoommNavigationSnapshotResultSchema>
export type MmoommNavigationActiveTransfer = MmoommNavigationTransfer
export type MmoommNavigationSnapshot = MmoommNavigationSnapshotResult
