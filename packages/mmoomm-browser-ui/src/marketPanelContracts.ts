import type { MmoommBrowserUiLocale, localizeUiText } from './localization.js'
import {
  hasExactKeys,
  isListResult,
  isRecord,
  isUuidV7,
  isVisibleText,
  unwrapCompletedResult,
  type MmoommBrowserOrganizationClient
} from './organizationPanelContracts.js'

export type MmoommMarketAccountType = 'player' | 'organization'
export type MmoommMarketSide = 'buy' | 'sell'
export type MmoommMarketCommandName = 'mmoomm.market.orderbook.snapshot' | 'mmoomm.market.order.place' | 'mmoomm.market.order.cancel'

export type MmoommMarketPayloads = {
  'mmoomm.market.orderbook.snapshot': Readonly<{
    itemCode?: string
    accountType: MmoommMarketAccountType
    organizationId?: string
  }>
  'mmoomm.market.order.place': Readonly<{
    accountType: MmoommMarketAccountType
    organizationId?: string
    side: MmoommMarketSide
    itemCode: string
    quantity: number
    limitPriceUnits: number
  }>
  'mmoomm.market.order.cancel': Readonly<{ orderId: string }>
}

export type MmoommMarketCommand = {
  [Name in MmoommMarketCommandName]: Readonly<{
    contractVersion: 1
    operationId: string
    scope: 'runtime'
    commandName: Name
    payload: MmoommMarketPayloads[Name]
  }>
}[MmoommMarketCommandName]

/** Host-owned authenticated market capability; product UI receives no credentials or user identity. */
export interface MmoommBrowserMarketClient {
  execute(command: MmoommMarketCommand): Promise<unknown>
  createOperationId(): string
  loadPendingMutation(): unknown
  persistPendingMutation(command: MarketMutationCommand): void
  clearPendingMutation(): void
  dispose(): void
}

export interface MmoommMarketPanelHandle {
  refresh(): void
  dispose(): void
}

type LocalizedName = Readonly<{ en: string; ru: string }>
export type MarketCopyKey = Parameters<typeof localizeUiText>[0]
export type MarketCatalogEntry = Readonly<{ code: string; unitCode: string; name: LocalizedName }>
export type MarketDepthLevel = Readonly<{ priceUnits: number; quantity: number; orderCount: number }>
export type MarketOwnOrder = Readonly<{
  orderId: string
  side: MmoommMarketSide
  quantity: number
  remainingQuantity: number
  limitPriceUnits: number
}>
export type MarketSnapshot = Readonly<{
  marketCode: string
  currencyCode: string
  itemCode: string
  priceUnitsPerCurrencyUnit: 1000
  catalog: readonly MarketCatalogEntry[]
  account: Readonly<{
    type: MmoommMarketAccountType
    balanceMinorUnits: string
    itemQuantity: number
  }>
  bids: readonly MarketDepthLevel[]
  asks: readonly MarketDepthLevel[]
  ownOrders: readonly MarketOwnOrder[]
}>

export type MarketMutationCommand = Extract<
  MmoommMarketCommand,
  { commandName: 'mmoomm.market.order.place' | 'mmoomm.market.order.cancel' }
>

export const MAX_MARKET_ORDER_QUANTITY = 1_000_000
export const PRICE_UNITS_PER_CURRENCY_UNIT = 1_000
const MAX_CATALOG_ITEMS = 512
const MAX_DEPTH_LEVELS = 128
const MAX_OWN_ORDERS = 256
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/u
const UNIT_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/u
const INTEGER_STRING_PATTERN = /^(0|[1-9][0-9]{0,18})$/u
const MAX_SIGNED_INT64 = 9_223_372_036_854_775_807n
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

export const isMarketMutationCommand = (value: unknown): value is MarketMutationCommand => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['contractVersion', 'operationId', 'scope', 'commandName', 'payload']) ||
    value.contractVersion !== 1 ||
    value.scope !== 'runtime' ||
    !isUuidV7(value.operationId) ||
    !isRecord(value.payload)
  ) {
    return false
  }
  if (value.commandName === 'mmoomm.market.order.cancel') {
    return hasExactKeys(value.payload, ['orderId']) && isUuidV7(value.payload.orderId)
  }
  if (value.commandName !== 'mmoomm.market.order.place') return false

  const payload = value.payload
  const organizationOrder = payload.accountType === 'organization'
  if (
    !hasExactKeys(
      payload,
      organizationOrder
        ? ['accountType', 'organizationId', 'side', 'itemCode', 'quantity', 'limitPriceUnits']
        : ['accountType', 'side', 'itemCode', 'quantity', 'limitPriceUnits']
    ) ||
    (payload.accountType !== 'player' && payload.accountType !== 'organization') ||
    (organizationOrder && !isUuidV7(payload.organizationId)) ||
    (payload.side !== 'buy' && payload.side !== 'sell') ||
    typeof payload.itemCode !== 'string' ||
    !CODE_PATTERN.test(payload.itemCode) ||
    !isPositiveSafeInteger(payload.quantity) ||
    payload.quantity > MAX_MARKET_ORDER_QUANTITY ||
    !isPositiveSafeInteger(payload.limitPriceUnits)
  ) {
    return false
  }
  return true
}

const isLocalizedName = (value: unknown): value is LocalizedName =>
  isRecord(value) && hasExactKeys(value, ['en', 'ru']) && isVisibleText(value.en, 1, 120) && isVisibleText(value.ru, 1, 120)

const isCurrencyCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z][A-Z0-9_-]{0,15}$/u.test(value) && !UUID_V7_PATTERN.test(value)

const isCatalogEntry = (value: unknown): value is MarketCatalogEntry =>
  isRecord(value) &&
  hasExactKeys(value, ['code', 'unitCode', 'name']) &&
  typeof value.code === 'string' &&
  CODE_PATTERN.test(value.code) &&
  typeof value.unitCode === 'string' &&
  UNIT_CODE_PATTERN.test(value.unitCode) &&
  isLocalizedName(value.name)

const isDepthLevel = (value: unknown): value is MarketDepthLevel =>
  isRecord(value) &&
  hasExactKeys(value, ['priceUnits', 'quantity', 'orderCount']) &&
  Number.isSafeInteger(value.priceUnits) &&
  (value.priceUnits as number) > 0 &&
  Number.isSafeInteger(value.quantity) &&
  (value.quantity as number) > 0 &&
  Number.isSafeInteger(value.orderCount) &&
  (value.orderCount as number) > 0

const isOwnOrder = (value: unknown): value is MarketOwnOrder =>
  isRecord(value) &&
  hasExactKeys(value, ['orderId', 'side', 'quantity', 'remainingQuantity', 'limitPriceUnits']) &&
  isUuidV7(value.orderId) &&
  (value.side === 'buy' || value.side === 'sell') &&
  Number.isSafeInteger(value.quantity) &&
  (value.quantity as number) > 0 &&
  Number.isSafeInteger(value.remainingQuantity) &&
  (value.remainingQuantity as number) > 0 &&
  (value.remainingQuantity as number) <= (value.quantity as number) &&
  Number.isSafeInteger(value.limitPriceUnits) &&
  (value.limitPriceUnits as number) > 0

const isNonnegativeSafeInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

const isPositiveSafeInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0

const isOrderBookFill = (value: unknown): boolean => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['restingOrderId', 'quantity', 'priceUnits', 'totalPriceUnits']) ||
    !isUuidV7(value.restingOrderId) ||
    !isPositiveSafeInteger(value.quantity) ||
    !isPositiveSafeInteger(value.priceUnits) ||
    !isPositiveSafeInteger(value.totalPriceUnits)
  ) {
    return false
  }
  const total = value.quantity * value.priceUnits
  return Number.isSafeInteger(total) && total === value.totalPriceUnits
}

const isBalanceMinorUnits = (value: unknown): value is string => {
  if (typeof value !== 'string' || !INTEGER_STRING_PATTERN.test(value)) return false
  try {
    return BigInt(value) <= MAX_SIGNED_INT64
  } catch {
    return false
  }
}

export const isMarketSnapshot = (value: unknown): value is MarketSnapshot => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      'marketCode',
      'currencyCode',
      'itemCode',
      'priceUnitsPerCurrencyUnit',
      'catalog',
      'account',
      'bids',
      'asks',
      'ownOrders'
    ]) ||
    value.marketCode !== 'SOL' ||
    !isCurrencyCode(value.currencyCode) ||
    typeof value.itemCode !== 'string' ||
    !CODE_PATTERN.test(value.itemCode) ||
    value.priceUnitsPerCurrencyUnit !== PRICE_UNITS_PER_CURRENCY_UNIT ||
    !Array.isArray(value.catalog) ||
    value.catalog.length === 0 ||
    value.catalog.length > MAX_CATALOG_ITEMS ||
    !value.catalog.every(isCatalogEntry) ||
    !isRecord(value.account) ||
    !hasExactKeys(value.account, ['type', 'balanceMinorUnits', 'itemQuantity']) ||
    (value.account.type !== 'player' && value.account.type !== 'organization') ||
    !isBalanceMinorUnits(value.account.balanceMinorUnits) ||
    !Number.isSafeInteger(value.account.itemQuantity) ||
    (value.account.itemQuantity as number) < 0 ||
    !Array.isArray(value.bids) ||
    value.bids.length > MAX_DEPTH_LEVELS ||
    !value.bids.every(isDepthLevel) ||
    !Array.isArray(value.asks) ||
    value.asks.length > MAX_DEPTH_LEVELS ||
    !value.asks.every(isDepthLevel) ||
    !Array.isArray(value.ownOrders) ||
    value.ownOrders.length > MAX_OWN_ORDERS ||
    !value.ownOrders.every(isOwnOrder)
  ) {
    return false
  }

  const catalog = value.catalog as readonly MarketCatalogEntry[]
  return catalog.some((item) => item.code === value.itemCode) && new Set(catalog.map((item) => item.code)).size === catalog.length
}

export const isMarketMutationResult = (value: unknown, command: MarketMutationCommand): boolean => {
  if (
    !isRecord(value) ||
    !isUuidV7(value.operationId) ||
    value.operationId !== command.operationId ||
    !isUuidV7(value.orderId) ||
    ('replayed' in value && typeof value.replayed !== 'boolean')
  ) {
    return false
  }
  if (command.commandName === 'mmoomm.market.order.cancel') {
    if (
      value.type !== 'cancel' ||
      value.orderId !== command.payload.orderId ||
      (value.side !== 'buy' && value.side !== 'sell') ||
      !isPositiveSafeInteger(value.cancelledQuantity) ||
      !isNonnegativeSafeInteger(value.releasedMoneyUnits) ||
      !isNonnegativeSafeInteger(value.releasedItemQuantity)
    ) {
      return false
    }
    return (
      (value.side !== 'buy' || (value.releasedItemQuantity === 0 && value.releasedMoneyUnits > 0)) &&
      (value.side !== 'sell' || (value.releasedMoneyUnits === 0 && value.releasedItemQuantity === value.cancelledQuantity))
    )
  }
  const placeStatus = value.status === 'open' || value.status === 'partially_filled' || value.status === 'filled'
  if (
    value.type !== 'place' ||
    !isNonnegativeSafeInteger(value.filledQuantity) ||
    !isNonnegativeSafeInteger(value.remainingQuantity) ||
    !Array.isArray(value.fills) ||
    value.fills.length > 256 ||
    !value.fills.every(isOrderBookFill) ||
    !isNonnegativeSafeInteger(value.releasedMoneyUnits)
  ) {
    return false
  }
  const { side, quantity, limitPriceUnits } = command.payload
  if ((side !== 'buy' && side !== 'sell') || !isPositiveSafeInteger(quantity) || !isPositiveSafeInteger(limitPriceUnits)) {
    return false
  }
  let filledByRows = 0
  let expectedReleasedMoneyUnits = 0
  for (const fill of value.fills as Array<{ quantity: number; priceUnits: number }>) {
    const nextFilledQuantity = filledByRows + fill.quantity
    if (!Number.isSafeInteger(nextFilledQuantity)) return false
    filledByRows = nextFilledQuantity
    if (side === 'buy') {
      if (fill.priceUnits > limitPriceUnits) return false
      const refundUnits = fill.quantity * (limitPriceUnits - fill.priceUnits)
      const nextReleasedMoneyUnits = expectedReleasedMoneyUnits + refundUnits
      if (!Number.isSafeInteger(refundUnits) || !Number.isSafeInteger(nextReleasedMoneyUnits)) return false
      expectedReleasedMoneyUnits = nextReleasedMoneyUnits
    } else if (fill.priceUnits < limitPriceUnits) {
      return false
    }
  }
  return (
    placeStatus &&
    filledByRows === value.filledQuantity &&
    (value.filledQuantity as number) + (value.remainingQuantity as number) === quantity &&
    value.releasedMoneyUnits === expectedReleasedMoneyUnits &&
    (value.status !== 'open' || (value.filledQuantity === 0 && value.remainingQuantity > 0)) &&
    (value.status !== 'partially_filled' || (value.filledQuantity > 0 && value.remainingQuantity > 0)) &&
    (value.status !== 'filled' || value.remainingQuantity === 0)
  )
}

/** Parse user-facing decimal currency text into exact integer thousandths, without floating-point rounding. */
export const parseCurrencyAmountToUnits = (value: string): number | null => {
  const normalized = value.trim().replace(',', '.')
  const match = /^(0|[1-9][0-9]{0,15})(?:\.([0-9]{1,3}))?$/u.exec(normalized)
  if (!match) return null
  const fraction = (match[2] ?? '').padEnd(3, '0')
  const amount = BigInt(match[1]!) * BigInt(PRICE_UNITS_PER_CURRENCY_UNIT) + BigInt(fraction || '0')
  if (amount < 1n || amount > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return Number(amount)
}

export const formatCurrencyUnits = (value: string | number, locale: MmoommBrowserUiLocale): string => {
  const serialized = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value
  if (typeof serialized !== 'string' || !INTEGER_STRING_PATTERN.test(serialized)) return '—'
  const units = BigInt(serialized)
  const whole = units / BigInt(PRICE_UNITS_PER_CURRENCY_UNIT)
  const fraction = String(units % BigInt(PRICE_UNITS_PER_CURRENCY_UNIT))
    .padStart(3, '0')
    .replace(/0+$/u, '')
  const integerText = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(whole)
  if (!fraction) return integerText
  return integerText + (locale === 'ru' ? ',' : '.') + fraction
}

export const createMarketCommand = <Name extends MmoommMarketCommandName>(
  client: MmoommBrowserMarketClient,
  commandName: Name,
  payload: MmoommMarketPayloads[Name]
): Extract<MmoommMarketCommand, { commandName: Name }> => {
  const operationId = client.createOperationId()
  if (!isUuidV7(operationId)) throw new TypeError('Invalid market operation identifier.')
  return { contractVersion: 1, operationId, scope: 'runtime', commandName, payload } as Extract<MmoommMarketCommand, { commandName: Name }>
}

export const unwrapMarketCommandResult = (value: unknown, operationId: string): Record<string, unknown> | null =>
  unwrapCompletedResult(value, operationId)

/** A 4xx HTTP response is a definitive refusal; transport and server failures remain uncertain. */
export const isDefinitiveMarketHttpRejection = (value: unknown): boolean =>
  isRecord(value) && typeof value.status === 'number' && Number.isInteger(value.status) && value.status >= 400 && value.status < 500

export const loadMarketOrganizationChoices = async (
  client: MmoommBrowserOrganizationClient,
  createOperationId: () => string
): Promise<readonly Readonly<{ organizationId: string; name: string; role: 'owner' | 'manager' }>[]> => {
  const operationId = createOperationId()
  if (!isUuidV7(operationId)) throw new TypeError('Invalid organization operation identifier.')
  const response = await client.execute({
    contractVersion: 1,
    operationId,
    scope: 'runtime',
    commandName: 'mmoomm.organization.list',
    payload: {}
  })
  const result = unwrapCompletedResult(response, operationId)
  if (!result || !isListResult(result)) throw new TypeError('Invalid organization list response.')
  const eligible = result.organizations.filter(
    (organization): organization is (typeof result.organizations)[number] & { role: 'owner' | 'manager' } =>
      organization.role === 'owner' || organization.role === 'manager'
  )
  const counts = new Map<string, number>()
  for (const organization of eligible) {
    const key = organization.name.trim().toLocaleLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return eligible
    .filter((organization) => counts.get(organization.name.trim().toLocaleLowerCase()) === 1)
    .map(({ organizationId, name, role }) => ({ organizationId, name, role }))
}
