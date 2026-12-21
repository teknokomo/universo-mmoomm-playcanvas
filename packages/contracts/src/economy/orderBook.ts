import { z } from 'zod'

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER

const safeIntegerSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER).refine(Number.isSafeInteger, 'Expected a safe integer')

const positiveSafeIntegerSchema = safeIntegerSchema.min(1)

export const MMOOMM_ORDER_BOOK_PRICE_UNITS_PER_CURRENCY_UNIT = 1_000
export const MMOOMM_ORDER_BOOK_MAX_FILLS_PER_COMMAND = 256

export const mmoommOrderBookUuidV7Schema = z
  .string()
  .uuid()
  .refine((value) => value[14]?.toLowerCase() === '7', {
    message: 'Expected UUID v7'
  })

export const mmoommOrderBookSideSchema = z.enum(['buy', 'sell'])

export const mmoommOrderBookItemCodeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/u)

export const mmoommOrderBookPlaceCommandSchema = z
  .object({
    type: z.literal('place'),
    operationId: mmoommOrderBookUuidV7Schema,
    side: mmoommOrderBookSideSchema,
    itemCode: mmoommOrderBookItemCodeSchema,
    quantity: positiveSafeIntegerSchema,
    limitPriceUnits: positiveSafeIntegerSchema
  })
  .strict()

export const mmoommOrderBookCancelCommandSchema = z
  .object({
    type: z.literal('cancel'),
    operationId: mmoommOrderBookUuidV7Schema,
    orderId: mmoommOrderBookUuidV7Schema
  })
  .strict()

export const mmoommOrderBookCommandSchema = z.discriminatedUnion('type', [
  mmoommOrderBookPlaceCommandSchema,
  mmoommOrderBookCancelCommandSchema
])

export const mmoommOrderBookFillResultSchema = z
  .object({
    restingOrderId: mmoommOrderBookUuidV7Schema,
    quantity: positiveSafeIntegerSchema,
    priceUnits: positiveSafeIntegerSchema,
    totalPriceUnits: positiveSafeIntegerSchema
  })
  .strict()
  .superRefine((fill, context) => {
    if (!Number.isSafeInteger(fill.quantity * fill.priceUnits) || fill.quantity * fill.priceUnits !== fill.totalPriceUnits) {
      context.addIssue({ code: 'custom', path: ['totalPriceUnits'], message: 'Fill total must equal integer price times quantity' })
    }
  })

export const mmoommOrderBookPlaceResultSchema = z
  .object({
    type: z.literal('place'),
    operationId: mmoommOrderBookUuidV7Schema,
    orderId: mmoommOrderBookUuidV7Schema,
    status: z.enum(['open', 'partially_filled', 'filled']),
    filledQuantity: safeIntegerSchema,
    remainingQuantity: safeIntegerSchema,
    fills: z.array(mmoommOrderBookFillResultSchema).max(MMOOMM_ORDER_BOOK_MAX_FILLS_PER_COMMAND),
    releasedMoneyUnits: safeIntegerSchema
  })
  .strict()
  .superRefine((result, context) => {
    const fillTotal = result.fills.reduce((total, fill) => total + fill.quantity, 0)
    if (!Number.isSafeInteger(fillTotal) || fillTotal !== result.filledQuantity) {
      context.addIssue({ code: 'custom', path: ['filledQuantity'], message: 'Filled quantity must equal the fill quantities' })
    }
    if (
      (result.status === 'filled' && (result.filledQuantity === 0 || result.remainingQuantity !== 0)) ||
      (result.status === 'open' && (result.filledQuantity !== 0 || result.remainingQuantity === 0)) ||
      (result.status === 'partially_filled' && (result.filledQuantity === 0 || result.remainingQuantity === 0))
    ) {
      context.addIssue({ code: 'custom', path: ['status'], message: 'Place result status does not match its quantities' })
    }
  })

export const mmoommOrderBookCancelResultSchema = z
  .object({
    type: z.literal('cancel'),
    operationId: mmoommOrderBookUuidV7Schema,
    orderId: mmoommOrderBookUuidV7Schema,
    side: mmoommOrderBookSideSchema,
    cancelledQuantity: positiveSafeIntegerSchema,
    releasedMoneyUnits: safeIntegerSchema,
    releasedItemQuantity: safeIntegerSchema
  })
  .strict()
  .superRefine((result, context) => {
    if ((result.side === 'buy' && result.releasedItemQuantity !== 0) || (result.side === 'sell' && result.releasedMoneyUnits !== 0)) {
      context.addIssue({ code: 'custom', path: ['side'], message: 'Released escrow does not match order side' })
    }
    if (result.side === 'sell' && result.releasedItemQuantity !== result.cancelledQuantity) {
      context.addIssue({
        code: 'custom',
        path: ['releasedItemQuantity'],
        message: 'Cancelled sell quantity must equal released item quantity'
      })
    }
  })

export const mmoommOrderBookCommandResultSchema = z.discriminatedUnion('type', [
  mmoommOrderBookPlaceResultSchema,
  mmoommOrderBookCancelResultSchema
])

const opaqueScopeKeySchema = z
  .string()
  .min(1)
  .max(192)
  .regex(/^[\x21-\x7e]+$/u)

/** Host-resolved context for policy evaluation; none of these fields belong in a client command. */
export const mmoommOrderBookTrustedInputSchema = z
  .object({
    bookScopeKey: opaqueScopeKeySchema,
    accountScope: z
      .object({
        kind: z.enum(['player', 'organization']),
        key: opaqueScopeKeySchema
      })
      .strict(),
    nowMs: safeIntegerSchema,
    newOrderId: mmoommOrderBookUuidV7Schema.optional(),
    availableMoneyUnits: safeIntegerSchema.optional(),
    availableItemQuantity: safeIntegerSchema.optional()
  })
  .strict()

export type MmoommOrderBookSide = z.infer<typeof mmoommOrderBookSideSchema>
export type MmoommOrderBookPlaceCommand = z.infer<typeof mmoommOrderBookPlaceCommandSchema>
export type MmoommOrderBookCancelCommand = z.infer<typeof mmoommOrderBookCancelCommandSchema>
export type MmoommOrderBookCommand = z.infer<typeof mmoommOrderBookCommandSchema>
export type MmoommOrderBookFillResult = z.infer<typeof mmoommOrderBookFillResultSchema>
export type MmoommOrderBookPlaceResult = z.infer<typeof mmoommOrderBookPlaceResultSchema>
export type MmoommOrderBookCancelResult = z.infer<typeof mmoommOrderBookCancelResultSchema>
export type MmoommOrderBookCommandResult = z.infer<typeof mmoommOrderBookCommandResultSchema>
export type MmoommOrderBookTrustedInput = z.infer<typeof mmoommOrderBookTrustedInputSchema>
