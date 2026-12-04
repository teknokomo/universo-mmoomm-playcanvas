import type { EconomyErrorCode, EconomyMarketEntry, EconomyMarketSide, EconomyTradeRequest } from '@teknokomo/mmoomm-contracts'
import { distance3D, type MmoommPosition } from './geometry'
import { policyFailure, policySuccess, type EconomyPolicyResult } from './types'

export type EconomyTradeKind = 'buy' | 'sell'

export type MmoommMarketRule = Readonly<{
  side: EconomyMarketSide
  priceConstant: 'OrePricePerKg' | 'FuelPricePerLiter'
  fallbackUnit: string
}>

export const MMOOMM_MARKET_RULES = {
  ORE: { side: 'sell', priceConstant: 'OrePricePerKg', fallbackUnit: 'Kg' },
  FUEL: { side: 'buy', priceConstant: 'FuelPricePerLiter', fallbackUnit: 'Liter' }
} as const satisfies Readonly<Record<string, MmoommMarketRule>>

export const MMOOMM_ORE_NOMENCLATURE_CODE = 'ORE'

export type MarketPriceConstants = Readonly<Record<string, number>>

export type MarketNomenclature = Readonly<{
  code: string
  name: string
  unit: string | null
}>

export type MmoommCargoSummary = Readonly<{
  quantities: readonly Readonly<{
    nomenclatureCode: string
    quantity: number
    massPerUnitKg: number
    massKg: number
  }>[]
  quantityByCode: Readonly<Record<string, number>>
  usedKg: number
}>

export type TradePolicyFailureCode = Extract<
  EconomyErrorCode,
  | 'ECONOMY_INVALID_QUANTITY'
  | 'ECONOMY_NOT_AT_STATION'
  | 'ECONOMY_UNKNOWN_NOMENCLATURE'
  | 'ECONOMY_MARKET_DISABLED'
  | 'ECONOMY_INSUFFICIENT_CARGO'
  | 'ECONOMY_INSUFFICIENT_FUNDS'
  | 'ECONOMY_CAPACITY_EXCEEDED'
>

export type TradeOperationIntent = Readonly<{
  operationTypeCode: 'Buy' | 'Sell'
  operationKind: 'Buy' | 'Sell'
  quantity: number
  unitPrice: number
  totalPrice: number
}>

export type TradePolicyInput = Readonly<{
  kind: EconomyTradeKind
  request: Pick<EconomyTradeRequest, 'nomenclatureCode' | 'quantity'>
  nomenclature: Readonly<{ code: string; massPerUnitKg: number }> | null
  marketEntry: Pick<EconomyMarketEntry, 'nomenclatureCode' | 'side' | 'price'> | null
  atStation: boolean
  marketEnabled: boolean | null
  walletBalance: number
  cargoQuantityByCode: Readonly<Record<string, number>>
  cargoUsedKg: number
  maxCargoMassKg: number
}>

const NUMERIC_EPSILON = 1e-9

/** Returns the authored MMOOMM market rule for a product nomenclature. */
export const getMmoommMarketRule = (nomenclatureCode: string): MmoommMarketRule | null =>
  MMOOMM_MARKET_RULES[nomenclatureCode as keyof typeof MMOOMM_MARKET_RULES] ?? null

export const resolveMmoommNomenclatureUnit = (nomenclatureCode: string, unit: string | null): string =>
  unit?.trim() || getMmoommMarketRule(nomenclatureCode)?.fallbackUnit || nomenclatureCode

/** Applies the product's inclusive three-dimensional station-market radius. */
export const isWithinMmoommMarketRadius = (
  shipPosition: MmoommPosition | null,
  stationPositions: readonly MmoommPosition[],
  marketRadiusMeters: number
): boolean =>
  Boolean(
    shipPosition &&
      Number.isFinite(marketRadiusMeters) &&
      marketRadiusMeters >= 0 &&
      stationPositions.some((stationPosition) => distance3D(shipPosition, stationPosition) <= marketRadiusMeters)
  )

/** Builds display DTOs from platform-resolved nomenclature rows and constants. */
export const buildMmoommMarketEntries = (
  nomenclature: readonly MarketNomenclature[],
  prices: MarketPriceConstants
): EconomyPolicyResult<EconomyMarketEntry[], 'ECONOMY_MARKET_DISABLED'> => {
  const rowsByCode = new Map(nomenclature.map((row) => [row.code, row]))
  const market: EconomyMarketEntry[] = []

  for (const [code, rule] of Object.entries(MMOOMM_MARKET_RULES)) {
    const row = rowsByCode.get(code)
    if (!row) continue

    const price = prices[rule.priceConstant]
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return policyFailure('ECONOMY_MARKET_DISABLED')

    market.push({
      nomenclatureCode: code,
      nomenclatureName: row.name || code,
      side: rule.side,
      price,
      unit: row.unit?.trim() || rule.fallbackUnit
    })
  }

  return policySuccess(market)
}

/** Computes cargo mass from normalized ledger totals and nomenclature weights. */
export const summarizeMmoommCargo = (
  rows: readonly Readonly<{ nomenclatureCode: string; quantity: number; massPerUnitKg: number }>[]
): MmoommCargoSummary => {
  const quantityByCode = new Map<string, number>()
  const massPerUnitByCode = new Map<string, number>()

  for (const row of rows) {
    const code = row.nomenclatureCode.trim()
    if (!code) continue
    const quantity = Number.isFinite(row.quantity) ? row.quantity : 0
    const massPerUnitKg = Number.isFinite(row.massPerUnitKg) ? row.massPerUnitKg : 0
    quantityByCode.set(code, (quantityByCode.get(code) ?? 0) + quantity)
    massPerUnitByCode.set(code, massPerUnitKg)
  }

  const quantities = Object.fromEntries(quantityByCode)
  const summaryRows = [...quantityByCode].map(([code, quantity]) => {
    const massPerUnitKg = massPerUnitByCode.get(code) ?? 0
    return {
      nomenclatureCode: code,
      quantity,
      massPerUnitKg,
      massKg: Math.max(0, quantity * massPerUnitKg)
    }
  })
  const usedKg = summaryRows.reduce((total, row) => total + row.massKg, 0)

  return { quantities: summaryRows, quantityByCode: quantities, usedKg }
}

/**
 * Evaluates a buy or sell against server-resolved market, balance and cargo
 * snapshots. It returns an operation intent; persistence and posting stay with
 * the host.
 */
export const evaluateMmoommTrade = (input: TradePolicyInput): EconomyPolicyResult<TradeOperationIntent, TradePolicyFailureCode> => {
  const { kind, request, marketEntry } = input
  const quantity = request.quantity

  if (!input.atStation) return policyFailure('ECONOMY_NOT_AT_STATION')
  if (input.marketEnabled === false) return policyFailure('ECONOMY_MARKET_DISABLED')
  if (!Number.isFinite(quantity) || quantity <= 0) return policyFailure('ECONOMY_INVALID_QUANTITY')
  if (!input.nomenclature || input.nomenclature.code !== request.nomenclatureCode) {
    return policyFailure('ECONOMY_UNKNOWN_NOMENCLATURE')
  }
  if (!request.nomenclatureCode.trim()) return policyFailure('ECONOMY_UNKNOWN_NOMENCLATURE')
  if (!marketEntry || marketEntry.nomenclatureCode !== request.nomenclatureCode || marketEntry.side !== kind) {
    return policyFailure('ECONOMY_MARKET_DISABLED')
  }
  if (!Number.isFinite(marketEntry.price) || marketEntry.price <= 0) return policyFailure('ECONOMY_MARKET_DISABLED')

  const totalPrice = quantity * marketEntry.price
  if (!Number.isFinite(totalPrice)) return policyFailure('ECONOMY_INVALID_QUANTITY')

  if (kind === 'sell') {
    const ownedQuantity = Object.hasOwn(input.cargoQuantityByCode, request.nomenclatureCode)
      ? input.cargoQuantityByCode[request.nomenclatureCode] ?? 0
      : 0
    if (!Number.isFinite(ownedQuantity) || ownedQuantity + NUMERIC_EPSILON < quantity) {
      return policyFailure('ECONOMY_INSUFFICIENT_CARGO')
    }
  } else {
    if (!Number.isFinite(input.walletBalance) || input.walletBalance + NUMERIC_EPSILON < totalPrice) {
      return policyFailure('ECONOMY_INSUFFICIENT_FUNDS')
    }
    if (
      !Number.isFinite(input.nomenclature.massPerUnitKg) ||
      input.nomenclature.massPerUnitKg < 0 ||
      !Number.isFinite(input.cargoUsedKg) ||
      !Number.isFinite(input.maxCargoMassKg)
    ) {
      return policyFailure('ECONOMY_MARKET_DISABLED')
    }
    const addedMassKg = quantity * input.nomenclature.massPerUnitKg
    if (!Number.isFinite(addedMassKg) || input.cargoUsedKg + addedMassKg > input.maxCargoMassKg + NUMERIC_EPSILON) {
      return policyFailure('ECONOMY_CAPACITY_EXCEEDED')
    }
  }

  const operationTypeCode = kind === 'sell' ? 'Sell' : 'Buy'
  return policySuccess({
    operationTypeCode,
    operationKind: operationTypeCode,
    quantity,
    unitPrice: marketEntry.price,
    totalPrice
  })
}
