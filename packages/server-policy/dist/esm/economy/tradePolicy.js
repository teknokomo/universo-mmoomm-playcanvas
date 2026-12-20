import { distance3D } from './geometry.js';
import { policyFailure, policySuccess } from './types.js';
export const MMOOMM_MARKET_RULES = {
    ORE: { side: 'sell', priceConstant: 'OrePricePerKg', fallbackUnit: 'Kg' },
    FUEL: { side: 'buy', priceConstant: 'FuelPricePerLiter', fallbackUnit: 'Liter' }
};
export const MMOOMM_ORE_NOMENCLATURE_CODE = 'ORE';
const NUMERIC_EPSILON = 1e-9;
const MAX_SAFE_DECIMAL_COEFFICIENT = BigInt(Number.MAX_SAFE_INTEGER);
const MAX_SAFE_AMOUNT_EXPONENT = 128;
const MAX_MARKET_TOTAL_PRICE_SCALE = 3;
const normalizeDecimalAmount = (coefficient, scale) => {
    let normalizedCoefficient = coefficient;
    let normalizedScale = scale;
    while (normalizedScale > 0 && normalizedCoefficient % 10n === 0n) {
        normalizedCoefficient /= 10n;
        normalizedScale -= 1;
    }
    return { coefficient: normalizedCoefficient, scale: normalizedScale };
};
const parseSafeDecimalAmount = (value) => {
    const raw = String(value);
    const match = raw.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/iu);
    const integerDigits = match?.[2] ?? '';
    const fractionalDigits = match?.[3] ?? '';
    const exponent = Number(match?.[4] ?? '0');
    if (!match || (!integerDigits && !fractionalDigits) || !Number.isSafeInteger(exponent) || Math.abs(exponent) > MAX_SAFE_AMOUNT_EXPONENT) {
        return null;
    }
    let coefficient = BigInt(`${match[1] === '-' ? '-' : ''}${integerDigits || '0'}${fractionalDigits}`);
    let scale = fractionalDigits.length - exponent;
    if (scale < 0) {
        coefficient *= 10n ** BigInt(-scale);
        scale = 0;
    }
    const decimal = normalizeDecimalAmount(coefficient, scale);
    if (decimal.coefficient <= 0n || decimal.coefficient > MAX_SAFE_DECIMAL_COEFFICIENT)
        return null;
    return decimal;
};
const hasSafeAmountCoefficient = (value) => parseSafeDecimalAmount(value) !== null;
const roundDecimalAmountToScale = (amount, targetScale) => {
    if (amount.scale <= targetScale) {
        return normalizeDecimalAmount(amount.coefficient * 10n ** BigInt(targetScale - amount.scale), targetScale);
    }
    const divisor = 10n ** BigInt(amount.scale - targetScale);
    let coefficient = amount.coefficient / divisor;
    const remainder = amount.coefficient % divisor;
    if (remainder * 2n >= divisor)
        coefficient += 1n;
    return normalizeDecimalAmount(coefficient, targetScale);
};
const multiplySafeDecimalAmounts = (left, right) => {
    const leftDecimal = parseSafeDecimalAmount(left);
    const rightDecimal = parseSafeDecimalAmount(right);
    if (!leftDecimal || !rightDecimal)
        return null;
    const exactProduct = normalizeDecimalAmount(leftDecimal.coefficient * rightDecimal.coefficient, leftDecimal.scale + rightDecimal.scale);
    const product = roundDecimalAmountToScale(exactProduct, MAX_MARKET_TOTAL_PRICE_SCALE);
    if (product.coefficient <= 0n || product.coefficient > MAX_SAFE_DECIMAL_COEFFICIENT) {
        return null;
    }
    const value = Number(`${product.coefficient}e-${product.scale}`);
    const roundTrip = Number.isFinite(value) ? parseSafeDecimalAmount(value) : null;
    if (!roundTrip || roundTrip.coefficient !== product.coefficient || roundTrip.scale !== product.scale)
        return null;
    return value;
};
/** Returns the authored MMOOMM market rule for a product nomenclature. */
export const getMmoommMarketRule = (nomenclatureCode) => MMOOMM_MARKET_RULES[nomenclatureCode] ?? null;
export const resolveMmoommNomenclatureUnit = (nomenclatureCode, unit) => unit?.trim() || getMmoommMarketRule(nomenclatureCode)?.fallbackUnit || nomenclatureCode;
/** Applies the product's inclusive three-dimensional station-market radius. */
export const isWithinMmoommMarketRadius = (shipPosition, stationPositions, marketRadiusMeters) => Boolean(shipPosition &&
    Number.isFinite(marketRadiusMeters) &&
    marketRadiusMeters >= 0 &&
    stationPositions.some((stationPosition) => distance3D(shipPosition, stationPosition) <= marketRadiusMeters));
/** Builds display DTOs from platform-resolved nomenclature rows and constants. */
export const buildMmoommMarketEntries = (nomenclature, prices) => {
    const rowsByCode = new Map(nomenclature.map((row) => [row.code, row]));
    const market = [];
    for (const [code, rule] of Object.entries(MMOOMM_MARKET_RULES)) {
        const row = rowsByCode.get(code);
        if (!row)
            continue;
        const price = prices[rule.priceConstant];
        if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || !hasSafeAmountCoefficient(price)) {
            return policyFailure('ECONOMY_MARKET_DISABLED');
        }
        market.push({
            nomenclatureCode: code,
            nomenclatureName: row.name || code,
            side: rule.side,
            price,
            unit: row.unit?.trim() || rule.fallbackUnit
        });
    }
    return policySuccess(market);
};
/** Computes cargo mass from normalized ledger totals and nomenclature weights. */
export const summarizeMmoommCargo = (rows) => {
    const quantityByCode = new Map();
    const massPerUnitByCode = new Map();
    for (const row of rows) {
        const code = row.nomenclatureCode.trim();
        if (!code)
            continue;
        const quantity = Number.isFinite(row.quantity) ? row.quantity : 0;
        const massPerUnitKg = Number.isFinite(row.massPerUnitKg) ? row.massPerUnitKg : 0;
        quantityByCode.set(code, (quantityByCode.get(code) ?? 0) + quantity);
        massPerUnitByCode.set(code, massPerUnitKg);
    }
    const quantities = Object.fromEntries(quantityByCode);
    const summaryRows = [...quantityByCode].map(([code, quantity]) => {
        const massPerUnitKg = massPerUnitByCode.get(code) ?? 0;
        return {
            nomenclatureCode: code,
            quantity,
            massPerUnitKg,
            massKg: Math.max(0, quantity * massPerUnitKg)
        };
    });
    const usedKg = summaryRows.reduce((total, row) => total + row.massKg, 0);
    return { quantities: summaryRows, quantityByCode: quantities, usedKg };
};
/**
 * Evaluates a buy or sell against server-resolved market, balance and cargo
 * snapshots. It returns an operation intent; persistence and posting stay with
 * the host.
 */
export const evaluateMmoommTrade = (input) => {
    const { kind, request, marketEntry } = input;
    const quantity = request.quantity;
    if (!input.atStation)
        return policyFailure('ECONOMY_NOT_AT_STATION');
    if (input.marketEnabled === false)
        return policyFailure('ECONOMY_MARKET_DISABLED');
    if (!Number.isFinite(quantity) || quantity <= 0 || !hasSafeAmountCoefficient(quantity)) {
        return policyFailure('ECONOMY_INVALID_QUANTITY');
    }
    if (!input.nomenclature || input.nomenclature.code !== request.nomenclatureCode) {
        return policyFailure('ECONOMY_UNKNOWN_NOMENCLATURE');
    }
    if (!request.nomenclatureCode.trim())
        return policyFailure('ECONOMY_UNKNOWN_NOMENCLATURE');
    if (!marketEntry || marketEntry.nomenclatureCode !== request.nomenclatureCode || marketEntry.side !== kind) {
        return policyFailure('ECONOMY_MARKET_DISABLED');
    }
    if (!Number.isFinite(marketEntry.price) || marketEntry.price <= 0 || !hasSafeAmountCoefficient(marketEntry.price)) {
        return policyFailure('ECONOMY_MARKET_DISABLED');
    }
    const totalPrice = multiplySafeDecimalAmounts(quantity, marketEntry.price);
    if (totalPrice === null) {
        return policyFailure('ECONOMY_INVALID_QUANTITY');
    }
    if (kind === 'sell') {
        const ownedQuantity = Object.hasOwn(input.cargoQuantityByCode, request.nomenclatureCode)
            ? input.cargoQuantityByCode[request.nomenclatureCode] ?? 0
            : 0;
        if (!Number.isFinite(ownedQuantity) || ownedQuantity + NUMERIC_EPSILON < quantity) {
            return policyFailure('ECONOMY_INSUFFICIENT_CARGO');
        }
    }
    else {
        if (!Number.isFinite(input.walletBalance) || input.walletBalance + NUMERIC_EPSILON < totalPrice) {
            return policyFailure('ECONOMY_INSUFFICIENT_FUNDS');
        }
        if (!Number.isFinite(input.nomenclature.massPerUnitKg) ||
            input.nomenclature.massPerUnitKg < 0 ||
            !Number.isFinite(input.cargoUsedKg) ||
            !Number.isFinite(input.maxCargoMassKg)) {
            return policyFailure('ECONOMY_MARKET_DISABLED');
        }
        const addedMassKg = quantity * input.nomenclature.massPerUnitKg;
        if (!Number.isFinite(addedMassKg) || input.cargoUsedKg + addedMassKg > input.maxCargoMassKg + NUMERIC_EPSILON) {
            return policyFailure('ECONOMY_CAPACITY_EXCEEDED');
        }
    }
    const operationTypeCode = kind === 'sell' ? 'Sell' : 'Buy';
    return policySuccess({
        operationTypeCode,
        operationKind: operationTypeCode,
        quantity,
        unitPrice: marketEntry.price,
        totalPrice
    });
};
//# sourceMappingURL=tradePolicy.js.map