import type { MmoommBrowserUiLocale, localizeUiText } from './localization.js';
import { type MmoommBrowserOrganizationClient } from './organizationPanelContracts.js';
export type MmoommMarketAccountType = 'player' | 'organization';
export type MmoommMarketSide = 'buy' | 'sell';
export type MmoommMarketCommandName = 'mmoomm.market.orderbook.snapshot' | 'mmoomm.market.order.place' | 'mmoomm.market.order.cancel';
export type MmoommMarketPayloads = {
    'mmoomm.market.orderbook.snapshot': Readonly<{
        itemCode?: string;
        accountType: MmoommMarketAccountType;
        organizationId?: string;
    }>;
    'mmoomm.market.order.place': Readonly<{
        accountType: MmoommMarketAccountType;
        organizationId?: string;
        side: MmoommMarketSide;
        itemCode: string;
        quantity: number;
        limitPriceUnits: number;
    }>;
    'mmoomm.market.order.cancel': Readonly<{
        orderId: string;
    }>;
};
export type MmoommMarketCommand = {
    [Name in MmoommMarketCommandName]: Readonly<{
        contractVersion: 1;
        operationId: string;
        scope: 'runtime';
        commandName: Name;
        payload: MmoommMarketPayloads[Name];
    }>;
}[MmoommMarketCommandName];
/** Host-owned authenticated market capability; product UI receives no credentials or user identity. */
export interface MmoommBrowserMarketClient {
    execute(command: MmoommMarketCommand): Promise<unknown>;
    createOperationId(): string;
    loadPendingMutation(): unknown;
    persistPendingMutation(command: MarketMutationCommand): void;
    clearPendingMutation(): void;
    dispose(): void;
}
export interface MmoommMarketPanelHandle {
    refresh(): void;
    dispose(): void;
}
type LocalizedName = Readonly<{
    en: string;
    ru: string;
}>;
export type MarketCopyKey = Parameters<typeof localizeUiText>[0];
export type MarketCatalogEntry = Readonly<{
    code: string;
    unitCode: string;
    name: LocalizedName;
}>;
export type MarketDepthLevel = Readonly<{
    priceUnits: number;
    quantity: number;
    orderCount: number;
}>;
export type MarketOwnOrder = Readonly<{
    orderId: string;
    side: MmoommMarketSide;
    quantity: number;
    remainingQuantity: number;
    limitPriceUnits: number;
}>;
export type MarketSnapshot = Readonly<{
    marketCode: string;
    currencyCode: string;
    itemCode: string;
    priceUnitsPerCurrencyUnit: 1000;
    catalog: readonly MarketCatalogEntry[];
    account: Readonly<{
        type: MmoommMarketAccountType;
        balanceMinorUnits: string;
        itemQuantity: number;
    }>;
    bids: readonly MarketDepthLevel[];
    asks: readonly MarketDepthLevel[];
    ownOrders: readonly MarketOwnOrder[];
}>;
export type MarketMutationCommand = Extract<MmoommMarketCommand, {
    commandName: 'mmoomm.market.order.place' | 'mmoomm.market.order.cancel';
}>;
export declare const MAX_MARKET_ORDER_QUANTITY = 1000000;
export declare const PRICE_UNITS_PER_CURRENCY_UNIT = 1000;
export declare const isMarketMutationCommand: (value: unknown) => value is MarketMutationCommand;
export declare const isMarketSnapshot: (value: unknown) => value is MarketSnapshot;
export declare const isMarketMutationResult: (value: unknown, command: MarketMutationCommand) => boolean;
/** Parse user-facing decimal currency text into exact integer thousandths, without floating-point rounding. */
export declare const parseCurrencyAmountToUnits: (value: string) => number | null;
export declare const formatCurrencyUnits: (value: string | number, locale: MmoommBrowserUiLocale) => string;
export declare const createMarketCommand: <Name extends MmoommMarketCommandName>(client: MmoommBrowserMarketClient, commandName: Name, payload: MmoommMarketPayloads[Name]) => Extract<MmoommMarketCommand, {
    commandName: Name;
}>;
export declare const unwrapMarketCommandResult: (value: unknown, operationId: string) => Record<string, unknown> | null;
/** A 4xx HTTP response is a definitive refusal; transport and server failures remain uncertain. */
export declare const isDefinitiveMarketHttpRejection: (value: unknown) => boolean;
export declare const loadMarketOrganizationChoices: (client: MmoommBrowserOrganizationClient, createOperationId: () => string) => Promise<readonly Readonly<{
    organizationId: string;
    name: string;
    role: "owner" | "manager";
}>[]>;
export {};
