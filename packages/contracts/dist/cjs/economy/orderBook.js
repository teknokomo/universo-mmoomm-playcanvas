"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommOrderBookTrustedInputSchema = exports.mmoommOrderBookCommandResultSchema = exports.mmoommOrderBookCancelResultSchema = exports.mmoommOrderBookPlaceResultSchema = exports.mmoommOrderBookFillResultSchema = exports.mmoommOrderBookCommandSchema = exports.mmoommOrderBookCancelCommandSchema = exports.mmoommOrderBookPlaceCommandSchema = exports.mmoommOrderBookItemCodeSchema = exports.mmoommOrderBookSideSchema = exports.mmoommOrderBookUuidV7Schema = exports.MMOOMM_ORDER_BOOK_MAX_FILLS_PER_COMMAND = exports.MMOOMM_ORDER_BOOK_PRICE_UNITS_PER_CURRENCY_UNIT = void 0;
const zod_1 = require("zod");
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
const safeIntegerSchema = zod_1.z.number().int().min(0).max(MAX_SAFE_INTEGER).refine(Number.isSafeInteger, 'Expected a safe integer');
const positiveSafeIntegerSchema = safeIntegerSchema.min(1);
exports.MMOOMM_ORDER_BOOK_PRICE_UNITS_PER_CURRENCY_UNIT = 1_000;
exports.MMOOMM_ORDER_BOOK_MAX_FILLS_PER_COMMAND = 256;
exports.mmoommOrderBookUuidV7Schema = zod_1.z
    .string()
    .uuid()
    .refine((value) => value[14]?.toLowerCase() === '7', {
    message: 'Expected UUID v7'
});
exports.mmoommOrderBookSideSchema = zod_1.z.enum(['buy', 'sell']);
exports.mmoommOrderBookItemCodeSchema = zod_1.z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/u);
exports.mmoommOrderBookPlaceCommandSchema = zod_1.z
    .object({
    type: zod_1.z.literal('place'),
    operationId: exports.mmoommOrderBookUuidV7Schema,
    side: exports.mmoommOrderBookSideSchema,
    itemCode: exports.mmoommOrderBookItemCodeSchema,
    quantity: positiveSafeIntegerSchema,
    limitPriceUnits: positiveSafeIntegerSchema
})
    .strict();
exports.mmoommOrderBookCancelCommandSchema = zod_1.z
    .object({
    type: zod_1.z.literal('cancel'),
    operationId: exports.mmoommOrderBookUuidV7Schema,
    orderId: exports.mmoommOrderBookUuidV7Schema
})
    .strict();
exports.mmoommOrderBookCommandSchema = zod_1.z.discriminatedUnion('type', [
    exports.mmoommOrderBookPlaceCommandSchema,
    exports.mmoommOrderBookCancelCommandSchema
]);
exports.mmoommOrderBookFillResultSchema = zod_1.z
    .object({
    restingOrderId: exports.mmoommOrderBookUuidV7Schema,
    quantity: positiveSafeIntegerSchema,
    priceUnits: positiveSafeIntegerSchema,
    totalPriceUnits: positiveSafeIntegerSchema
})
    .strict()
    .superRefine((fill, context) => {
    if (!Number.isSafeInteger(fill.quantity * fill.priceUnits) || fill.quantity * fill.priceUnits !== fill.totalPriceUnits) {
        context.addIssue({ code: 'custom', path: ['totalPriceUnits'], message: 'Fill total must equal integer price times quantity' });
    }
});
exports.mmoommOrderBookPlaceResultSchema = zod_1.z
    .object({
    type: zod_1.z.literal('place'),
    operationId: exports.mmoommOrderBookUuidV7Schema,
    orderId: exports.mmoommOrderBookUuidV7Schema,
    status: zod_1.z.enum(['open', 'partially_filled', 'filled']),
    filledQuantity: safeIntegerSchema,
    remainingQuantity: safeIntegerSchema,
    fills: zod_1.z.array(exports.mmoommOrderBookFillResultSchema).max(exports.MMOOMM_ORDER_BOOK_MAX_FILLS_PER_COMMAND),
    releasedMoneyUnits: safeIntegerSchema
})
    .strict()
    .superRefine((result, context) => {
    const fillTotal = result.fills.reduce((total, fill) => total + fill.quantity, 0);
    if (!Number.isSafeInteger(fillTotal) || fillTotal !== result.filledQuantity) {
        context.addIssue({ code: 'custom', path: ['filledQuantity'], message: 'Filled quantity must equal the fill quantities' });
    }
    if ((result.status === 'filled' && (result.filledQuantity === 0 || result.remainingQuantity !== 0)) ||
        (result.status === 'open' && (result.filledQuantity !== 0 || result.remainingQuantity === 0)) ||
        (result.status === 'partially_filled' && (result.filledQuantity === 0 || result.remainingQuantity === 0))) {
        context.addIssue({ code: 'custom', path: ['status'], message: 'Place result status does not match its quantities' });
    }
});
exports.mmoommOrderBookCancelResultSchema = zod_1.z
    .object({
    type: zod_1.z.literal('cancel'),
    operationId: exports.mmoommOrderBookUuidV7Schema,
    orderId: exports.mmoommOrderBookUuidV7Schema,
    side: exports.mmoommOrderBookSideSchema,
    cancelledQuantity: positiveSafeIntegerSchema,
    releasedMoneyUnits: safeIntegerSchema,
    releasedItemQuantity: safeIntegerSchema
})
    .strict()
    .superRefine((result, context) => {
    if ((result.side === 'buy' && result.releasedItemQuantity !== 0) || (result.side === 'sell' && result.releasedMoneyUnits !== 0)) {
        context.addIssue({ code: 'custom', path: ['side'], message: 'Released escrow does not match order side' });
    }
    if (result.side === 'sell' && result.releasedItemQuantity !== result.cancelledQuantity) {
        context.addIssue({
            code: 'custom',
            path: ['releasedItemQuantity'],
            message: 'Cancelled sell quantity must equal released item quantity'
        });
    }
});
exports.mmoommOrderBookCommandResultSchema = zod_1.z.discriminatedUnion('type', [
    exports.mmoommOrderBookPlaceResultSchema,
    exports.mmoommOrderBookCancelResultSchema
]);
const opaqueScopeKeySchema = zod_1.z
    .string()
    .min(1)
    .max(192)
    .regex(/^[\x21-\x7e]+$/u);
/** Host-resolved context for policy evaluation; none of these fields belong in a client command. */
exports.mmoommOrderBookTrustedInputSchema = zod_1.z
    .object({
    bookScopeKey: opaqueScopeKeySchema,
    accountScope: zod_1.z
        .object({
        kind: zod_1.z.enum(['player', 'organization']),
        key: opaqueScopeKeySchema
    })
        .strict(),
    nowMs: safeIntegerSchema,
    newOrderId: exports.mmoommOrderBookUuidV7Schema.optional(),
    availableMoneyUnits: safeIntegerSchema.optional(),
    availableItemQuantity: safeIntegerSchema.optional()
})
    .strict();
//# sourceMappingURL=orderBook.js.map