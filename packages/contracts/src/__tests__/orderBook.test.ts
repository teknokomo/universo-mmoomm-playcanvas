import { describe, expect, it } from 'vitest'
import {
  MMOOMM_ORDER_BOOK_PRICE_UNITS_PER_CURRENCY_UNIT,
  mmoommOrderBookCommandResultSchema,
  mmoommOrderBookCommandSchema,
  mmoommOrderBookTrustedInputSchema
} from '../economy/orderBook'

const uuid7 = '01900000-0000-7000-8000-000000000001'

describe('MMOOMM order-book contracts', () => {
  it('uses integer fixed-point price units and accepts only strict client commands', () => {
    expect(MMOOMM_ORDER_BOOK_PRICE_UNITS_PER_CURRENCY_UNIT).toBe(1_000)
    expect(
      mmoommOrderBookCommandSchema.safeParse({
        type: 'place',
        operationId: uuid7,
        side: 'buy',
        itemCode: 'ORE',
        quantity: 3,
        limitPriceUnits: 1_250
      }).success
    ).toBe(true)

    for (const forbidden of [
      { actorUserId: uuid7 },
      { accountScopeKey: 'player:one' },
      { accountScope: { kind: 'player', key: 'player:one' } },
      { nowMs: 1 },
      { policyConfig: { maxOrders: 999 } }
    ]) {
      expect(
        mmoommOrderBookCommandSchema.safeParse({
          type: 'place',
          operationId: uuid7,
          side: 'buy',
          itemCode: 'ORE',
          quantity: 3,
          limitPriceUnits: 1_250,
          ...forbidden
        }).success
      ).toBe(false)
    }
  })

  it('rejects fractional quantities, fractional money, unsafe amounts, and non-v7 IDs', () => {
    const valid = {
      type: 'place',
      operationId: uuid7,
      side: 'buy',
      itemCode: 'ORE',
      quantity: 3,
      limitPriceUnits: 1_250
    }
    expect(mmoommOrderBookCommandSchema.safeParse({ ...valid, quantity: 1.5 }).success).toBe(false)
    expect(mmoommOrderBookCommandSchema.safeParse({ ...valid, limitPriceUnits: 1.25 }).success).toBe(false)
    expect(mmoommOrderBookCommandSchema.safeParse({ ...valid, limitPriceUnits: Number.MAX_SAFE_INTEGER + 1 }).success).toBe(false)
    expect(mmoommOrderBookCommandSchema.safeParse({ ...valid, operationId: '01900000-0000-4000-8000-000000000001' }).success).toBe(false)
  })

  it('keeps trusted account/time scope separate and validates its exact shape', () => {
    expect(
      mmoommOrderBookTrustedInputSchema.safeParse({
        bookScopeKey: 'market-scope',
        accountScope: { kind: 'player', key: 'opaque-account-scope' },
        nowMs: 1_000,
        newOrderId: uuid7,
        availableMoneyUnits: 4_000
      }).success
    ).toBe(true)
    expect(
      mmoommOrderBookTrustedInputSchema.safeParse({
        bookScopeKey: 'market-scope',
        accountScope: { kind: 'organization', key: 'opaque-account-scope' },
        nowMs: 1_000,
        actorUserId: uuid7
      }).success
    ).toBe(false)
  })

  it('keeps account scope and timestamps out of public results', () => {
    const result = {
      type: 'place',
      operationId: uuid7,
      orderId: '01900000-0000-7000-8000-000000000002',
      status: 'open',
      filledQuantity: 0,
      remainingQuantity: 3,
      fills: [],
      releasedMoneyUnits: 0
    }
    expect(mmoommOrderBookCommandResultSchema.safeParse(result).success).toBe(true)
    expect(
      mmoommOrderBookCommandResultSchema.safeParse({
        ...result,
        accountScope: { kind: 'player', key: 'opaque-account-scope' }
      }).success
    ).toBe(false)
    expect(mmoommOrderBookCommandResultSchema.safeParse({ ...result, nowMs: 1_000 }).success).toBe(false)
  })

  it('rejects completed placements without fills and sell cancellations without full item release', () => {
    expect(
      mmoommOrderBookCommandResultSchema.safeParse({
        type: 'place',
        operationId: uuid7,
        orderId: '01900000-0000-7000-8000-000000000002',
        status: 'filled',
        filledQuantity: 1,
        remainingQuantity: 0,
        fills: [
          {
            restingOrderId: '01900000-0000-7000-8000-000000000003',
            quantity: 1,
            priceUnits: 5,
            totalPriceUnits: 5
          }
        ],
        releasedMoneyUnits: 0
      }).success
    ).toBe(true)
    expect(
      mmoommOrderBookCommandResultSchema.safeParse({
        type: 'place',
        operationId: uuid7,
        orderId: '01900000-0000-7000-8000-000000000002',
        status: 'filled',
        filledQuantity: 0,
        remainingQuantity: 0,
        fills: [],
        releasedMoneyUnits: 0
      }).success
    ).toBe(false)

    expect(
      mmoommOrderBookCommandResultSchema.safeParse({
        type: 'cancel',
        operationId: uuid7,
        orderId: '01900000-0000-7000-8000-000000000004',
        side: 'sell',
        cancelledQuantity: 3,
        releasedMoneyUnits: 0,
        releasedItemQuantity: 3
      }).success
    ).toBe(true)
    expect(
      mmoommOrderBookCommandResultSchema.safeParse({
        type: 'cancel',
        operationId: uuid7,
        orderId: '01900000-0000-7000-8000-000000000005',
        side: 'sell',
        cancelledQuantity: 3,
        releasedMoneyUnits: 0,
        releasedItemQuantity: 2
      }).success
    ).toBe(false)
  })
})
