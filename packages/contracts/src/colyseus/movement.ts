import { z } from 'zod'

const mmoommVector3Schema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite()
  })
  .strict()

const movementSequenceSchema = z.number().int().min(1).max(2147483647)
const controllerIdSchema = z.string().trim().min(1).max(128)
const fencingTokenSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)

export const mmoommMovementCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('move_to_point'), target: mmoommVector3Schema }).strict(),
  z.object({ type: z.literal('move_to_object'), objectId: z.string().trim().min(1).max(128) }).strict(),
  z.object({ type: z.literal('stop') }).strict()
])

export type MmoommMovementCommand = z.infer<typeof mmoommMovementCommandSchema>

export const mmoommMovementIntentSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('move_to_point'),
      target: mmoommVector3Schema,
      seq: movementSequenceSchema,
      controllerId: controllerIdSchema,
      fencingToken: fencingTokenSchema
    })
    .strict(),
  z
    .object({
      type: z.literal('move_to_object'),
      objectId: z.string().trim().min(1).max(128),
      seq: movementSequenceSchema,
      controllerId: controllerIdSchema,
      fencingToken: fencingTokenSchema
    })
    .strict(),
  z
    .object({
      type: z.literal('stop'),
      seq: movementSequenceSchema,
      controllerId: controllerIdSchema,
      fencingToken: fencingTokenSchema
    })
    .strict()
])

export type MmoommMovementIntent = z.infer<typeof mmoommMovementIntentSchema>
