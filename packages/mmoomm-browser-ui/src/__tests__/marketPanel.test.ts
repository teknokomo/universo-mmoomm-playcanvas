import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMmoommMarketPanel, type MmoommBrowserMarketClient, type MmoommMarketCommand } from '../marketPanel.js'
import type { MmoommMarketPanelHandle } from '../marketPanelContracts.js'
import type { MmoommBrowserOrganizationClient, MmoommOrganizationCommand } from '../organizationPanel.js'
import {
  formatCurrencyUnits,
  isMarketMutationResult,
  parseCurrencyAmountToUnits,
  type MarketMutationCommand
} from '../marketPanelContracts.js'

const organizationId = '019b0000-0000-7000-8000-000000000501'
const marketOrderId = '019b0000-0000-7000-8000-000000000502'
const marketCodes = ['IRON_ORE', 'HYDROGEN'] as const
const catalog = [
  { code: 'IRON_ORE', unitCode: 'Kg', name: { en: 'Iron ore', ru: 'Железная руда' } },
  { code: 'HYDROGEN', unitCode: 'L', name: { en: 'Hydrogen', ru: 'Водород' } }
]
const envelope = (command: { operationId: string }, result: unknown) => ({
  contractVersion: 1,
  operationId: command.operationId,
  status: 'completed',
  result
})

const mounted: Array<{ container: HTMLElement; handle: MmoommMarketPanelHandle }> = []
let operationCounter = 501

type PendingMarketMutationStore = { value: unknown }

const mountPanel = (
  locale: 'en' | 'ru' = 'en',
  organizationRoles: readonly ('owner' | 'manager' | 'member')[] = [],
  pendingStore: PendingMarketMutationStore = { value: null }
) => {
  const container = document.createElement('div')
  document.body.append(container)
  const commands: MmoommMarketCommand[] = []
  const organizationCommands: MmoommOrganizationCommand[] = []
  let accountType: 'player' | 'organization' = 'player'
  let selectedItem = 'IRON_ORE'
  let ownOrders: Array<{
    orderId: string
    side: 'buy' | 'sell'
    quantity: number
    remainingQuantity: number
    limitPriceUnits: number
  }> = []

  const marketExecute = vi.fn<MmoommBrowserMarketClient['execute']>(async (command) => {
    commands.push(command)
    if (command.commandName === 'mmoomm.market.orderbook.snapshot') {
      accountType = command.payload.accountType
      selectedItem = command.payload.itemCode ?? marketCodes[0]
      return envelope(command, {
        marketCode: 'SOL',
        currencyCode: 'ISK',
        itemCode: selectedItem,
        priceUnitsPerCurrencyUnit: 1000,
        catalog,
        account: { type: accountType, balanceMinorUnits: '1000000', itemQuantity: 20 },
        bids: [{ priceUnits: 1200, quantity: 5, orderCount: 2 }],
        asks: [{ priceUnits: 1400, quantity: 3, orderCount: 1 }],
        ownOrders
      })
    }
    if (command.commandName === 'mmoomm.market.order.place') {
      ownOrders = [
        {
          orderId: marketOrderId,
          side: command.payload.side,
          quantity: command.payload.quantity,
          remainingQuantity: command.payload.quantity,
          limitPriceUnits: command.payload.limitPriceUnits
        }
      ]
      return envelope(command, {
        type: 'place',
        operationId: command.operationId,
        orderId: marketOrderId,
        status: 'open',
        filledQuantity: 0,
        remainingQuantity: command.payload.quantity,
        fills: [],
        releasedMoneyUnits: 0
      })
    }
    ownOrders = []
    return envelope(command, {
      type: 'cancel',
      operationId: command.operationId,
      orderId: command.payload.orderId,
      side: 'buy',
      cancelledQuantity: 2,
      releasedMoneyUnits: 2,
      releasedItemQuantity: 0
    })
  })

  const client: MmoommBrowserMarketClient = {
    execute: marketExecute,
    createOperationId: () => '019b0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0'),
    loadPendingMutation: () => pendingStore.value,
    persistPendingMutation: (command) => {
      pendingStore.value = command
    },
    clearPendingMutation: () => {
      pendingStore.value = null
    },
    dispose: vi.fn()
  }
  let organizationClient: MmoommBrowserOrganizationClient | null = null
  if (organizationRoles.length > 0) {
    organizationClient = {
      execute: vi.fn(async (command) => {
        organizationCommands.push(command)
        if (command.commandName !== 'mmoomm.organization.list') return envelope(command, {})
        return envelope(command, {
          organizations: organizationRoles.map((role, index) => ({
            organizationId: index === 0 ? organizationId : '019b0000-0000-7000-8000-' + String(600 + index).padStart(12, '0'),
            name: role === 'member' ? 'Member Guild' : role === 'owner' ? 'Owner Guild' : 'Manager Guild',
            role,
            revision: 1
          }))
        })
      }),
      createOperationId: () => '019b0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0'),
      dispose: vi.fn()
    }
  }

  const handle = createMmoommMarketPanel({
    container,
    client,
    ...(organizationClient ? { organizationClient } : {}),
    locale
  })
  mounted.push({ container, handle })
  return { container, handle, client, organizationClient, marketExecute, commands, organizationCommands, pendingStore }
}

const actionButton = (container: HTMLElement, action: string): HTMLButtonElement | null =>
  container.querySelector<HTMLButtonElement>('[data-market-action="' + action + '"]')

const waitForReady = async (container: HTMLElement, locale: 'en' | 'ru' = 'en'): Promise<void> => {
  const ready = locale === 'ru' ? 'Данные рынка актуальны.' : 'Market data is up to date.'
  await vi.waitFor(() => expect(container.querySelector('[role="status"]')?.textContent).toBe(ready))
}

afterEach(() => {
  for (const item of mounted.splice(0)) {
    item.handle.dispose()
    item.container.remove()
  }
})

describe('MMOOMM market panel', () => {
  it('validates fills against the submitted side, limit price, and escrow refund', () => {
    const operationId = '019b0000-0000-7000-8000-000000000503'
    const restingOrderId = '019b0000-0000-7000-8000-000000000504'
    const buyCommand: MarketMutationCommand = {
      contractVersion: 1,
      operationId,
      scope: 'runtime',
      commandName: 'mmoomm.market.order.place',
      payload: { accountType: 'player', side: 'buy', itemCode: 'IRON_ORE', quantity: 2, limitPriceUnits: 1_000 }
    }
    const makePlaceResult = (overrides: Record<string, unknown> = {}) => ({
      type: 'place',
      operationId,
      orderId: marketOrderId,
      status: 'partially_filled',
      filledQuantity: 1,
      remainingQuantity: 1,
      fills: [{ restingOrderId, quantity: 1, priceUnits: 900, totalPriceUnits: 900 }],
      releasedMoneyUnits: 100,
      ...overrides
    })

    expect(isMarketMutationResult(makePlaceResult(), buyCommand)).toBe(true)
    expect(
      isMarketMutationResult(
        makePlaceResult({ fills: [{ restingOrderId, quantity: 1, priceUnits: 1_001, totalPriceUnits: 1_001 }] }),
        buyCommand
      )
    ).toBe(false)
    expect(isMarketMutationResult(makePlaceResult({ releasedMoneyUnits: 99 }), buyCommand)).toBe(false)

    const sellCommand: MarketMutationCommand = {
      ...buyCommand,
      payload: { ...buyCommand.payload, side: 'sell', limitPriceUnits: 900 }
    }
    expect(
      isMarketMutationResult(
        makePlaceResult({ fills: [{ restingOrderId, quantity: 1, priceUnits: 950, totalPriceUnits: 950 }], releasedMoneyUnits: 0 }),
        sellCommand
      )
    ).toBe(true)
    expect(
      isMarketMutationResult(
        makePlaceResult({ fills: [{ restingOrderId, quantity: 1, priceUnits: 899, totalPriceUnits: 899 }], releasedMoneyUnits: 0 }),
        sellCommand
      )
    ).toBe(false)
    expect(isMarketMutationResult(makePlaceResult({ releasedMoneyUnits: 1 }), sellCommand)).toBe(false)
  })

  it('loads localized market data and only offers owner or manager organization accounts', async () => {
    const panel = mountPanel('ru', ['owner', 'manager', 'member'])
    await waitForReady(panel.container, 'ru')

    expect(panel.container.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe('Рынок · Солнце')
    expect(panel.container.textContent).toContain('Железная руда')
    expect(panel.container.textContent).toContain('Доступный баланс')
    expect(panel.container.textContent).toContain('Заявки на покупку')
    expect(panel.container.textContent).toContain('Заявки на продажу')
    expect(panel.container.textContent).toContain('1,2 ISK')
    expect(panel.container.textContent).toContain('1,4 ISK')
    expect(panel.container.textContent).toContain('20 Kg')

    const account = panel.container.querySelector<HTMLSelectElement>('select[aria-label="Счёт"]')
    if (!account) throw new Error('Market account selector was not rendered.')
    expect(Array.from(account.options).map((option) => option.textContent)).toEqual([
      'Личный кошелёк и рыночный запас',
      'Owner Guild · Владелец',
      'Manager Guild · Управляющий'
    ])
    expect(Array.from(account.options).some((option) => option.textContent?.includes('Member Guild'))).toBe(false)
    expect(panel.container.textContent).not.toContain(organizationId)
    expect(panel.container.textContent).not.toContain(marketOrderId)

    account.value = organizationId
    account.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() =>
      expect(
        panel.commands.some(
          (command) =>
            command.commandName === 'mmoomm.market.orderbook.snapshot' &&
            command.payload.accountType === 'organization' &&
            command.payload.organizationId === organizationId
        )
      ).toBe(true)
    )
    expect(
      panel.commands.some(
        (command) =>
          command.commandName === 'mmoomm.market.orderbook.snapshot' &&
          command.payload.accountType === 'player' &&
          'organizationId' in command.payload
      )
    ).toBe(false)
  })

  it('preserves the selected market item when switching accounts', async () => {
    const panel = mountPanel('en', ['owner'])
    await waitForReady(panel.container)

    const account = panel.container.querySelector<HTMLSelectElement>('select[aria-label="Account"]')
    const item = panel.container.querySelector<HTMLSelectElement>('select[aria-label="Item"]')
    if (!account || !item) throw new Error('Market selectors were not rendered.')

    item.value = 'HYDROGEN'
    item.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() => {
      const latestSnapshot = panel.commands.filter((command) => command.commandName === 'mmoomm.market.orderbook.snapshot').slice(-1)[0]
      expect(latestSnapshot).toMatchObject({ payload: { accountType: 'player', itemCode: 'HYDROGEN' } })
    })

    account.value = organizationId
    account.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() => {
      const latestSnapshot = panel.commands.filter((command) => command.commandName === 'mmoomm.market.orderbook.snapshot').slice(-1)[0]
      expect(latestSnapshot).toMatchObject({
        payload: { accountType: 'organization', organizationId, itemCode: 'HYDROGEN' }
      })
    })
    expect(item.value).toBe('HYDROGEN')
  })

  it('clears the previous account snapshot when a new item snapshot fails', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const item = panel.container.querySelector<HTMLSelectElement>('select[aria-label="Item"]')
    if (!item) throw new Error('Market item selector was not rendered.')
    panel.marketExecute.mockImplementationOnce(async () => {
      throw new Error('Market read unavailable.')
    })
    item.value = 'HYDROGEN'
    item.dispatchEvent(new Event('change', { bubbles: true }))

    await vi.waitFor(() =>
      expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe('Market data is unavailable. Refresh and try again.')
    )
    expect(panel.container.querySelectorAll('.mmoomm-browser-ui__panel-summary')[0]?.textContent).toBe('')
    expect(panel.container.textContent).not.toContain('1.2 ISK')
    expect(panel.container.textContent).not.toContain('1.4 ISK')
    expect(item.disabled).toBe(false)
    expect(actionButton(panel.container, 'place')?.disabled).toBe(true)
    expect(item.value).toBe('HYDROGEN')

    item.value = 'IRON_ORE'
    item.dispatchEvent(new Event('change', { bubbles: true }))
    await waitForReady(panel.container)

    expect(item.disabled).toBe(false)
    expect(item.value).toBe('IRON_ORE')
    expect(panel.commands.filter((command) => command.commandName === 'mmoomm.market.orderbook.snapshot').slice(-1)[0]).toMatchObject({
      payload: { itemCode: 'IRON_ORE' }
    })
  })

  it('retries the exact uncertain order after a failed refresh', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const quantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    const price = panel.container.querySelector<HTMLInputElement>('input[aria-label="Limit price per item"]')
    if (!quantity || !price) throw new Error('Market order inputs were not rendered.')
    quantity.value = '1'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '2'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    const defaultExecute = panel.marketExecute.getMockImplementation()
    if (!defaultExecute) throw new Error('Market command mock implementation was not available.')
    let failFirstOrder = true
    let failNextSnapshot = false
    const attempts: MmoommMarketCommand[] = []
    panel.marketExecute.mockImplementation(async (command) => {
      if (command.commandName === 'mmoomm.market.orderbook.snapshot' && failNextSnapshot) {
        failNextSnapshot = false
        throw new Error('Market refresh unavailable.')
      }
      if (command.commandName === 'mmoomm.market.order.place') {
        attempts.push(command)
        if (failFirstOrder) {
          failFirstOrder = false
          failNextSnapshot = true
          throw new Error('Order acknowledgement unavailable.')
        }
      }
      return defaultExecute(command)
    })
    actionButton(panel.container, 'place')?.click()
    await vi.waitFor(() => expect(actionButton(panel.container, 'retry')?.hidden).toBe(false))
    actionButton(panel.container, 'refresh')?.click()
    await vi.waitFor(() =>
      expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe('Market data is unavailable. Refresh and try again.')
    )
    actionButton(panel.container, 'retry')?.click()
    await waitForReady(panel.container)

    expect(attempts).toHaveLength(2)
    expect(attempts[0]).toBe(attempts[1])
    expect(actionButton(panel.container, 'retry')?.hidden).toBe(true)
  })

  it.each([401, 429])('restores a pending order after remount and keeps it after a %s retry refusal', async (status) => {
    const pendingStore: PendingMarketMutationStore = { value: null }
    const firstPanel = mountPanel('en', [], pendingStore)
    await waitForReady(firstPanel.container)
    const quantity = firstPanel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    const price = firstPanel.container.querySelector<HTMLInputElement>('input[aria-label="Limit price per item"]')
    if (!quantity || !price) throw new Error('Market order inputs were not rendered.')
    quantity.value = '1'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '2'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    firstPanel.marketExecute.mockRejectedValueOnce(new Error('Order acknowledgement unavailable.'))
    actionButton(firstPanel.container, 'place')?.click()
    await vi.waitFor(() => expect(actionButton(firstPanel.container, 'retry')?.hidden).toBe(false))
    expect(pendingStore.value).toMatchObject({ commandName: 'mmoomm.market.order.place' })

    firstPanel.handle.dispose()
    firstPanel.container.remove()
    const restoredPanel = mountPanel('en', [], pendingStore)
    await vi.waitFor(() => {
      expect(actionButton(restoredPanel.container, 'retry')?.hidden).toBe(false)
      expect(restoredPanel.container.querySelector('[role="status"]')?.textContent).toBe(
        'The market operation could not be confirmed. Retry the same operation safely.'
      )
    })
    restoredPanel.marketExecute.mockRejectedValueOnce(
      Object.assign(new Error('Original operation status is still unknown.'), { status, code: 'MARKET_REPLAY_UNAVAILABLE' })
    )
    actionButton(restoredPanel.container, 'retry')?.click()
    await vi.waitFor(() =>
      expect(restoredPanel.container.querySelector('[role="alert"]')?.textContent).toBe(
        'The market operation could not be confirmed. Retry the same operation safely.'
      )
    )
    expect(actionButton(restoredPanel.container, 'retry')?.hidden).toBe(false)
    expect(pendingStore.value).toMatchObject({ commandName: 'mmoomm.market.order.place' })

    actionButton(restoredPanel.container, 'retry')?.click()
    await waitForReady(restoredPanel.container)
    expect(restoredPanel.commands.filter((command) => command.commandName === 'mmoomm.market.order.place')).toHaveLength(1)
    expect(pendingStore.value).toBeNull()
  })

  it('does not send a market order when its pending command cannot be stored', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const quantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    const price = panel.container.querySelector<HTMLInputElement>('input[aria-label="Limit price per item"]')
    if (!quantity || !price) throw new Error('Market order inputs were not rendered.')
    quantity.value = '1'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '2'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    vi.spyOn(panel.client, 'persistPendingMutation').mockImplementation(() => {
      throw new Error('Storage unavailable.')
    })

    actionButton(panel.container, 'place')?.click()
    await vi.waitFor(() =>
      expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe(
        'A pending market operation cannot be safely restored. Resolve browser storage access before trading.'
      )
    )
    expect(panel.commands.some((command) => command.commandName === 'mmoomm.market.order.place')).toBe(false)
  })

  it('keeps trading blocked until a refresh validates pending mutation storage', async () => {
    const pendingStore = { value: { commandName: 'mmoomm.market.order.place' } }
    const panel = mountPanel('en', [], pendingStore)
    await vi.waitFor(() =>
      expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe(
        'A pending market operation cannot be safely restored. Resolve browser storage access before trading.'
      )
    )
    expect(actionButton(panel.container, 'place')?.disabled).toBe(true)

    pendingStore.value = null
    actionButton(panel.container, 'refresh')?.click()
    await waitForReady(panel.container)

    const quantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    const price = panel.container.querySelector<HTMLInputElement>('input[aria-label="Limit price per item"]')
    if (!quantity || !price) throw new Error('Market order inputs were not rendered.')
    quantity.value = '1'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '2'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'place')?.disabled).toBe(false)
  })

  it.each([
    ['en', 'The market rejected this request. Refresh before trying again.'],
    ['ru', 'Рынок отклонил запрос. Обновите данные рынка перед новой попыткой.']
  ] as const)('clears a definitive market refusal and recovers after refresh (%s)', async (locale, rejectedMessage) => {
    const panel = mountPanel(locale)
    await waitForReady(panel.container, locale)

    const quantity = panel.container.querySelector<HTMLInputElement>(
      'input[aria-label="' + (locale === 'ru' ? 'Количество' : 'Quantity') + '"]'
    )
    const price = panel.container.querySelector<HTMLInputElement>(
      'input[aria-label="' + (locale === 'ru' ? 'Цена за предмет' : 'Limit price per item') + '"]'
    )
    if (!quantity || !price) throw new Error('Market order inputs were not rendered.')
    quantity.value = '2'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '1'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(panel.container, 'place')?.click()
    await vi.waitFor(() => expect(panel.commands.some((command) => command.commandName === 'mmoomm.market.order.place')).toBe(true))
    await waitForReady(panel.container, locale)

    const cancelButton = actionButton(panel.container, 'cancel')
    if (!cancelButton) throw new Error('Market cancellation control was not rendered.')
    panel.marketExecute.mockRejectedValueOnce(
      Object.assign(new Error('The market order is no longer open.'), { status: 409, code: 'MMOOMM_MARKET_ORDER_NOT_OPEN' })
    )
    cancelButton.click()

    await vi.waitFor(() => expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe(rejectedMessage))
    expect(actionButton(panel.container, 'retry')?.hidden).toBe(true)
    expect(actionButton(panel.container, 'refresh')?.disabled).toBe(false)
    expect(actionButton(panel.container, 'cancel')?.disabled).toBe(true)

    actionButton(panel.container, 'refresh')?.click()
    await waitForReady(panel.container, locale)
    expect(actionButton(panel.container, 'retry')?.hidden).toBe(true)
    expect(actionButton(panel.container, 'cancel')?.disabled).toBe(false)
  })

  it('places and cancels an order with exact price units and hides protocol identifiers', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const account = panel.container.querySelector<HTMLSelectElement>('select[aria-label="Account"]')
    expect(account?.value).toBe('player')
    expect(panel.commands[0]).toMatchObject({
      commandName: 'mmoomm.market.orderbook.snapshot',
      payload: { accountType: 'player' }
    })
    expect(panel.commands[0]?.commandName === 'mmoomm.market.orderbook.snapshot' && 'organizationId' in panel.commands[0].payload).toBe(
      false
    )

    const quantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    const price = panel.container.querySelector<HTMLInputElement>('input[aria-label="Limit price per item"]')
    if (!quantity || !price) throw new Error('Market order inputs were not rendered.')
    quantity.value = '2'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '1.234'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'place')?.disabled).toBe(false)
    expect(actionButton(panel.container, 'place')?.tagName).toBe('BUTTON')
    expect(actionButton(panel.container, 'place')?.tabIndex).toBe(0)

    price.value = '1.2345'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'place')?.disabled).toBe(true)
    expect(panel.commands.filter((command) => command.commandName === 'mmoomm.market.order.place')).toHaveLength(0)

    price.value = '1.234'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(panel.container, 'place')?.click()
    await vi.waitFor(() => expect(panel.commands.some((command) => command.commandName === 'mmoomm.market.order.place')).toBe(true))
    const placeCommand = panel.commands.find((command) => command.commandName === 'mmoomm.market.order.place')
    expect(placeCommand).toMatchObject({
      contractVersion: 1,
      scope: 'runtime',
      commandName: 'mmoomm.market.order.place',
      payload: {
        accountType: 'player',
        side: 'buy',
        itemCode: 'IRON_ORE',
        quantity: 2,
        limitPriceUnits: 1234
      }
    })
    expect(placeCommand?.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
    await waitForReady(panel.container)
    const cancel = actionButton(panel.container, 'cancel')
    expect(cancel?.getAttribute('aria-label')).toBe('Cancel order')
    expect(cancel?.tabIndex).toBe(0)
    cancel?.click()
    await vi.waitFor(() => expect(panel.commands.some((command) => command.commandName === 'mmoomm.market.order.cancel')).toBe(true))
    expect(panel.commands.find((command) => command.commandName === 'mmoomm.market.order.cancel')).toMatchObject({
      commandName: 'mmoomm.market.order.cancel',
      payload: { orderId: marketOrderId }
    })
    await waitForReady(panel.container)
    expect(panel.container.textContent).not.toContain(marketOrderId)
    expect(panel.client.dispose).not.toHaveBeenCalled()
  })

  it('places an order when the PCUI button is activated with Enter', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)

    const quantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    const price = panel.container.querySelector<HTMLInputElement>('input[aria-label="Limit price per item"]')
    const placeButton = actionButton(panel.container, 'place')
    if (!quantity || !price || !placeButton) throw new Error('Market order controls were not rendered.')

    quantity.value = '2'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    price.value = '1.234'
    price.dispatchEvent(new Event('input', { bubbles: true }))
    placeButton.focus()
    expect(document.activeElement).toBe(placeButton)
    placeButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))

    await vi.waitFor(() => expect(panel.commands.some((command) => command.commandName === 'mmoomm.market.order.place')).toBe(true))
    expect(panel.commands.filter((command) => command.commandName === 'mmoomm.market.order.place')).toHaveLength(1)
  })

  it('parses currency amounts exactly to thousandths and formats without floating point', () => {
    expect(parseCurrencyAmountToUnits('12.345')).toBe(12_345)
    expect(parseCurrencyAmountToUnits('12,3')).toBe(12_300)
    expect(parseCurrencyAmountToUnits('0.001')).toBe(1)
    expect(parseCurrencyAmountToUnits('0')).toBeNull()
    expect(parseCurrencyAmountToUnits('1.0001')).toBeNull()
    expect(parseCurrencyAmountToUnits('1e3')).toBeNull()
    expect(formatCurrencyUnits('12345', 'en')).toBe('12.345')
    expect(formatCurrencyUnits('12345', 'ru')).toBe('12,345')
  })
})
