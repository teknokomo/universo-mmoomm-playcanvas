import { z } from 'zod';
export declare const MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS = 256;
/** Maximum in-policy replay window; the authenticated host owns durable runtime command receipts. */
export declare const MAX_MMOOMM_ORDER_BOOK_OPERATIONS = 512;
export declare const MAX_MMOOMM_ORDER_BOOK_FILLS_PER_COMMAND = 256;
export declare const MAX_MMOOMM_ORDER_BOOK_FINGERPRINT_LENGTH = 512;
declare const accountScopeSchema: z.ZodObject<{
    kind: z.ZodEnum<{
        player: "player";
        organization: "organization";
    }>;
    key: z.ZodString;
}, z.core.$strict>;
declare const commandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"place">;
    operationId: z.ZodString;
    side: z.ZodEnum<{
        buy: "buy";
        sell: "sell";
    }>;
    itemCode: z.ZodString;
    quantity: z.ZodNumber;
    limitPriceUnits: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    operationId: z.ZodString;
    orderId: z.ZodString;
}, z.core.$strict>], "type">;
declare const commandResultSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        buy: "buy";
        sell: "sell";
    }>;
    cancelledQuantity: z.ZodNumber;
    releasedMoneyUnits: z.ZodNumber;
    releasedItemQuantity: z.ZodNumber;
}, z.core.$strict>], "type">;
declare const orderSchema: z.ZodObject<{
    orderId: z.ZodString;
    accountScope: z.ZodObject<{
        kind: z.ZodEnum<{
            player: "player";
            organization: "organization";
        }>;
        key: z.ZodString;
    }, z.core.$strict>;
    side: z.ZodEnum<{
        buy: "buy";
        sell: "sell";
    }>;
    itemCode: z.ZodString;
    originalQuantity: z.ZodNumber;
    remainingQuantity: z.ZodNumber;
    limitPriceUnits: z.ZodNumber;
    createdAtMs: z.ZodNumber;
    sequence: z.ZodNumber;
}, z.core.$strict>;
declare const operationSchema: z.ZodObject<{
    operationId: z.ZodString;
    accountScope: z.ZodObject<{
        kind: z.ZodEnum<{
            player: "player";
            organization: "organization";
        }>;
        key: z.ZodString;
    }, z.core.$strict>;
    fingerprint: z.ZodString;
    result: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            buy: "buy";
            sell: "sell";
        }>;
        cancelledQuantity: z.ZodNumber;
        releasedMoneyUnits: z.ZodNumber;
        releasedItemQuantity: z.ZodNumber;
    }, z.core.$strict>], "type">;
    occurredAtMs: z.ZodNumber;
    revision: z.ZodNumber;
}, z.core.$strict>;
declare const stateSchema: z.ZodObject<{
    bookScopeKey: z.ZodString;
    revision: z.ZodNumber;
    nextSequence: z.ZodNumber;
    lastTransitionAtMs: z.ZodNullable<z.ZodNumber>;
    orders: z.ZodArray<z.ZodObject<{
        orderId: z.ZodString;
        accountScope: z.ZodObject<{
            kind: z.ZodEnum<{
                player: "player";
                organization: "organization";
            }>;
            key: z.ZodString;
        }, z.core.$strict>;
        side: z.ZodEnum<{
            buy: "buy";
            sell: "sell";
        }>;
        itemCode: z.ZodString;
        originalQuantity: z.ZodNumber;
        remainingQuantity: z.ZodNumber;
        limitPriceUnits: z.ZodNumber;
        createdAtMs: z.ZodNumber;
        sequence: z.ZodNumber;
    }, z.core.$strict>>;
    operations: z.ZodArray<z.ZodObject<{
        operationId: z.ZodString;
        accountScope: z.ZodObject<{
            kind: z.ZodEnum<{
                player: "player";
                organization: "organization";
            }>;
            key: z.ZodString;
        }, z.core.$strict>;
        fingerprint: z.ZodString;
        result: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
                buy: "buy";
                sell: "sell";
            }>;
            cancelledQuantity: z.ZodNumber;
            releasedMoneyUnits: z.ZodNumber;
            releasedItemQuantity: z.ZodNumber;
        }, z.core.$strict>], "type">;
        occurredAtMs: z.ZodNumber;
        revision: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
declare const trustedInputSchema: z.ZodObject<{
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
export type MmoommOrderBookCommand = z.infer<typeof commandSchema>;
export type MmoommOrderBookCommandResult = z.infer<typeof commandResultSchema>;
export type MmoommOrderBookOrder = z.infer<typeof orderSchema>;
export type MmoommOrderBookOperation = z.infer<typeof operationSchema>;
export type MmoommOrderBookState = z.infer<typeof stateSchema>;
export type MmoommOrderBookTrustedInput = z.infer<typeof trustedInputSchema>;
export type MmoommOrderBookAccountScope = z.infer<typeof accountScopeSchema>;
export type MmoommOrderBookFailureCode = 'INVALID_INPUT' | 'INVALID_STATE' | 'INVALID_COMMAND' | 'INVALID_TRUSTED_INPUT' | 'BOOK_SCOPE_MISMATCH' | 'ACCOUNT_SCOPE_MISMATCH' | 'OPERATION_ID_CONFLICT' | 'ORDER_ID_CONFLICT' | 'ORDER_NOT_FOUND' | 'ORDER_NOT_OPEN' | 'SELF_TRADE' | 'INSUFFICIENT_FUNDS' | 'INSUFFICIENT_ITEMS' | 'ORDER_LIMIT_REACHED' | 'OPERATION_LOG_FULL' | 'TIMESTAMP_OUT_OF_ORDER' | 'AMOUNT_OVERFLOW' | 'REVISION_EXHAUSTED' | 'SEQUENCE_EXHAUSTED';
export type MmoommOrderBookEscrowEffect = Readonly<{
    type: 'reserve_buy_money';
    orderId: string;
    accountScope: MmoommOrderBookAccountScope;
    amountUnits: number;
}> | Readonly<{
    type: 'reserve_sell_items';
    orderId: string;
    accountScope: MmoommOrderBookAccountScope;
    itemCode: string;
    quantity: number;
}> | Readonly<{
    type: 'settle_fill';
    makerOrderId: string;
    takerOrderId: string;
    buyerAccountScope: MmoommOrderBookAccountScope;
    sellerAccountScope: MmoommOrderBookAccountScope;
    itemCode: string;
    quantity: number;
    priceUnits: number;
    totalPriceUnits: number;
    buyerEscrowDebitUnits: number;
    buyerRefundUnits: number;
}> | Readonly<{
    type: 'release_buy_money';
    orderId: string;
    accountScope: MmoommOrderBookAccountScope;
    amountUnits: number;
}> | Readonly<{
    type: 'release_sell_items';
    orderId: string;
    accountScope: MmoommOrderBookAccountScope;
    itemCode: string;
    quantity: number;
}>;
export type MmoommOrderBookHostCommand = Readonly<{
    type: 'compare_and_set_order_book';
    expectedRevision: number;
    nextState: MmoommOrderBookState;
    effects: readonly MmoommOrderBookEscrowEffect[];
}>;
export type MmoommOrderBookTransitionResult = Readonly<{
    ok: true;
    state: MmoommOrderBookState;
    result: MmoommOrderBookCommandResult;
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly MmoommOrderBookHostCommand[];
}> | Readonly<{
    ok: false;
    code: MmoommOrderBookFailureCode;
    hostCommands: readonly [];
}>;
export declare const createEmptyMmoommOrderBookState: (bookScopeKey: string) => MmoommOrderBookState;
/** Applies one strict order-book command to host-resolved state and account snapshots. */
export declare const transitionMmoommOrderBook: (input: unknown) => MmoommOrderBookTransitionResult;
export {};
//# sourceMappingURL=orderBookPolicy.d.ts.map