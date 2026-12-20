import { describe, expect, it } from 'vitest'
import {
  MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS,
  MAX_MMOOMM_ORDER_BOOK_OPERATIONS,
  createEmptyMmoommOrderBookState,
  transitionMmoommOrderBook,
  type MmoommOrderBookCommand,
  type MmoommOrderBookAccountScope,
  type MmoommOrderBookOrder,
  type MmoommOrderBookState,
  type MmoommOrderBookTrustedInput
} from '../orderBookPolicy'

const uuid7 = (suffix: number): string => `01900000-0000-7000-8000-${suffix.toString(16).padStart(12, '0')}`

const trusted = (
  accountScopeKey: string,
  nowMs: number,
  overrides: Partial<MmoommOrderBookTrustedInput> = {}
): MmoommOrderBookTrustedInput => ({
  bookScopeKey: 'market:sol:CR',
  accountScope: { kind: 'player', key: accountScopeKey },
  nowMs,
  ...overrides
})

const place = (
  state: MmoommOrderBookState,
  options: {
    operationId: number
    orderId: number
    accountScopeKey: string
    accountScope?: MmoommOrderBookAccountScope
    side: 'buy' | 'sell'
    quantity: number
    priceUnits: number
    nowMs: number
    availableMoneyUnits?: number
    availableItemQuantity?: number
    itemCode?: string
  }
) =>
  transitionMmoommOrderBook({
    state,
    command: {
      type: 'place',
      operationId: uuid7(options.operationId),
      side: options.side,
      itemCode: options.itemCode ?? 'ORE',
      quantity: options.quantity,
      limitPriceUnits: options.priceUnits
    },
    trusted: trusted(options.accountScopeKey, options.nowMs, {
      newOrderId: uuid7(options.orderId),
      ...(options.accountScope === undefined ? {} : { accountScope: options.accountScope }),
      ...(options.availableMoneyUnits === undefined ? {} : { availableMoneyUnits: options.availableMoneyUnits }),
      ...(options.availableItemQuantity === undefined ? {} : { availableItemQuantity: options.availableItemQuantity })
    })
  })

const successful = (result: ReturnType<typeof transitionMmoommOrderBook>) => {
  expect(result.ok).toBe(true)
  if (!result.ok) throw new Error(`Expected successful order-book transition, received ${result.code}`)
  return result
}

const restingSell = (
  state: MmoommOrderBookState,
  operationId: number,
  orderId: number,
  owner: string,
  quantity: number,
  price: number,
  time: number
) =>
  successful(
    place(state, {
      operationId,
      orderId,
      accountScopeKey: owner,
      side: 'sell',
      quantity,
      priceUnits: price,
      nowMs: time,
      availableItemQuantity: quantity
    })
  )

describe('MMOOMM order-book policy', () => {
  it('matches best price then time and settles each partial fill at the resting price', () => {
    let state = createEmptyMmoommOrderBookState('market:sol:CR')
    state = restingSell(state, 1, 101, 'seller:older-high', 2, 9, 100).state
    state = restingSell(state, 2, 102, 'seller:best-first', 2, 8, 110).state
    state = restingSell(state, 3, 103, 'seller:best-second', 3, 8, 120).state

    const result = successful(
      place(state, {
        operationId: 4,
        orderId: 104,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 5,
        priceUnits: 10,
        nowMs: 130,
        availableMoneyUnits: 50
      })
    )

    expect(result.result).toMatchObject({
      type: 'place',
      status: 'filled',
      filledQuantity: 5,
      remainingQuantity: 0,
      releasedMoneyUnits: 10,
      fills: [
        { restingOrderId: uuid7(102), quantity: 2, priceUnits: 8, totalPriceUnits: 16 },
        { restingOrderId: uuid7(103), quantity: 3, priceUnits: 8, totalPriceUnits: 24 }
      ]
    })
    expect(result.state.orders).toEqual([{ ...state.orders[0] }])
    expect(result.state.orders[0]?.orderId).toBe(uuid7(101))
    expect(result.hostCommands[0]?.effects).toEqual([
      {
        type: 'reserve_buy_money',
        orderId: uuid7(104),
        accountScope: { kind: 'player', key: 'buyer:one' },
        amountUnits: 50
      },
      expect.objectContaining({ type: 'settle_fill', makerOrderId: uuid7(102), buyerEscrowDebitUnits: 20, buyerRefundUnits: 4 }),
      expect.objectContaining({ type: 'settle_fill', makerOrderId: uuid7(103), buyerEscrowDebitUnits: 30, buyerRefundUnits: 6 })
    ])
    expect(result.hostCommands[0]?.expectedRevision).toBe(state.revision)
  })

  it('keeps a partially filled taker remainder fully reserved at its limit', () => {
    let state = createEmptyMmoommOrderBookState('market:sol:CR')
    state = restingSell(state, 1, 201, 'seller:one', 2, 8, 100).state

    const result = successful(
      place(state, {
        operationId: 2,
        orderId: 202,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 5,
        priceUnits: 10,
        nowMs: 110,
        availableMoneyUnits: 50
      })
    )

    expect(result.result).toMatchObject({ type: 'place', status: 'partially_filled', filledQuantity: 2, remainingQuantity: 3 })
    expect(result.state.orders).toEqual([
      expect.objectContaining({ orderId: uuid7(202), originalQuantity: 5, remainingQuantity: 3, limitPriceUnits: 10 })
    ])
    expect(result.hostCommands[0]?.effects).toContainEqual(
      expect.objectContaining({ type: 'settle_fill', totalPriceUnits: 16, buyerEscrowDebitUnits: 20, buyerRefundUnits: 4 })
    )
  })

  it('releases the exact unfilled buy-money remainder on cancellation', () => {
    let state = createEmptyMmoommOrderBookState('market:sol:CR')
    state = restingSell(state, 1, 301, 'seller:one', 2, 8, 100).state
    const placed = successful(
      place(state, {
        operationId: 2,
        orderId: 302,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 5,
        priceUnits: 10,
        nowMs: 110,
        availableMoneyUnits: 50
      })
    )

    const cancelled = successful(
      transitionMmoommOrderBook({
        state: placed.state,
        command: { type: 'cancel', operationId: uuid7(3), orderId: uuid7(302) },
        trusted: trusted('buyer:one', 120)
      })
    )
    expect(cancelled.result).toEqual({
      type: 'cancel',
      operationId: uuid7(3),
      orderId: uuid7(302),
      side: 'buy',
      cancelledQuantity: 3,
      releasedMoneyUnits: 30,
      releasedItemQuantity: 0
    })
    expect(cancelled.hostCommands[0]?.effects).toEqual([
      {
        type: 'release_buy_money',
        orderId: uuid7(302),
        accountScope: { kind: 'player', key: 'buyer:one' },
        amountUnits: 30
      }
    ])
    expect(cancelled.state.orders).toEqual([])
  })

  it('releases exactly the remaining sell-item escrow after a partial fill', () => {
    let state = createEmptyMmoommOrderBookState('market:sol:CR')
    state = successful(
      place(state, {
        operationId: 1,
        orderId: 401,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 2,
        priceUnits: 12,
        nowMs: 100,
        availableMoneyUnits: 24
      })
    ).state
    const placed = successful(
      place(state, {
        operationId: 2,
        orderId: 402,
        accountScopeKey: 'seller:one',
        side: 'sell',
        quantity: 5,
        priceUnits: 10,
        nowMs: 110,
        availableItemQuantity: 5
      })
    )
    expect(placed.result).toMatchObject({ type: 'place', status: 'partially_filled', filledQuantity: 2, remainingQuantity: 3 })
    expect(placed.result.type === 'place' ? placed.result.fills[0] : null).toMatchObject({ priceUnits: 12, totalPriceUnits: 24 })

    const cancelled = successful(
      transitionMmoommOrderBook({
        state: placed.state,
        command: { type: 'cancel', operationId: uuid7(3), orderId: uuid7(402) },
        trusted: trusted('seller:one', 120)
      })
    )
    expect(cancelled.result).toMatchObject({ cancelledQuantity: 3, releasedMoneyUnits: 0, releasedItemQuantity: 3 })
    expect(cancelled.hostCommands[0]?.effects).toEqual([
      {
        type: 'release_sell_items',
        orderId: uuid7(402),
        accountScope: { kind: 'player', key: 'seller:one' },
        itemCode: 'ORE',
        quantity: 3
      }
    ])
  })

  it('replays an exact operation inside the retained window and rejects changed or cross-account reuse', () => {
    const state = createEmptyMmoommOrderBookState('market:sol:CR')
    const command: MmoommOrderBookCommand = {
      type: 'place',
      operationId: uuid7(501),
      side: 'buy',
      itemCode: 'ORE',
      quantity: 2,
      limitPriceUnits: 10
    }
    const first = successful(
      transitionMmoommOrderBook({
        state,
        command,
        trusted: trusted('buyer:one', 100, { newOrderId: uuid7(502), availableMoneyUnits: 20 })
      })
    )
    const replay = successful(
      transitionMmoommOrderBook({
        state: first.state,
        command,
        trusted: trusted('buyer:one', 90, { newOrderId: uuid7(999), availableMoneyUnits: 0 })
      })
    )
    expect(replay.replayed).toBe(true)
    expect(replay.changed).toBe(false)
    expect(replay.result).toEqual(first.result)
    expect(replay.hostCommands).toEqual([])

    expect(
      transitionMmoommOrderBook({
        state: first.state,
        command: { ...command, quantity: 3 },
        trusted: trusted('buyer:one', 110, { availableMoneyUnits: 30 })
      })
    ).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT', hostCommands: [] })
    expect(transitionMmoommOrderBook({ state: first.state, command, trusted: trusted('buyer:two', 110) })).toMatchObject({
      ok: false,
      code: 'ACCOUNT_SCOPE_MISMATCH',
      hostCommands: []
    })
  })

  it('rejects self-trade and prevents another account from cancelling an order', () => {
    const state = restingSell(createEmptyMmoommOrderBookState('market:sol:CR'), 1, 601, 'same:account', 2, 8, 100).state
    const selfTrade = place(state, {
      operationId: 2,
      orderId: 602,
      accountScopeKey: 'same:account',
      side: 'buy',
      quantity: 2,
      priceUnits: 8,
      nowMs: 110,
      availableMoneyUnits: 16
    })
    expect(selfTrade).toMatchObject({ ok: false, code: 'SELF_TRADE', hostCommands: [] })
    if (!selfTrade.ok) expect(selfTrade.code).toBe('SELF_TRADE')

    const foreignCancel = transitionMmoommOrderBook({
      state,
      command: { type: 'cancel', operationId: uuid7(3), orderId: uuid7(601) },
      trusted: trusted('different:account', 110)
    })
    expect(foreignCancel).toMatchObject({ ok: false, code: 'ACCOUNT_SCOPE_MISMATCH', hostCommands: [] })
  })

  it('distinguishes player and organization scopes that share the same opaque key', () => {
    const state = successful(
      place(createEmptyMmoommOrderBookState('market:sol:CR'), {
        operationId: 610,
        orderId: 611,
        accountScopeKey: 'same:opaque-key',
        accountScope: { kind: 'organization', key: 'same:opaque-key' },
        side: 'sell',
        quantity: 1,
        priceUnits: 8,
        nowMs: 100,
        availableItemQuantity: 1
      })
    ).state

    const result = successful(
      place(state, {
        operationId: 612,
        orderId: 613,
        accountScopeKey: 'same:opaque-key',
        side: 'buy',
        quantity: 1,
        priceUnits: 8,
        nowMs: 110,
        availableMoneyUnits: 8
      })
    )

    expect(result.result).toMatchObject({ type: 'place', status: 'filled', filledQuantity: 1 })
    expect(result.hostCommands[0]?.effects).toContainEqual(
      expect.objectContaining({
        type: 'settle_fill',
        buyerAccountScope: { kind: 'player', key: 'same:opaque-key' },
        sellerAccountScope: { kind: 'organization', key: 'same:opaque-key' }
      })
    )
  })

  it('canonicalizes equal-time concurrent order snapshots and keeps FIFO deterministic', () => {
    let state = createEmptyMmoommOrderBookState('market:sol:CR')
    state = restingSell(state, 1, 701, 'seller:first', 1, 5, 100).state
    state = restingSell(state, 2, 702, 'seller:second', 1, 5, 100).state
    const permuted: MmoommOrderBookState = {
      ...state,
      orders: [...state.orders].reverse(),
      operations: [...state.operations].reverse()
    }
    const command: MmoommOrderBookCommand = {
      type: 'place',
      operationId: uuid7(3),
      side: 'buy',
      itemCode: 'ORE',
      quantity: 1,
      limitPriceUnits: 5
    }
    const context = trusted('buyer:one', 100, { newOrderId: uuid7(703), availableMoneyUnits: 5 })
    const first = successful(transitionMmoommOrderBook({ state, command, trusted: context }))
    const sameInputAgain = successful(transitionMmoommOrderBook({ state, command, trusted: context }))
    const permutedInput = successful(transitionMmoommOrderBook({ state: permuted, command, trusted: context }))

    expect(first).toEqual(sameInputAgain)
    expect(permutedInput.result).toEqual(first.result)
    expect(first.result.type === 'place' ? first.result.fills[0]?.restingOrderId : null).toBe(uuid7(701))
  })

  it('rejects client-controlled actor/account/time/config and policy inputs with extra fields', () => {
    const state = createEmptyMmoommOrderBookState('market:sol:CR')
    const command = {
      type: 'place',
      operationId: uuid7(801),
      side: 'buy',
      itemCode: 'ORE',
      quantity: 1,
      limitPriceUnits: 1
    }
    for (const forbidden of [
      { actorUserId: uuid7(900) },
      { accountScopeKey: 'forged' },
      { accountScope: { kind: 'player', key: 'forged' } },
      { nowMs: 1 },
      { config: {} }
    ]) {
      expect(
        transitionMmoommOrderBook({
          state,
          command: { ...command, ...forbidden },
          trusted: trusted('buyer:one', 10, { newOrderId: uuid7(802), availableMoneyUnits: 1 })
        })
      ).toMatchObject({ ok: false, code: 'INVALID_COMMAND', hostCommands: [] })
    }
    expect(
      transitionMmoommOrderBook({
        state,
        command,
        trusted: { ...trusted('buyer:one', 10, { newOrderId: uuid7(802), availableMoneyUnits: 1 }), config: {} }
      })
    ).toMatchObject({ ok: false, code: 'INVALID_TRUSTED_INPUT', hostCommands: [] })
    expect(transitionMmoommOrderBook({ state, command, trusted: trusted('buyer:one', 10, { bookScopeKey: 'other' }) })).toMatchObject({
      ok: false,
      code: 'BOOK_SCOPE_MISMATCH',
      hostCommands: []
    })
  })

  it('fails closed on unsafe money multiplication and out-of-order server time', () => {
    const overflow = place(createEmptyMmoommOrderBookState('market:sol:CR'), {
      operationId: 901,
      orderId: 902,
      accountScopeKey: 'buyer:one',
      side: 'buy',
      quantity: Number.MAX_SAFE_INTEGER,
      priceUnits: 2,
      nowMs: 10,
      availableMoneyUnits: Number.MAX_SAFE_INTEGER
    })
    expect(overflow).toMatchObject({ ok: false, code: 'AMOUNT_OVERFLOW', hostCommands: [] })

    const state = restingSell(createEmptyMmoommOrderBookState('market:sol:CR'), 1, 903, 'seller:one', 1, 2, 100).state
    expect(
      place(state, {
        operationId: 2,
        orderId: 904,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 1,
        priceUnits: 2,
        nowMs: 99,
        availableMoneyUnits: 2
      })
    ).toMatchObject({ ok: false, code: 'TIMESTAMP_OUT_OF_ORDER', hostCommands: [] })
  })

  it('enforces the active-order bound and continues after compacting a full replay window', () => {
    const fullOrders: MmoommOrderBookState = {
      bookScopeKey: 'market:sol:CR',
      revision: 0,
      nextSequence: MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS + 1,
      lastTransitionAtMs: null,
      orders: Array.from(
        { length: MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS },
        (_, index): MmoommOrderBookOrder => ({
          orderId: uuid7(1_000 + index),
          accountScope: { kind: 'player', key: `seller:${index}` },
          side: 'sell',
          itemCode: 'ORE',
          originalQuantity: 1,
          remainingQuantity: 1,
          limitPriceUnits: 100,
          createdAtMs: 0,
          sequence: index + 1
        })
      ),
      operations: []
    }
    expect(
      place(fullOrders, {
        operationId: 2_000,
        orderId: 2_001,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 1,
        priceUnits: 1,
        nowMs: 1,
        availableMoneyUnits: 1
      })
    ).toMatchObject({ ok: false, code: 'ORDER_LIMIT_REACHED', hostCommands: [] })

    const fullOperations: MmoommOrderBookState = {
      bookScopeKey: 'market:sol:CR',
      revision: MAX_MMOOMM_ORDER_BOOK_OPERATIONS,
      nextSequence: 1,
      lastTransitionAtMs: MAX_MMOOMM_ORDER_BOOK_OPERATIONS,
      orders: [],
      operations: Array.from({ length: MAX_MMOOMM_ORDER_BOOK_OPERATIONS }, (_, index) => ({
        operationId: uuid7(3_000 + index),
        accountScope: { kind: 'player' as const, key: `account:${index}` },
        fingerprint: `cancel:${index}`,
        result: {
          type: 'cancel' as const,
          operationId: uuid7(3_000 + index),
          orderId: uuid7(4_000 + index),
          side: 'buy' as const,
          cancelledQuantity: 1,
          releasedMoneyUnits: 1,
          releasedItemQuantity: 0
        },
        occurredAtMs: index + 1,
        revision: index + 1
      }))
    }
    const afterWindowBoundary = successful(
      place(fullOperations, {
        operationId: 5_000,
        orderId: 5_001,
        accountScopeKey: 'buyer:one',
        side: 'buy',
        quantity: 1,
        priceUnits: 1,
        nowMs: MAX_MMOOMM_ORDER_BOOK_OPERATIONS + 1,
        availableMoneyUnits: 1
      })
    )
    expect(afterWindowBoundary.state.revision).toBe(MAX_MMOOMM_ORDER_BOOK_OPERATIONS + 1)
    expect(afterWindowBoundary.state.operations).toHaveLength(MAX_MMOOMM_ORDER_BOOK_OPERATIONS)
    expect(afterWindowBoundary.state.operations.map((operation) => operation.revision)).toEqual(
      Array.from({ length: MAX_MMOOMM_ORDER_BOOK_OPERATIONS }, (_, index) => index + 2)
    )
    expect(afterWindowBoundary.state.operations[0]?.operationId).toBe(uuid7(3_001))
    expect(afterWindowBoundary.state.operations.at(-1)?.operationId).toBe(uuid7(5_000))
    expect(afterWindowBoundary.hostCommands[0]?.expectedRevision).toBe(MAX_MMOOMM_ORDER_BOOK_OPERATIONS)
  })

  it('rejects persisted operation results with contradictory fill or sell-release quantities', () => {
    const invalidResults = [
      {
        type: 'place',
        operationId: uuid7(6_001),
        orderId: uuid7(6_002),
        status: 'filled',
        filledQuantity: 0,
        remainingQuantity: 0,
        fills: [],
        releasedMoneyUnits: 0
      },
      {
        type: 'cancel',
        operationId: uuid7(6_003),
        orderId: uuid7(6_004),
        side: 'sell',
        cancelledQuantity: 2,
        releasedMoneyUnits: 0,
        releasedItemQuantity: 1
      }
    ]

    for (const [index, result] of invalidResults.entries()) {
      const operationId = index === 0 ? uuid7(6_001) : uuid7(6_003)
      const state = {
        ...createEmptyMmoommOrderBookState('market:sol:CR'),
        revision: 1,
        lastTransitionAtMs: 1,
        operations: [
          {
            operationId,
            accountScope: { kind: 'player' as const, key: 'buyer:one' },
            fingerprint: 'invalid-result',
            result,
            occurredAtMs: 1,
            revision: 1
          }
        ]
      }

      expect(
        transitionMmoommOrderBook({
          state,
          command: {
            type: 'place',
            operationId: uuid7(6_010 + index),
            side: 'buy',
            itemCode: 'ORE',
            quantity: 1,
            limitPriceUnits: 1
          },
          trusted: trusted('buyer:one', 2, { newOrderId: uuid7(6_020 + index), availableMoneyUnits: 1 })
        })
      ).toMatchObject({ ok: false, code: 'INVALID_STATE' })
    }
  })
})
