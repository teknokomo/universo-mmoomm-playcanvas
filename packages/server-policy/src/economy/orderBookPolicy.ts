import { z } from 'zod'

export const MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS = 256
/** Maximum in-policy replay window; the authenticated host owns durable runtime command receipts. */
export const MAX_MMOOMM_ORDER_BOOK_OPERATIONS = 512
export const MAX_MMOOMM_ORDER_BOOK_FILLS_PER_COMMAND = MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS
export const MAX_MMOOMM_ORDER_BOOK_FINGERPRINT_LENGTH = 512

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER

const safeIntegerSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER).refine(Number.isSafeInteger)

const positiveSafeIntegerSchema = safeIntegerSchema.min(1)
const uuidV7Schema = z
  .string()
  .uuid()
  .refine((value) => value[14]?.toLowerCase() === '7')
const scopeKeySchema = z
  .string()
  .min(1)
  .max(192)
  .regex(/^[\x21-\x7e]+$/u)
const accountScopeSchema = z
  .object({
    kind: z.enum(['player', 'organization']),
    key: scopeKeySchema
  })
  .strict()
const itemCodeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/u)
const orderSideSchema = z.enum(['buy', 'sell'])

const commandSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('place'),
      operationId: uuidV7Schema,
      side: orderSideSchema,
      itemCode: itemCodeSchema,
      quantity: positiveSafeIntegerSchema,
      limitPriceUnits: positiveSafeIntegerSchema
    })
    .strict(),
  z
    .object({
      type: z.literal('cancel'),
      operationId: uuidV7Schema,
      orderId: uuidV7Schema
    })
    .strict()
])

const fillSchema = z
  .object({
    restingOrderId: uuidV7Schema,
    quantity: positiveSafeIntegerSchema,
    priceUnits: positiveSafeIntegerSchema,
    totalPriceUnits: positiveSafeIntegerSchema
  })
  .strict()
  .superRefine((fill, context) => {
    const total = fill.quantity * fill.priceUnits
    if (!Number.isSafeInteger(total) || total !== fill.totalPriceUnits) {
      context.addIssue({ code: 'custom', path: ['totalPriceUnits'], message: 'Fill total is invalid' })
    }
  })

const commandResultSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('place'),
      operationId: uuidV7Schema,
      orderId: uuidV7Schema,
      status: z.enum(['open', 'partially_filled', 'filled']),
      filledQuantity: safeIntegerSchema,
      remainingQuantity: safeIntegerSchema,
      fills: z.array(fillSchema).max(MAX_MMOOMM_ORDER_BOOK_FILLS_PER_COMMAND),
      releasedMoneyUnits: safeIntegerSchema
    })
    .strict()
    .superRefine((result, context) => {
      const fillTotal = result.fills.reduce((total, fill) => total + fill.quantity, 0)
      if (!Number.isSafeInteger(fillTotal) || fillTotal !== result.filledQuantity) {
        context.addIssue({ code: 'custom', path: ['filledQuantity'], message: 'Filled quantity must equal the fill quantities' })
      }
      if (
        (result.status === 'filled' && (result.filledQuantity === 0 || result.remainingQuantity !== 0)) ||
        (result.status === 'open' && (result.filledQuantity !== 0 || result.remainingQuantity === 0)) ||
        (result.status === 'partially_filled' && (result.filledQuantity === 0 || result.remainingQuantity === 0))
      ) {
        context.addIssue({ code: 'custom', path: ['status'], message: 'Place result status does not match its quantities' })
      }
    }),
  z
    .object({
      type: z.literal('cancel'),
      operationId: uuidV7Schema,
      orderId: uuidV7Schema,
      side: orderSideSchema,
      cancelledQuantity: positiveSafeIntegerSchema,
      releasedMoneyUnits: safeIntegerSchema,
      releasedItemQuantity: safeIntegerSchema
    })
    .strict()
    .superRefine((result, context) => {
      if ((result.side === 'buy' && result.releasedItemQuantity !== 0) || (result.side === 'sell' && result.releasedMoneyUnits !== 0)) {
        context.addIssue({ code: 'custom', path: ['side'], message: 'Released escrow does not match order side' })
      }
      if (result.side === 'sell' && result.releasedItemQuantity !== result.cancelledQuantity) {
        context.addIssue({
          code: 'custom',
          path: ['releasedItemQuantity'],
          message: 'Cancelled sell quantity must equal released item quantity'
        })
      }
    })
])

const orderSchema = z
  .object({
    orderId: uuidV7Schema,
    accountScope: accountScopeSchema,
    side: orderSideSchema,
    itemCode: itemCodeSchema,
    originalQuantity: positiveSafeIntegerSchema,
    remainingQuantity: positiveSafeIntegerSchema,
    limitPriceUnits: positiveSafeIntegerSchema,
    createdAtMs: safeIntegerSchema,
    sequence: positiveSafeIntegerSchema
  })
  .strict()
  .superRefine((order, context) => {
    if (order.remainingQuantity > order.originalQuantity) {
      context.addIssue({ code: 'custom', path: ['remainingQuantity'], message: 'Remaining quantity exceeds original quantity' })
    }
    if (!Number.isSafeInteger(order.limitPriceUnits * order.remainingQuantity)) {
      context.addIssue({ code: 'custom', path: ['limitPriceUnits'], message: 'Remaining escrow amount is unsafe' })
    }
  })

const operationSchema = z
  .object({
    operationId: uuidV7Schema,
    accountScope: accountScopeSchema,
    fingerprint: z.string().min(1).max(MAX_MMOOMM_ORDER_BOOK_FINGERPRINT_LENGTH),
    result: commandResultSchema,
    occurredAtMs: safeIntegerSchema,
    revision: positiveSafeIntegerSchema
  })
  .strict()
  .superRefine((operation, context) => {
    if (operation.operationId !== operation.result.operationId) {
      context.addIssue({ code: 'custom', path: ['result', 'operationId'], message: 'Operation result identity mismatch' })
    }
  })

const stateSchema = z
  .object({
    bookScopeKey: scopeKeySchema,
    revision: safeIntegerSchema,
    nextSequence: positiveSafeIntegerSchema,
    lastTransitionAtMs: safeIntegerSchema.nullable(),
    orders: z.array(orderSchema).max(MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS),
    operations: z.array(operationSchema).max(MAX_MMOOMM_ORDER_BOOK_OPERATIONS)
  })
  .strict()
  .superRefine((state, context) => {
    const orderIds = new Set<string>()
    const sequences = new Set<number>()
    for (const [index, order] of state.orders.entries()) {
      if (orderIds.has(order.orderId) || sequences.has(order.sequence) || order.sequence >= state.nextSequence) {
        context.addIssue({ code: 'custom', path: ['orders', index], message: 'Order identity or sequence is duplicated or invalid' })
      }
      orderIds.add(order.orderId)
      sequences.add(order.sequence)
      if (state.lastTransitionAtMs !== null && order.createdAtMs > state.lastTransitionAtMs) {
        context.addIssue({ code: 'custom', path: ['orders', index, 'createdAtMs'], message: 'Order timestamp exceeds state time' })
      }
    }

    const operationIds = new Set<string>()
    const revisions = new Set<number>()
    for (const [index, operation] of state.operations.entries()) {
      if (
        operationIds.has(operation.operationId) ||
        revisions.has(operation.revision) ||
        operation.revision > state.revision ||
        (state.lastTransitionAtMs !== null && operation.occurredAtMs > state.lastTransitionAtMs)
      ) {
        context.addIssue({ code: 'custom', path: ['operations', index], message: 'Operation identity or revision is invalid' })
      }
      operationIds.add(operation.operationId)
      revisions.add(operation.revision)
    }
  })

const trustedInputSchema = z
  .object({
    bookScopeKey: scopeKeySchema,
    accountScope: accountScopeSchema,
    nowMs: safeIntegerSchema,
    newOrderId: uuidV7Schema.optional(),
    availableMoneyUnits: safeIntegerSchema.optional(),
    availableItemQuantity: safeIntegerSchema.optional()
  })
  .strict()

export type MmoommOrderBookCommand = z.infer<typeof commandSchema>
export type MmoommOrderBookCommandResult = z.infer<typeof commandResultSchema>
export type MmoommOrderBookOrder = z.infer<typeof orderSchema>
export type MmoommOrderBookOperation = z.infer<typeof operationSchema>
export type MmoommOrderBookState = z.infer<typeof stateSchema>
export type MmoommOrderBookTrustedInput = z.infer<typeof trustedInputSchema>
export type MmoommOrderBookAccountScope = z.infer<typeof accountScopeSchema>

export type MmoommOrderBookFailureCode =
  | 'INVALID_INPUT'
  | 'INVALID_STATE'
  | 'INVALID_COMMAND'
  | 'INVALID_TRUSTED_INPUT'
  | 'BOOK_SCOPE_MISMATCH'
  | 'ACCOUNT_SCOPE_MISMATCH'
  | 'OPERATION_ID_CONFLICT'
  | 'ORDER_ID_CONFLICT'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_NOT_OPEN'
  | 'SELF_TRADE'
  | 'INSUFFICIENT_FUNDS'
  | 'INSUFFICIENT_ITEMS'
  | 'ORDER_LIMIT_REACHED'
  | 'OPERATION_LOG_FULL'
  | 'TIMESTAMP_OUT_OF_ORDER'
  | 'AMOUNT_OVERFLOW'
  | 'REVISION_EXHAUSTED'
  | 'SEQUENCE_EXHAUSTED'

export type MmoommOrderBookEscrowEffect =
  | Readonly<{
      type: 'reserve_buy_money'
      orderId: string
      accountScope: MmoommOrderBookAccountScope
      amountUnits: number
    }>
  | Readonly<{
      type: 'reserve_sell_items'
      orderId: string
      accountScope: MmoommOrderBookAccountScope
      itemCode: string
      quantity: number
    }>
  | Readonly<{
      type: 'settle_fill'
      makerOrderId: string
      takerOrderId: string
      buyerAccountScope: MmoommOrderBookAccountScope
      sellerAccountScope: MmoommOrderBookAccountScope
      itemCode: string
      quantity: number
      priceUnits: number
      totalPriceUnits: number
      buyerEscrowDebitUnits: number
      buyerRefundUnits: number
    }>
  | Readonly<{
      type: 'release_buy_money'
      orderId: string
      accountScope: MmoommOrderBookAccountScope
      amountUnits: number
    }>
  | Readonly<{
      type: 'release_sell_items'
      orderId: string
      accountScope: MmoommOrderBookAccountScope
      itemCode: string
      quantity: number
    }>

export type MmoommOrderBookHostCommand = Readonly<{
  type: 'compare_and_set_order_book'
  expectedRevision: number
  nextState: MmoommOrderBookState
  effects: readonly MmoommOrderBookEscrowEffect[]
}>

export type MmoommOrderBookTransitionResult =
  | Readonly<{
      ok: true
      state: MmoommOrderBookState
      result: MmoommOrderBookCommandResult
      changed: boolean
      replayed: boolean
      hostCommands: readonly MmoommOrderBookHostCommand[]
    }>
  | Readonly<{
      ok: false
      code: MmoommOrderBookFailureCode
      hostCommands: readonly []
    }>

type ParsedCommand = MmoommOrderBookCommand
type ParsedState = MmoommOrderBookState
type ParsedTrustedInput = MmoommOrderBookTrustedInput

const EMPTY_HOST_COMMANDS: readonly MmoommOrderBookHostCommand[] = Object.freeze([])

const failure = (code: MmoommOrderBookFailureCode): MmoommOrderBookTransitionResult =>
  Object.freeze({ ok: false, code, hostCommands: Object.freeze([]) as readonly [] })

const freezeDeep = <T>(value: T): T => {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value as Record<string, unknown>)) freezeDeep(child)
    Object.freeze(value)
  }
  return value
}

const safeMultiply = (left: number, right: number): number | null => {
  const result = left * right
  return Number.isSafeInteger(result) && result >= 0 ? result : null
}

const safeAdd = (left: number, right: number): number | null => {
  const result = left + right
  return Number.isSafeInteger(result) && result >= 0 ? result : null
}

const sameAccountScope = (left: MmoommOrderBookAccountScope, right: MmoommOrderBookAccountScope): boolean =>
  left.kind === right.kind && left.key === right.key

const compareText = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0)

const compareOrdersById = (left: MmoommOrderBookOrder, right: MmoommOrderBookOrder): number => compareText(left.orderId, right.orderId)

const compareMakerPriority =
  (incomingSide: 'buy' | 'sell') =>
  (left: MmoommOrderBookOrder, right: MmoommOrderBookOrder): number => {
    const priceDelta = incomingSide === 'buy' ? left.limitPriceUnits - right.limitPriceUnits : right.limitPriceUnits - left.limitPriceUnits
    return priceDelta || left.createdAtMs - right.createdAtMs || left.sequence - right.sequence || compareText(left.orderId, right.orderId)
  }

const commandFingerprint = (command: ParsedCommand): string =>
  command.type === 'place'
    ? JSON.stringify(['place', command.side, command.itemCode, command.quantity, command.limitPriceUnits])
    : JSON.stringify(['cancel', command.orderId])

const canonicalizeState = (state: ParsedState): ParsedState => ({
  ...state,
  orders: [...state.orders].sort(compareOrdersById),
  operations: [...state.operations].sort((left, right) => left.revision - right.revision)
})

const retainRecentOperations = (operations: readonly MmoommOrderBookOperation[]): MmoommOrderBookOperation[] =>
  [...operations].sort((left, right) => left.revision - right.revision).slice(-MAX_MMOOMM_ORDER_BOOK_OPERATIONS)

const success = (
  state: ParsedState,
  result: MmoommOrderBookCommandResult,
  replayed: boolean,
  effects: readonly MmoommOrderBookEscrowEffect[] = []
): MmoommOrderBookTransitionResult => {
  const frozenState = freezeDeep(state)
  const frozenResult = freezeDeep(result)
  if (replayed) {
    return Object.freeze({
      ok: true,
      state: frozenState,
      result: frozenResult,
      changed: false,
      replayed: true,
      hostCommands: EMPTY_HOST_COMMANDS
    })
  }
  const hostCommand: MmoommOrderBookHostCommand = freezeDeep({
    type: 'compare_and_set_order_book',
    expectedRevision: state.revision - 1,
    nextState: frozenState,
    effects: [...effects]
  })
  return Object.freeze({
    ok: true,
    state: frozenState,
    result: frozenResult,
    changed: true,
    replayed: false,
    hostCommands: Object.freeze([hostCommand])
  })
}

const addOperation = (
  current: ParsedState,
  command: ParsedCommand,
  trusted: ParsedTrustedInput,
  result: MmoommOrderBookCommandResult,
  orders: readonly MmoommOrderBookOrder[],
  nextSequence = current.nextSequence
): MmoommOrderBookTransitionResult => {
  if (current.revision === MAX_SAFE_INTEGER) return failure('REVISION_EXHAUSTED')
  const nextRevision = current.revision + 1
  const fingerprint = commandFingerprint(command)
  if (fingerprint.length > MAX_MMOOMM_ORDER_BOOK_FINGERPRINT_LENGTH) return failure('INVALID_COMMAND')
  const operation: MmoommOrderBookOperation = {
    operationId: command.operationId,
    accountScope: trusted.accountScope,
    fingerprint,
    result,
    occurredAtMs: trusted.nowMs,
    revision: nextRevision
  }
  const nextState: ParsedState = {
    ...current,
    revision: nextRevision,
    nextSequence,
    lastTransitionAtMs: trusted.nowMs,
    orders: [...orders].sort(compareOrdersById),
    operations: retainRecentOperations([...current.operations, operation])
  }
  const stateCheck = stateSchema.safeParse(nextState)
  if (!stateCheck.success) return failure('INVALID_STATE')
  return success(stateCheck.data, result, false)
}

const orderIdWasUsed = (state: ParsedState, orderId: string): boolean =>
  state.orders.some((order) => order.orderId === orderId) ||
  state.operations.some((operation) => operation.result.type === 'place' && operation.result.orderId === orderId)

const crosses = (incoming: MmoommOrderBookOrder, resting: MmoommOrderBookOrder): boolean =>
  incoming.side === 'buy' ? incoming.limitPriceUnits >= resting.limitPriceUnits : incoming.limitPriceUnits <= resting.limitPriceUnits

const placeOrder = (
  current: ParsedState,
  command: Extract<ParsedCommand, { type: 'place' }>,
  trusted: ParsedTrustedInput
): MmoommOrderBookTransitionResult => {
  const orderId = trusted.newOrderId
  if (!orderId || !uuidV7Schema.safeParse(orderId).success) return failure('INVALID_TRUSTED_INPUT')
  if (orderIdWasUsed(current, orderId)) return failure('ORDER_ID_CONFLICT')
  if (current.nextSequence === MAX_SAFE_INTEGER) return failure('SEQUENCE_EXHAUSTED')

  const requiredMoney = command.side === 'buy' ? safeMultiply(command.quantity, command.limitPriceUnits) : 0
  if (requiredMoney === null) return failure('AMOUNT_OVERFLOW')
  if (command.side === 'buy') {
    if (trusted.availableMoneyUnits === undefined) return failure('INVALID_TRUSTED_INPUT')
    if (trusted.availableMoneyUnits < requiredMoney) return failure('INSUFFICIENT_FUNDS')
  } else {
    if (trusted.availableItemQuantity === undefined) return failure('INVALID_TRUSTED_INPUT')
    if (trusted.availableItemQuantity < command.quantity) return failure('INSUFFICIENT_ITEMS')
  }

  const incoming: MmoommOrderBookOrder = {
    orderId,
    accountScope: trusted.accountScope,
    side: command.side,
    itemCode: command.itemCode,
    originalQuantity: command.quantity,
    remainingQuantity: command.quantity,
    limitPriceUnits: command.limitPriceUnits,
    createdAtMs: trusted.nowMs,
    sequence: current.nextSequence
  }
  const makers = current.orders
    .filter((order) => order.itemCode === incoming.itemCode && order.side !== incoming.side && crosses(incoming, order))
    .sort(compareMakerPriority(incoming.side))

  let remainingQuantity = incoming.remainingQuantity
  let releasedMoneyUnits = 0
  let workingOrders = [...current.orders]
  const fills: Array<{ restingOrderId: string; quantity: number; priceUnits: number; totalPriceUnits: number }> = []
  const effects: MmoommOrderBookEscrowEffect[] = []

  effects.push(
    command.side === 'buy'
      ? { type: 'reserve_buy_money', orderId, accountScope: trusted.accountScope, amountUnits: requiredMoney }
      : {
          type: 'reserve_sell_items',
          orderId,
          accountScope: trusted.accountScope,
          itemCode: command.itemCode,
          quantity: command.quantity
        }
  )

  for (const maker of makers) {
    if (remainingQuantity === 0) break
    if (sameAccountScope(maker.accountScope, trusted.accountScope)) return failure('SELF_TRADE')

    const quantity = Math.min(remainingQuantity, maker.remainingQuantity)
    const priceUnits = maker.limitPriceUnits
    const totalPriceUnits = safeMultiply(quantity, priceUnits)
    const buyerOrder = incoming.side === 'buy' ? incoming : maker
    const sellerOrder = incoming.side === 'sell' ? incoming : maker
    const buyerEscrowDebitUnits = safeMultiply(quantity, buyerOrder.limitPriceUnits)
    if (totalPriceUnits === null || buyerEscrowDebitUnits === null || totalPriceUnits > buyerEscrowDebitUnits) {
      return failure('AMOUNT_OVERFLOW')
    }
    const buyerRefundUnits = buyerEscrowDebitUnits - totalPriceUnits
    const nextReleasedMoney = safeAdd(releasedMoneyUnits, incoming.side === 'buy' ? buyerRefundUnits : 0)
    if (nextReleasedMoney === null) return failure('AMOUNT_OVERFLOW')
    releasedMoneyUnits = nextReleasedMoney

    fills.push({ restingOrderId: maker.orderId, quantity, priceUnits, totalPriceUnits })
    effects.push({
      type: 'settle_fill',
      makerOrderId: maker.orderId,
      takerOrderId: incoming.orderId,
      buyerAccountScope: buyerOrder.accountScope,
      sellerAccountScope: sellerOrder.accountScope,
      itemCode: incoming.itemCode,
      quantity,
      priceUnits,
      totalPriceUnits,
      buyerEscrowDebitUnits,
      buyerRefundUnits
    })

    const makerRemaining = maker.remainingQuantity - quantity
    workingOrders =
      makerRemaining === 0
        ? workingOrders.filter((order) => order.orderId !== maker.orderId)
        : workingOrders.map((order) => (order.orderId === maker.orderId ? { ...order, remainingQuantity: makerRemaining } : order))
    remainingQuantity -= quantity
  }

  if (remainingQuantity > 0) {
    if (workingOrders.length >= MAX_MMOOMM_ORDER_BOOK_OPEN_ORDERS) return failure('ORDER_LIMIT_REACHED')
    workingOrders.push({ ...incoming, remainingQuantity })
  }

  const filledQuantity = command.quantity - remainingQuantity
  const result: MmoommOrderBookCommandResult = {
    type: 'place',
    operationId: command.operationId,
    orderId,
    status: remainingQuantity === 0 ? 'filled' : filledQuantity > 0 ? 'partially_filled' : 'open',
    filledQuantity,
    remainingQuantity,
    fills,
    releasedMoneyUnits
  }
  const nextSequence = current.nextSequence + 1
  const nextState = addOperation(current, command, trusted, result, workingOrders, nextSequence)
  if (!nextState.ok) return nextState

  const hostCommand = nextState.hostCommands[0]
  if (!hostCommand) return failure('INVALID_STATE')
  const nextHostCommand = freezeDeep({ ...hostCommand, effects })
  return Object.freeze({ ...nextState, hostCommands: Object.freeze([nextHostCommand]) })
}

const cancelOrder = (
  current: ParsedState,
  command: Extract<ParsedCommand, { type: 'cancel' }>,
  trusted: ParsedTrustedInput
): MmoommOrderBookTransitionResult => {
  const order = current.orders.find((candidate) => candidate.orderId === command.orderId)
  if (!order) {
    const previousPlacement = current.operations.find(
      (operation) => operation.result.type === 'place' && operation.result.orderId === command.orderId
    )
    if (previousPlacement && !sameAccountScope(previousPlacement.accountScope, trusted.accountScope)) {
      return failure('ACCOUNT_SCOPE_MISMATCH')
    }
    return failure(previousPlacement ? 'ORDER_NOT_OPEN' : 'ORDER_NOT_FOUND')
  }
  if (!sameAccountScope(order.accountScope, trusted.accountScope)) return failure('ACCOUNT_SCOPE_MISMATCH')

  const releasedMoneyUnits = order.side === 'buy' ? safeMultiply(order.remainingQuantity, order.limitPriceUnits) : 0
  if (releasedMoneyUnits === null) return failure('AMOUNT_OVERFLOW')
  const result: MmoommOrderBookCommandResult = {
    type: 'cancel',
    operationId: command.operationId,
    orderId: order.orderId,
    side: order.side,
    cancelledQuantity: order.remainingQuantity,
    releasedMoneyUnits,
    releasedItemQuantity: order.side === 'sell' ? order.remainingQuantity : 0
  }
  const effects: MmoommOrderBookEscrowEffect[] = [
    order.side === 'buy'
      ? { type: 'release_buy_money', orderId: order.orderId, accountScope: order.accountScope, amountUnits: releasedMoneyUnits }
      : {
          type: 'release_sell_items',
          orderId: order.orderId,
          accountScope: order.accountScope,
          itemCode: order.itemCode,
          quantity: order.remainingQuantity
        }
  ]
  const nextState = addOperation(
    current,
    command,
    trusted,
    result,
    current.orders.filter((candidate) => candidate.orderId !== order.orderId)
  )
  if (!nextState.ok) return nextState
  const hostCommand = nextState.hostCommands[0]
  if (!hostCommand) return failure('INVALID_STATE')
  return Object.freeze({
    ...nextState,
    hostCommands: Object.freeze([freezeDeep({ ...hostCommand, effects })])
  })
}

export const createEmptyMmoommOrderBookState = (bookScopeKey: string): MmoommOrderBookState => {
  const parsed = stateSchema.parse({
    bookScopeKey,
    revision: 0,
    nextSequence: 1,
    lastTransitionAtMs: null,
    orders: [],
    operations: []
  })
  return freezeDeep(parsed)
}

/** Applies one strict order-book command to host-resolved state and account snapshots. */
export const transitionMmoommOrderBook = (input: unknown): MmoommOrderBookTransitionResult => {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return failure('INVALID_INPUT')
  const raw = input as Record<string, unknown>
  if (Object.keys(raw).some((key) => !['state', 'command', 'trusted'].includes(key)) || Object.keys(raw).length !== 3) {
    return failure('INVALID_INPUT')
  }

  const stateResult = stateSchema.safeParse(raw.state)
  if (!stateResult.success) return failure('INVALID_STATE')
  const commandResult = commandSchema.safeParse(raw.command)
  if (!commandResult.success) return failure('INVALID_COMMAND')
  const trustedResult = trustedInputSchema.safeParse(raw.trusted)
  if (!trustedResult.success) return failure('INVALID_TRUSTED_INPUT')

  const current = canonicalizeState(stateResult.data)
  const command = commandResult.data as ParsedCommand
  const trusted = trustedResult.data
  if (current.bookScopeKey !== trusted.bookScopeKey) return failure('BOOK_SCOPE_MISMATCH')

  const fingerprint = commandFingerprint(command)
  const existingOperation = current.operations.find((operation) => operation.operationId === command.operationId)
  if (existingOperation) {
    if (!sameAccountScope(existingOperation.accountScope, trusted.accountScope)) return failure('ACCOUNT_SCOPE_MISMATCH')
    if (existingOperation.fingerprint !== fingerprint) return failure('OPERATION_ID_CONFLICT')
    return success(current, existingOperation.result, true)
  }

  if (current.lastTransitionAtMs !== null && trusted.nowMs < current.lastTransitionAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')

  return command.type === 'place' ? placeOrder(current, command, trusted) : cancelOrder(current, command, trusted)
}
