import type { EconomyErrorCode, EconomyMarketEntry, EconomyMarketSide, EconomyTradeRequest } from '@teknokomo/mmoomm-contracts';
import { type MmoommPosition } from './geometry.d.ts';
import { type EconomyPolicyResult } from './types.d.ts';
export type EconomyTradeKind = 'buy' | 'sell';
export type MmoommMarketRule = Readonly<{
    side: EconomyMarketSide;
    priceConstant: 'OrePricePerKg' | 'FuelPricePerLiter';
    fallbackUnit: string;
}>;
export declare const MMOOMM_MARKET_RULES: {
    readonly ORE: {
        readonly side: "sell";
        readonly priceConstant: "OrePricePerKg";
        readonly fallbackUnit: "Kg";
    };
    readonly FUEL: {
        readonly side: "buy";
        readonly priceConstant: "FuelPricePerLiter";
        readonly fallbackUnit: "Liter";
    };
};
export declare const MMOOMM_ORE_NOMENCLATURE_CODE = "ORE";
export type MarketPriceConstants = Readonly<Record<string, number>>;
export type MarketNomenclature = Readonly<{
    code: string;
    name: string;
    unit: string | null;
}>;
export type MmoommCargoSummary = Readonly<{
    quantities: readonly Readonly<{
        nomenclatureCode: string;
        quantity: number;
        massPerUnitKg: number;
        massKg: number;
    }>[];
    quantityByCode: Readonly<Record<string, number>>;
    usedKg: number;
}>;
export type TradePolicyFailureCode = Extract<EconomyErrorCode, 'ECONOMY_INVALID_QUANTITY' | 'ECONOMY_NOT_AT_STATION' | 'ECONOMY_UNKNOWN_NOMENCLATURE' | 'ECONOMY_MARKET_DISABLED' | 'ECONOMY_INSUFFICIENT_CARGO' | 'ECONOMY_INSUFFICIENT_FUNDS' | 'ECONOMY_CAPACITY_EXCEEDED'>;
export type TradeOperationIntent = Readonly<{
    operationTypeCode: 'Buy' | 'Sell';
    operationKind: 'Buy' | 'Sell';
    quantity: number;
    unitPrice: number;
    totalPrice: number;
}>;
export type TradePolicyInput = Readonly<{
    kind: EconomyTradeKind;
    request: Pick<EconomyTradeRequest, 'nomenclatureCode' | 'quantity'>;
    nomenclature: Readonly<{
        code: string;
        massPerUnitKg: number;
    }> | null;
    marketEntry: Pick<EconomyMarketEntry, 'nomenclatureCode' | 'side' | 'price'> | null;
    atStation: boolean;
    marketEnabled: boolean | null;
    walletBalance: number;
    cargoQuantityByCode: Readonly<Record<string, number>>;
    cargoUsedKg: number;
    maxCargoMassKg: number;
}>;
/** Returns the authored MMOOMM market rule for a product nomenclature. */
export declare const getMmoommMarketRule: (nomenclatureCode: string) => MmoommMarketRule | null;
export declare const resolveMmoommNomenclatureUnit: (nomenclatureCode: string, unit: string | null) => string;
/** Applies the product's inclusive three-dimensional station-market radius. */
export declare const isWithinMmoommMarketRadius: (shipPosition: MmoommPosition | null, stationPositions: readonly MmoommPosition[], marketRadiusMeters: number) => boolean;
/** Builds display DTOs from platform-resolved nomenclature rows and constants. */
export declare const buildMmoommMarketEntries: (nomenclature: readonly MarketNomenclature[], prices: MarketPriceConstants) => EconomyPolicyResult<EconomyMarketEntry[], "ECONOMY_MARKET_DISABLED">;
/** Computes cargo mass from normalized ledger totals and nomenclature weights. */
export declare const summarizeMmoommCargo: (rows: readonly Readonly<{
    nomenclatureCode: string;
    quantity: number;
    massPerUnitKg: number;
}>[]) => MmoommCargoSummary;
/**
 * Evaluates a buy or sell against server-resolved market, balance and cargo
 * snapshots. It returns an operation intent; persistence and posting stay with
 * the host.
 */
export declare const evaluateMmoommTrade: (input: TradePolicyInput) => EconomyPolicyResult<TradeOperationIntent, TradePolicyFailureCode>;
//# sourceMappingURL=tradePolicy.d.ts.map