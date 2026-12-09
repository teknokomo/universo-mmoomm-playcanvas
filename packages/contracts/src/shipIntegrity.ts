import { z } from 'zod'

export const MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE = 'mmoomm_ship_integrity_updated' as const

const uuidV7Schema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)

export const mmoommShipIntegrityUpdatedMessageSchema = z
  .strictObject({
    operationId: uuidV7Schema,
    shipId: uuidV7Schema,
    revision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    integrity: z.number().int().min(0).max(100_000),
    maxIntegrity: z.number().int().min(1).max(100_000),
    disabled: z.boolean()
  })
  .refine((message) => message.integrity <= message.maxIntegrity && message.disabled === (message.integrity === 0))

export type MmoommShipIntegrityUpdatedMessage = z.infer<typeof mmoommShipIntegrityUpdatedMessageSchema>
