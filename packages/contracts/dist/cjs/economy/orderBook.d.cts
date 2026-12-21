import { z } from 'zod';
export declare const MMOOMM_ORDER_BOOK_PRICE_UNITS_PER_CURRENCY_UNIT = 1000;
export declare const MMOOMM_ORDER_BOOK_MAX_FILLS_PER_COMMAND = 256;
export declare const mmoommOrderBookUuidV7Schema: z.ZodString;
export declare const mmoommOrderBookSideSchema: z.ZodEnum<{
    sell: "sell";
    buy: "buy";
}>;
export declare const mmoommOrderBookItemCodeSchema: z.ZodString;
export declare const mmoommOrderBookPlaceCommandSchema: z.ZodObject<{
    type: z.ZodLiteral<"place">;
    operationId: z.ZodString;
    side: z.ZodEnum<{
        sell: "sell";
        buy: "buy";
    }>;
    itemCode: z.ZodString;
    quantity: z.ZodNumber;
    limitPriceUnits: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommOrderBookCancelCommandSchema: z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    operationId: z.ZodString;
    orderId: z.ZodString;
}, z.core.$strict>;
export declare const mmoommOrderBookCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"place">;
    operationId: z.ZodString;
    side: z.ZodEnum<{
        sell: "sell";
        buy: "buy";
    }>;
    itemCode: z.ZodString;
    quantity: z.ZodNumber;
    limitPriceUnits: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    operationId: z.ZodString;
    orderId: z.ZodString;
}, z.core.$strict>], "type">;
export declare const mmoommOrderBookFillResultSchema: z.ZodObject<{
    restingOrderId: z.ZodString;
    quantity: z.ZodNumber;
    priceUnits: z.ZodNumber;
    totalPriceUnits: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommOrderBookPlaceResultSchema: z.ZodObject<{
    type: z.ZodLiteral<"place">;
    operationId: z.ZodString;
    orderId: z.ZodString;
    status: z.ZodEnum<{
        open: "open";
        partially_filled: "partially_filled";
        filled: "filled";
    }>;
    filledQuantity: z.ZodNumber;
    remainingQuantity: z.ZodNumber;
    fills: z.ZodArray<z.ZodObject<{
        restingOrderId: z.ZodString;
        quantity: z.ZodNumber;
        priceUnits: z.ZodNumber;
        totalPriceUnits: z.ZodNumber;
    }, z.core.$strict>>;
    releasedMoneyUnits: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommOrderBookCancelResultSchema: z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    operationId: z.ZodString;
    orderId: z.ZodString;
    side: z.ZodEnum<{
        sell: "sell";
        buy: "buy";
    }>;
    cancelledQuantity: z.ZodNumber;
    releasedMoneyUnits: z.ZodNumber;
    releasedItemQuantity: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommOrderBookCommandResultSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"place">;
    operationId: z.ZodString;
    orderId: z.ZodString;
    status: z.ZodEnum<{
        open: "open";
        partially_filled: "partially_filled";
        filled: "filled";
    }>;
    filledQuantity: z.ZodNumber;
    remainingQuantity: z.ZodNumber;
    fills: z.ZodArray<z.ZodObject<{
        restingOrderId: z.ZodString;
        quantity: z.ZodNumber;
        priceUnits: z.ZodNumber;
        totalPriceUnits: z.ZodNumber;
    }, z.core.$strict>>;
    releasedMoneyUnits: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    operationId: z.ZodString;
    orderId: z.ZodString;
    side: z.ZodEnum<{
        sell: "sell";
        buy: "buy";
    }>;
    cancelledQuantity: z.ZodNumber;
    releasedMoneyUnits: z.ZodNumber;
    releasedItemQuantity: z.ZodNumber;
}, z.core.$strict>], "type">;
/** Host-resolved context for policy evaluation; none of these fields belong in a client command. */
export declare const mmoommOrderBookTrustedInputSchema: z.ZodObject<{
    bookScopeKey: z.ZodString;
    accountScope: z.ZodObject<{
        kind: z.ZodEnum<{
            player: "player";
            organization: "organization";
        }>;
        key: z.ZodString;
    }, z.core.$strict>;
    nowMs: z.ZodNumber;
    newOrderId: z.ZodOptional<z.ZodString>;
    availableMoneyUnits: z.ZodOptional<z.ZodNumber>;
    availableItemQuantity: z.ZodOptional<z.ZodNumber>;
}, z.core.$strict>;
export type MmoommOrderBookSide = z.infer<typeof mmoommOrderBookSideSchema>;
export type MmoommOrderBookPlaceCommand = z.infer<typeof mmoommOrderBookPlaceCommandSchema>;
export type MmoommOrderBookCancelCommand = z.infer<typeof mmoommOrderBookCancelCommandSchema>;
export type MmoommOrderBookCommand = z.infer<typeof mmoommOrderBookCommandSchema>;
export type MmoommOrderBookFillResult = z.infer<typeof mmoommOrderBookFillResultSchema>;
export type MmoommOrderBookPlaceResult = z.infer<typeof mmoommOrderBookPlaceResultSchema>;
export type MmoommOrderBookCancelResult = z.infer<typeof mmoommOrderBookCancelResultSchema>;
export type MmoommOrderBookCommandResult = z.infer<typeof mmoommOrderBookCommandResultSchema>;
export type MmoommOrderBookTrustedInput = z.infer<typeof mmoommOrderBookTrustedInputSchema>;
//# sourceMappingURL=orderBook.d.ts.map