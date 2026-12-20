import { describe, expect, it } from 'vitest'
import {
  buildMmoommMarketEntries,
  createMmoommEconomyPolicy,
  evaluateMmoommTrade,
  getMmoommMarketRule,
  isWithinMmoommMarketRadius,
  summarizeMmoommCargo,
  type TradePolicyInput
} from '../index'

const prices = { OrePricePerKg: 12, FuelPricePerLiter: 4 }

const tradeInput = (overrides: Partial<TradePolicyInput> = {}): TradePolicyInput => ({
  kind: 'buy',
  request: { nomenclatureCode: 'FUEL', quantity: 2 },
  nomenclature: { code: 'FUEL', massPerUnitKg: 0.8 },
  marketEntry: { nomenclatureCode: 'FUEL', side: 'buy', price: 4 },
  atStation: true,
  marketEnabled: null,
  walletBalance: 100,
  cargoQuantityByCode: {},
  cargoUsedKg: 10,
  maxCargoMassKg: 100,
  ...overrides
})

describe('MMOOMM trade policy', () => {
  it('defines the product market sides and builds DTO-compatible entries', () => {
    expect(getMmoommMarketRule('ORE')).toMatchObject({ side: 'sell', priceConstant: 'OrePricePerKg' })
    expect(getMmoommMarketRule('FUEL')).toMatchObject({ side: 'buy', priceConstant: 'FuelPricePerLiter' })
    expect(getMmoommMarketRule('UNKNOWN')).toBeNull()

    const market = buildMmoommMarketEntries(
      [
        { code: 'ORE', name: 'Ore', unit: null },
        { code: 'FUEL', name: 'Fuel', unit: ' L ' }
      ],
      prices
    )
    expect(market).toEqual({
      ok: true,
      value: [
        { nomenclatureCode: 'ORE', nomenclatureName: 'Ore', side: 'sell', price: 12, unit: 'Kg' },
        { nomenclatureCode: 'FUEL', nomenclatureName: 'Fuel', side: 'buy', price: 4, unit: 'L' }
      ]
    })
  })

  it('fails closed on an invalid configured market price', () => {
    expect(buildMmoommMarketEntries([{ code: 'ORE', name: 'Ore', unit: 'Kg' }], { ...prices, OrePricePerKg: 0 })).toEqual({
      ok: false,
      code: 'ECONOMY_MARKET_DISABLED'
    })
  })

  it('fails closed when a configured price exceeds the posting module safe coefficient', () => {
    for (const price of [Number.MAX_SAFE_INTEGER + 1, 0.30000000000000004]) {
      expect(buildMmoommMarketEntries([{ code: 'ORE', name: 'Ore', unit: 'Kg' }], { OrePricePerKg: price })).toEqual({
        ok: false,
        code: 'ECONOMY_MARKET_DISABLED'
      })
    }
  })

  it('rejects unsafe stamped trade amounts before creating an operation intent', () => {
    expect(
      evaluateMmoommTrade(tradeInput({ marketEntry: { nomenclatureCode: 'FUEL', side: 'buy', price: Number.MAX_SAFE_INTEGER + 1 } }))
    ).toEqual({ ok: false, code: 'ECONOMY_MARKET_DISABLED' })
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'FUEL', quantity: 2 },
          marketEntry: { nomenclatureCode: 'FUEL', side: 'buy', price: Number.MAX_SAFE_INTEGER },
          walletBalance: Number.MAX_VALUE
        })
      )
    ).toEqual({ ok: false, code: 'ECONOMY_INVALID_QUANTITY' })
  })

  it('fails closed when a required market price is missing', () => {
    expect(buildMmoommMarketEntries([{ code: 'ORE', name: 'Ore', unit: 'Kg' }], { FuelPricePerLiter: 4 })).toEqual({
      ok: false,
      code: 'ECONOMY_MARKET_DISABLED'
    })
  })

  it('summarizes normalized cargo quantities and mass', () => {
    expect(
      summarizeMmoommCargo([
        { nomenclatureCode: 'ORE', quantity: 3, massPerUnitKg: 1 },
        { nomenclatureCode: 'FUEL', quantity: 2, massPerUnitKg: 0.8 },
        { nomenclatureCode: 'ORE', quantity: -1, massPerUnitKg: 1 }
      ])
    ).toEqual({
      quantities: [
        { nomenclatureCode: 'ORE', quantity: 2, massPerUnitKg: 1, massKg: 2 },
        { nomenclatureCode: 'FUEL', quantity: 2, massPerUnitKg: 0.8, massKg: 1.6 }
      ],
      quantityByCode: { ORE: 2, FUEL: 2 },
      usedKg: 3.6
    })
  })

  it('exports the cohesive product economy policy factory', () => {
    const policy = createMmoommEconomyPolicy()
    expect(policy.marketNomenclatureCodes).toEqual(['ORE', 'FUEL'])
    expect(typeof policy.evaluateTrade).toBe('function')
    expect(typeof policy.evaluateMiningFire).toBe('function')
    expect(typeof policy.summarizeCargo).toBe('function')
  })

  it('requires a ship position within the inclusive market radius', () => {
    const station = { x: 0, y: 0, z: 0 }
    expect(isWithinMmoommMarketRadius({ x: 10, y: 0, z: 0 }, [station], 10)).toBe(true)
    expect(isWithinMmoommMarketRadius({ x: 10.01, y: 0, z: 0 }, [station], 10)).toBe(false)
    expect(isWithinMmoommMarketRadius(null, [station], 10)).toBe(false)
  })

  it('returns the server-priced operation intent for a buy', () => {
    expect(evaluateMmoommTrade(tradeInput())).toEqual({
      ok: true,
      value: {
        operationTypeCode: 'Buy',
        operationKind: 'Buy',
        quantity: 2,
        unitPrice: 4,
        totalPrice: 8
      }
    })
  })

  it('keeps exact fractional trade totals valid despite binary floating-point representation', () => {
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'FUEL', quantity: 0.1 },
          marketEntry: { nomenclatureCode: 'FUEL', side: 'buy', price: 0.1 },
          walletBalance: 0.01,
          cargoUsedKg: 0,
          maxCargoMassKg: 1
        })
      )
    ).toEqual({
      ok: true,
      value: {
        operationTypeCode: 'Buy',
        operationKind: 'Buy',
        quantity: 0.1,
        unitPrice: 0.1,
        totalPrice: 0.01
      }
    })
  })

  it('rounds fractional totals to the host money scale before validating the posting amount', () => {
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'FUEL', quantity: 0.5 },
          marketEntry: { nomenclatureCode: 'FUEL', side: 'buy', price: 0.001 },
          walletBalance: 1,
          cargoUsedKg: 0,
          maxCargoMassKg: 1
        })
      )
    ).toEqual({
      ok: true,
      value: {
        operationTypeCode: 'Buy',
        operationKind: 'Buy',
        quantity: 0.5,
        unitPrice: 0.001,
        totalPrice: 0.001
      }
    })
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'FUEL', quantity: 0.5 },
          marketEntry: { nomenclatureCode: 'FUEL', side: 'buy', price: 0.0008 },
          walletBalance: 1,
          cargoUsedKg: 0,
          maxCargoMassKg: 1
        })
      )
    ).toEqual({ ok: false, code: 'ECONOMY_INVALID_QUANTITY' })
  })

  it('rejects trading outside a station or at a disabled market', () => {
    expect(evaluateMmoommTrade(tradeInput({ atStation: false }))).toEqual({
      ok: false,
      code: 'ECONOMY_NOT_AT_STATION'
    })
    expect(evaluateMmoommTrade(tradeInput({ marketEnabled: false }))).toEqual({
      ok: false,
      code: 'ECONOMY_MARKET_DISABLED'
    })
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects invalid quantity %s', (quantity) => {
    expect(evaluateMmoommTrade(tradeInput({ request: { nomenclatureCode: 'FUEL', quantity } }))).toEqual({
      ok: false,
      code: 'ECONOMY_INVALID_QUANTITY'
    })
  })

  it('distinguishes unknown nomenclature and unavailable market side', () => {
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'MISSING', quantity: 1 },
          nomenclature: null,
          marketEntry: null
        })
      )
    ).toEqual({ ok: false, code: 'ECONOMY_UNKNOWN_NOMENCLATURE' })
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'ORE', quantity: 1 },
          nomenclature: { code: 'ORE', massPerUnitKg: 1 },
          marketEntry: null
        })
      )
    ).toEqual({ ok: false, code: 'ECONOMY_MARKET_DISABLED' })
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'ORE', quantity: 1 },
          nomenclature: { code: 'ORE', massPerUnitKg: 1 },
          marketEntry: { nomenclatureCode: 'ORE', side: 'sell', price: 12 },
          kind: 'sell',
          cargoQuantityByCode: { ORE: 1 }
        })
      )
    ).toMatchObject({ ok: true })
    expect(
      evaluateMmoommTrade(
        tradeInput({
          request: { nomenclatureCode: 'ORE', quantity: 1 },
          nomenclature: { code: 'ORE', massPerUnitKg: 1 },
          marketEntry: { nomenclatureCode: 'ORE', side: 'sell', price: 12 },
          kind: 'buy'
        })
      )
    ).toEqual({ ok: false, code: 'ECONOMY_MARKET_DISABLED' })
  })

  it('rejects insufficient cargo, funds and capacity', () => {
    expect(
      evaluateMmoommTrade(
        tradeInput({
          kind: 'sell',
          request: { nomenclatureCode: 'ORE', quantity: 2 },
          nomenclature: { code: 'ORE', massPerUnitKg: 1 },
          marketEntry: { nomenclatureCode: 'ORE', side: 'sell', price: 12 },
          cargoQuantityByCode: { ORE: 1 }
        })
      )
    ).toEqual({ ok: false, code: 'ECONOMY_INSUFFICIENT_CARGO' })
    expect(evaluateMmoommTrade(tradeInput({ walletBalance: 7 }))).toEqual({
      ok: false,
      code: 'ECONOMY_INSUFFICIENT_FUNDS'
    })
    expect(evaluateMmoommTrade(tradeInput({ cargoUsedKg: 99, maxCargoMassKg: 100 }))).toEqual({
      ok: false,
      code: 'ECONOMY_CAPACITY_EXCEEDED'
    })
  })
})
