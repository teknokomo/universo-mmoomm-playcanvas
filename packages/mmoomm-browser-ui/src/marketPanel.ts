import { Button, TextInput } from '@playcanvas/pcui'
import { localizeUiText, type MmoommBrowserUiLocale } from './localization.js'
import { createElement, type MmoommBrowserOrganizationClient } from './organizationPanelContracts.js'
import {
  createMarketCommand,
  formatCurrencyUnits,
  isDefinitiveMarketHttpRejection,
  isMarketMutationCommand,
  isMarketMutationResult,
  isMarketSnapshot,
  loadMarketOrganizationChoices,
  MAX_MARKET_ORDER_QUANTITY,
  parseCurrencyAmountToUnits,
  unwrapMarketCommandResult,
  type MarketCatalogEntry,
  type MarketCopyKey,
  type MarketDepthLevel,
  type MarketMutationCommand,
  type MarketOwnOrder,
  type MarketSnapshot,
  type MmoommBrowserMarketClient
} from './marketPanelContracts.js'

type ButtonHandle = Readonly<{
  component: Button
  element: HTMLButtonElement
  unbind: () => void
}>
type OrganizationChoice = Readonly<{ organizationId: string; name: string; role: 'owner' | 'manager' }>
type SelectedAccount = Readonly<{ accountType: 'player' }> | Readonly<{ accountType: 'organization'; organizationId: string }>

export interface MmoommMarketPanelOptions {
  container: HTMLElement
  client: MmoommBrowserMarketClient
  organizationClient?: MmoommBrowserOrganizationClient | null
  locale: MmoommBrowserUiLocale
}

export const createMmoommMarketPanel = (options: MmoommMarketPanelOptions) => {
  const { container, client, organizationClient, locale } = options
  if (!container?.ownerDocument) throw new TypeError('A market panel container is required.')
  const document = container.ownerDocument
  const copy = (key: MarketCopyKey): string => localizeUiText(key, locale)
  const root = createElement(document, 'section', 'mmoomm-browser-ui__market mmoomm-browser-ui__panel')
  root.dataset.mmoommMarket = ''
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', copy('marketTitle'))

  const heading = createElement(document, 'h3', 'mmoomm-browser-ui__panel-title')
  heading.textContent = copy('marketTitle')
  const status = createElement(document, 'p', 'mmoomm-browser-ui__market-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__market-toolbar')
  const content = createElement(document, 'div', 'mmoomm-browser-ui__market-content')

  const accountSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const accountHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  accountHeading.textContent = copy('marketAccount')
  const accountLabel = createElement(document, 'label')
  accountLabel.append(document.createTextNode(copy('marketAccount') + ' '))
  const accountSelect = createElement(document, 'select')
  accountSelect.setAttribute('aria-label', copy('marketAccount'))
  accountLabel.append(accountSelect)
  const accountSummary = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const itemLabel = createElement(document, 'label')
  itemLabel.append(document.createTextNode(copy('marketItem') + ' '))
  const itemSelect = createElement(document, 'select')
  itemSelect.setAttribute('aria-label', copy('marketItem'))
  itemLabel.append(itemSelect)
  accountSection.append(accountHeading, accountLabel, accountSummary, itemLabel)

  const orderSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const orderHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  orderHeading.textContent = copy('marketPlaceOrder')
  const sideLabel = createElement(document, 'label')
  sideLabel.append(document.createTextNode(copy('marketSide') + ' '))
  const sideSelect = createElement(document, 'select')
  sideSelect.setAttribute('aria-label', copy('marketSide'))
  for (const [value, key] of [
    ['buy', 'marketBuy'],
    ['sell', 'marketSell']
  ] as const) {
    const option = createElement(document, 'option')
    option.value = value
    option.textContent = copy(key)
    sideSelect.appendChild(option)
  }
  sideLabel.append(sideSelect)

  const quantityComponent = new TextInput({ value: '1' })
  const quantityInput = quantityComponent.dom.querySelector<HTMLInputElement>('input')
  if (!quantityInput) {
    quantityComponent.destroy()
    throw new TypeError('The market quantity control could not be created.')
  }
  quantityComponent.dom.classList.add('mmoomm-browser-ui__market-input')
  quantityInput.type = 'text'
  quantityInput.inputMode = 'numeric'
  quantityInput.autocomplete = 'off'
  quantityInput.maxLength = 10
  quantityInput.setAttribute('aria-label', copy('marketQuantity'))
  const quantityLabel = createElement(document, 'label')
  quantityLabel.append(document.createTextNode(copy('marketQuantity') + ' '), quantityComponent.dom)

  const priceComponent = new TextInput({ value: '' })
  const priceInput = priceComponent.dom.querySelector<HTMLInputElement>('input')
  if (!priceInput) {
    quantityComponent.destroy()
    priceComponent.destroy()
    throw new TypeError('The market price control could not be created.')
  }
  priceComponent.dom.classList.add('mmoomm-browser-ui__market-input')
  priceInput.type = 'text'
  priceInput.inputMode = 'decimal'
  priceInput.autocomplete = 'off'
  priceInput.maxLength = 24
  priceInput.setAttribute('aria-label', copy('marketLimitPrice'))
  const priceLabel = createElement(document, 'label')
  priceLabel.append(document.createTextNode(copy('marketLimitPrice') + ' '), priceComponent.dom)
  const placeValidation = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const placeButtonHost = createElement(document, 'div', 'mmoomm-browser-ui__market-actions')
  orderSection.append(orderHeading, sideLabel, quantityLabel, priceLabel, placeValidation, placeButtonHost)

  const depthSection = createElement(document, 'section', 'mmoomm-browser-ui__market-depth')
  const bidsSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const bidsHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  bidsHeading.textContent = copy('marketBids')
  const bidsContent = createElement(document, 'div', 'mmoomm-browser-ui__market-table-scroll')
  bidsContent.tabIndex = 0
  bidsContent.setAttribute('role', 'region')
  bidsContent.setAttribute('aria-label', copy('marketBids'))
  bidsSection.append(bidsHeading, bidsContent)
  const asksSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const asksHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  asksHeading.textContent = copy('marketAsks')
  const asksContent = createElement(document, 'div', 'mmoomm-browser-ui__market-table-scroll')
  asksContent.tabIndex = 0
  asksContent.setAttribute('role', 'region')
  asksContent.setAttribute('aria-label', copy('marketAsks'))
  asksSection.append(asksHeading, asksContent)
  depthSection.append(bidsSection, asksSection)

  const ownOrdersSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const ownOrdersHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  ownOrdersHeading.textContent = copy('marketOwnOrders')
  const ownOrdersList = createElement(document, 'div', 'mmoomm-browser-ui__market-orders')
  ownOrdersSection.append(ownOrdersHeading, ownOrdersList)

  content.append(accountSection, orderSection, depthSection, ownOrdersSection)
  root.append(heading, toolbar, status, content)
  container.appendChild(root)

  let disposed = false
  let busy = false
  let requiresRefresh = false
  let selectedItemCode = ''
  let catalog: readonly MarketCatalogEntry[] = []
  let snapshot: MarketSnapshot | null = null
  let organizationChoices: readonly OrganizationChoice[] = []
  let organizationChoicesUnavailable = false
  let organizationSelectionUnavailable = false
  let pendingStorageInvalid = false
  let uncertainCommand: MarketMutationCommand | null = null
  try {
    const pendingMutation = client.loadPendingMutation()
    if (pendingMutation !== null) {
      if (!isMarketMutationCommand(pendingMutation)) throw new TypeError('Invalid stored market operation.')
      uncertainCommand = pendingMutation
    }
  } catch {
    pendingStorageInvalid = true
  }
  const staticButtons: ButtonHandle[] = []
  const dynamicButtons: ButtonHandle[] = []
  const listeners: Array<() => void> = []

  const setStatus = (key: MarketCopyKey, tone: 'default' | 'error' | 'success' = 'default'): void => {
    if (disposed) return
    status.textContent = copy(key)
    status.dataset.tone = tone
    status.setAttribute('role', tone === 'error' ? 'alert' : 'status')
    status.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite')
  }

  const createButton = (
    parent: HTMLElement,
    label: string,
    action: string,
    callback: () => void | Promise<void>,
    collection: ButtonHandle[]
  ): HTMLButtonElement => {
    const component = new Button({ text: label })
    const element = component.dom as HTMLButtonElement
    element.type = 'button'
    element.dataset.marketAction = action
    element.setAttribute('aria-label', label)
    const listener = (): void => {
      if (!disposed) {
        void Promise.resolve()
          .then(callback)
          .catch(() => setStatus('marketUnavailable', 'error'))
      }
    }
    const handle = component.on('click', listener)
    collection.push({ component, element, unbind: () => handle.unbind() })
    parent.appendChild(element)
    return element
  }

  const cleanupButtons = (collection: ButtonHandle[]): void => {
    for (const button of collection.splice(0).reverse()) {
      button.unbind()
      button.component.destroy()
    }
  }

  const clearOwnOrderControls = (): void => {
    cleanupButtons(dynamicButtons)
    ownOrdersList.replaceChildren()
  }

  const refreshButton = createButton(toolbar, copy('marketRefresh'), 'refresh', () => refresh(), staticButtons)
  const retryButton = createButton(toolbar, copy('marketRetry'), 'retry', () => retryUncertainCommand(), staticButtons)
  retryButton.hidden = true
  const placeButton = createButton(placeButtonHost, copy('marketPlaceOrder'), 'place', () => placeOrder(), staticButtons)

  const currentAccount = (): SelectedAccount | null => {
    if (accountSelect.value === 'player') return { accountType: 'player' }
    const organization = organizationChoices.find((choice) => choice.organizationId === accountSelect.value)
    return organization ? { accountType: 'organization', organizationId: organization.organizationId } : null
  }

  const currentCatalogItem = (): MarketCatalogEntry | null => snapshot?.catalog.find((item) => item.code === itemSelect.value) ?? null

  const currentQuantity = (): number | null => {
    const value = quantityInput.value.trim()
    if (!/^[1-9][0-9]{0,6}$/u.test(value)) return null
    const quantity = Number(value)
    return Number.isSafeInteger(quantity) && quantity <= MAX_MARKET_ORDER_QUANTITY ? quantity : null
  }

  const currentPriceUnits = (): number | null => parseCurrencyAmountToUnits(priceInput.value)

  const orderValidation = (): MarketCopyKey | null => {
    const account = currentAccount()
    if (organizationSelectionUnavailable) return 'marketOrganizationSelectionUnavailable'
    if (account?.accountType === 'organization' && organizationChoicesUnavailable) return 'marketOrganizationsUnavailable'
    if (!snapshot || !account || !currentCatalogItem()) return 'marketUnavailable'
    const quantity = currentQuantity()
    const priceUnits = currentPriceUnits()
    if (quantity === null) return 'marketInvalidQuantity'
    if (priceUnits === null) return 'marketInvalidPrice'
    if (sideSelect.value === 'sell' && quantity > snapshot.account.itemQuantity) return 'marketInsufficientItems'
    if (sideSelect.value === 'buy') {
      const total = BigInt(quantity) * BigInt(priceUnits)
      if (total > BigInt(snapshot.account.balanceMinorUnits)) return 'marketInsufficientFunds'
    }
    return null
  }

  const updateControlState = (): void => {
    if (disposed) return
    const locked = busy || requiresRefresh || uncertainCommand !== null || pendingStorageInvalid
    const selectionLocked = busy || uncertainCommand !== null
    refreshButton.disabled = busy
    retryButton.hidden = uncertainCommand === null
    retryButton.disabled = busy || uncertainCommand === null
    accountSelect.disabled = selectionLocked || (organizationChoices.length === 0 && !organizationClient)
    itemSelect.disabled = selectionLocked || catalog.length === 0
    sideSelect.disabled = locked || !snapshot
    quantityInput.disabled = locked || !snapshot
    priceInput.disabled = locked || !snapshot
    quantityComponent.enabled = !locked && snapshot !== null
    priceComponent.enabled = !locked && snapshot !== null
    const validation = orderValidation()
    placeValidation.textContent = validation ? copy(validation) : ''
    placeButton.disabled = locked || validation !== null
    for (const button of dynamicButtons) button.element.disabled = locked
  }

  const renderAccountOptions = (preferredValue = accountSelect.value): void => {
    const playerOption = createElement(document, 'option')
    playerOption.value = 'player'
    playerOption.textContent = copy('marketPlayerAccount')
    accountSelect.replaceChildren(playerOption)
    for (const organization of organizationChoices) {
      const option = createElement(document, 'option')
      option.value = organization.organizationId
      option.textContent =
        organization.name + ' · ' + copy(organization.role === 'owner' ? 'organizationRoleOwner' : 'organizationRoleManager')
      accountSelect.appendChild(option)
    }
    const validPreferred = Array.from(accountSelect.options).some((option) => option.value === preferredValue)
    if (validPreferred) {
      organizationSelectionUnavailable = false
      accountSelect.value = preferredValue
      return
    }
    if (preferredValue !== 'player') {
      const unavailableOption = createElement(document, 'option')
      unavailableOption.value = preferredValue
      unavailableOption.textContent = copy('marketOrganizationSelectionUnavailable')
      unavailableOption.disabled = true
      accountSelect.appendChild(unavailableOption)
      accountSelect.value = preferredValue
      organizationSelectionUnavailable = true
      return
    }
    organizationSelectionUnavailable = false
    accountSelect.value = 'player'
  }

  const renderItemOptions = (catalog: readonly MarketCatalogEntry[], preferredCode: string): void => {
    itemSelect.replaceChildren()
    for (const item of catalog) {
      const option = createElement(document, 'option')
      option.value = item.code
      option.textContent = item.name[locale] + ' · ' + item.unitCode
      itemSelect.appendChild(option)
    }
    const hasPreferred = catalog.some((item) => item.code === preferredCode)
    const selectedCode = hasPreferred ? preferredCode : catalog[0]?.code ?? ''
    itemSelect.value = selectedCode
    selectedItemCode = selectedCode
  }

  const renderDepthTable = (containerElement: HTMLElement, rows: readonly MarketDepthLevel[]): void => {
    const table = createElement(document, 'table', 'mmoomm-browser-ui__market-table')
    const caption = createElement(document, 'caption', 'mmoomm-browser-ui__visually-hidden')
    caption.textContent = containerElement === bidsContent ? copy('marketBids') : copy('marketAsks')
    const head = createElement(document, 'thead')
    const headerRow = createElement(document, 'tr')
    for (const key of ['marketPrice', 'marketQuantity', 'marketOrders'] as const) {
      const cell = createElement(document, 'th')
      cell.scope = 'col'
      cell.textContent = copy(key)
      headerRow.appendChild(cell)
    }
    head.appendChild(headerRow)
    const body = createElement(document, 'tbody')
    if (rows.length === 0) {
      const row = createElement(document, 'tr')
      const cell = createElement(document, 'td')
      cell.colSpan = 3
      cell.textContent = copy('marketDepthEmpty')
      row.appendChild(cell)
      body.appendChild(row)
    } else {
      for (const level of rows) {
        const row = createElement(document, 'tr')
        for (const value of [
          formatCurrencyUnits(level.priceUnits, locale) + ' ' + snapshot?.currencyCode,
          String(level.quantity),
          String(level.orderCount)
        ]) {
          const cell = createElement(document, 'td')
          cell.textContent = value
          row.appendChild(cell)
        }
        body.appendChild(row)
      }
    }
    table.append(caption, head, body)
    containerElement.replaceChildren(table)
  }

  const renderOwnOrders = (orders: readonly MarketOwnOrder[]): void => {
    clearOwnOrderControls()
    if (orders.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      empty.textContent = copy('marketNoOwnOrders')
      ownOrdersList.appendChild(empty)
      return
    }
    const item = currentCatalogItem()
    for (const order of orders) {
      const card = createElement(document, 'article', 'mmoomm-browser-ui__market-order')
      const summary = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      const side = copy(order.side === 'buy' ? 'marketBuy' : 'marketSell')
      summary.textContent =
        side +
        ' · ' +
        (item?.name[locale] ?? copy('marketItem')) +
        ' · ' +
        String(order.remainingQuantity) +
        ' / ' +
        String(order.quantity) +
        ' · ' +
        formatCurrencyUnits(order.limitPriceUnits, locale) +
        ' ' +
        (snapshot?.currencyCode ?? '')
      card.appendChild(summary)
      createButton(card, copy('marketCancelOrder'), 'cancel', () => cancelOrder(order), dynamicButtons)
      ownOrdersList.appendChild(card)
    }
  }

  const renderSnapshot = (next: MarketSnapshot): void => {
    if (next.account.type !== currentAccount()?.accountType) throw new TypeError('Mismatched market account snapshot.')
    snapshot = next
    catalog = next.catalog
    const requestedItem = selectedItemCode
    const selectedCode = requestedItem && catalog.some((item) => item.code === requestedItem) ? requestedItem : next.itemCode
    renderItemOptions(catalog, selectedCode)
    const item = currentCatalogItem()
    accountSummary.textContent =
      copy('marketBalance') +
      ': ' +
      formatCurrencyUnits(next.account.balanceMinorUnits, locale) +
      ' ' +
      next.currencyCode +
      ' · ' +
      (item?.name[locale] ?? copy('marketItem')) +
      ': ' +
      String(next.account.itemQuantity) +
      ' ' +
      (item?.unitCode ?? '')
    renderDepthTable(bidsContent, next.bids)
    renderDepthTable(asksContent, next.asks)
    renderOwnOrders(next.ownOrders)
    updateControlState()
  }

  const makeSnapshotPayload = (account: SelectedAccount, itemCode?: string) => ({
    ...(itemCode ? { itemCode } : {}),
    accountType: account.accountType,
    ...(account.accountType === 'organization' ? { organizationId: account.organizationId } : {})
  })

  const readSnapshot = async (): Promise<void> => {
    const account = currentAccount()
    if (!account) throw new TypeError('A market account is required.')
    if (account.accountType === 'organization' && organizationChoicesUnavailable) {
      throw new TypeError('The selected organization account could not be confirmed.')
    }
    const payload = makeSnapshotPayload(account, selectedItemCode || undefined)
    const command = createMarketCommand(client, 'mmoomm.market.orderbook.snapshot', payload)
    const result = unwrapMarketCommandResult(await client.execute(command), command.operationId)
    if (disposed) return
    if (!result || !isMarketSnapshot(result)) throw new TypeError('Invalid market snapshot response.')
    if (result.account.type !== account.accountType) throw new TypeError('Mismatched market account.')
    if (selectedItemCode && result.itemCode !== selectedItemCode) throw new TypeError('Mismatched market item.')
    renderSnapshot(result)
  }

  const reloadOrganizationChoices = async (): Promise<void> => {
    if (!organizationClient) {
      organizationChoices = []
      organizationChoicesUnavailable = false
      renderAccountOptions('player')
      return
    }
    try {
      organizationChoices = await loadMarketOrganizationChoices(organizationClient, () => organizationClient.createOperationId())
      organizationChoicesUnavailable = false
    } catch {
      organizationChoicesUnavailable = true
    }
    if (disposed) return
    renderAccountOptions(accountSelect.value)
  }

  const refresh = async (): Promise<void> => {
    if (disposed || busy) return
    busy = true
    setStatus('marketLoading')
    updateControlState()
    try {
      if (pendingStorageInvalid) {
        try {
          const pendingMutation = client.loadPendingMutation()
          if (pendingMutation !== null && !isMarketMutationCommand(pendingMutation)) {
            throw new TypeError('Invalid stored market operation.')
          }
          uncertainCommand = pendingMutation
          pendingStorageInvalid = false
        } catch {
          pendingStorageInvalid = true
        }
      }
      await reloadOrganizationChoices()
      await readSnapshot()
      if (disposed) return
      requiresRefresh = false
      if (pendingStorageInvalid) setStatus('marketPendingStorageUnavailable', 'error')
      else if (uncertainCommand) setStatus('marketOperationUnconfirmed')
      else if (organizationChoicesUnavailable) setStatus('marketOrganizationsUnavailable')
      else setStatus('marketReady', 'success')
    } catch {
      if (!disposed) {
        requiresRefresh = true
        setStatus(
          organizationSelectionUnavailable || (organizationChoicesUnavailable && accountSelect.value !== 'player')
            ? organizationSelectionUnavailable
              ? 'marketOrganizationSelectionUnavailable'
              : 'marketOrganizationsUnavailable'
            : 'marketUnavailable',
          'error'
        )
      }
    } finally {
      busy = false
      updateControlState()
    }
  }

  const refreshAfterMutation = async (): Promise<void> => {
    try {
      await readSnapshot()
      requiresRefresh = false
      if (organizationChoicesUnavailable) setStatus('marketOrganizationsUnavailable')
      else setStatus('marketReady', 'success')
    } catch {
      requiresRefresh = true
      setStatus('marketUnavailable', 'error')
    }
  }

  const submitMutation = async (command: MarketMutationCommand, retry = false): Promise<void> => {
    if (
      disposed ||
      busy ||
      pendingStorageInvalid ||
      (!retry && requiresRefresh) ||
      (retry && uncertainCommand !== command) ||
      (!retry && uncertainCommand !== null)
    ) {
      return
    }
    busy = true
    setStatus('marketWorking')
    updateControlState()
    try {
      if (!retry) {
        try {
          client.persistPendingMutation(command)
          uncertainCommand = command
        } catch {
          setStatus('marketPendingStorageUnavailable', 'error')
          return
        }
      }
      let result: Record<string, unknown> | null = null
      let definitiveRefusal = false
      try {
        result = unwrapMarketCommandResult(await client.execute(command), command.operationId)
      } catch (error) {
        definitiveRefusal = isDefinitiveMarketHttpRejection(error)
      }
      if (disposed) return
      if (definitiveRefusal) {
        requiresRefresh = true
        if (retry) {
          setStatus('marketOperationUnconfirmed', 'error')
          return
        }
        try {
          client.clearPendingMutation()
          uncertainCommand = null
          setStatus('marketRequestRejected', 'error')
        } catch {
          setStatus('marketPendingStorageUnavailable', 'error')
        }
        return
      }
      if (!result || !isMarketMutationResult(result, command)) {
        uncertainCommand = command
        setStatus('marketOperationUnconfirmed', 'error')
        return
      }
      try {
        client.clearPendingMutation()
      } catch {
        uncertainCommand = command
        requiresRefresh = true
        setStatus('marketPendingStorageUnavailable', 'error')
        return
      }
      uncertainCommand = null
      requiresRefresh = true
      setStatus(command.commandName === 'mmoomm.market.order.place' ? 'marketOrderPlaced' : 'marketOrderCancelled', 'success')
      await refreshAfterMutation()
    } finally {
      busy = false
      updateControlState()
    }
  }

  async function retryUncertainCommand(): Promise<void> {
    const command = uncertainCommand
    if (!command || disposed || busy) return
    await submitMutation(command, true)
  }

  async function placeOrder(): Promise<void> {
    const account = currentAccount()
    const item = currentCatalogItem()
    const validation = orderValidation()
    const quantity = currentQuantity()
    const limitPriceUnits = currentPriceUnits()
    if (!account || !item || validation || quantity === null || limitPriceUnits === null || busy || requiresRefresh) {
      if (validation) setStatus(validation, 'error')
      updateControlState()
      return
    }
    const command = createMarketCommand(client, 'mmoomm.market.order.place', {
      accountType: account.accountType,
      ...(account.accountType === 'organization' ? { organizationId: account.organizationId } : {}),
      side: sideSelect.value as 'buy' | 'sell',
      itemCode: item.code,
      quantity,
      limitPriceUnits
    })
    await submitMutation(command)
  }

  async function cancelOrder(order: MarketOwnOrder): Promise<void> {
    if (busy || requiresRefresh) return
    await submitMutation(createMarketCommand(client, 'mmoomm.market.order.cancel', { orderId: order.orderId }))
  }

  const clearSnapshot = (): void => {
    snapshot = null
    accountSummary.textContent = ''
    renderDepthTable(bidsContent, [])
    renderDepthTable(asksContent, [])
    renderOwnOrders([])
    updateControlState()
  }
  const onAccountChange = (): void => {
    clearSnapshot()
    if (accountSelect.value === 'player') organizationSelectionUnavailable = false
    void refresh()
  }
  const onItemChange = (): void => {
    selectedItemCode = itemSelect.value
    clearSnapshot()
    void refresh()
  }
  const onInput = (): void => updateControlState()
  accountSelect.addEventListener('change', onAccountChange)
  itemSelect.addEventListener('change', onItemChange)
  sideSelect.addEventListener('change', onInput)
  quantityInput.addEventListener('input', onInput)
  priceInput.addEventListener('input', onInput)
  listeners.push(
    () => accountSelect.removeEventListener('change', onAccountChange),
    () => itemSelect.removeEventListener('change', onItemChange),
    () => sideSelect.removeEventListener('change', onInput),
    () => quantityInput.removeEventListener('input', onInput),
    () => priceInput.removeEventListener('input', onInput)
  )

  renderAccountOptions('player')
  updateControlState()
  void refresh()

  return {
    refresh: () => {
      void refresh()
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      for (const cleanup of listeners.splice(0).reverse()) cleanup()
      clearOwnOrderControls()
      cleanupButtons(staticButtons)
      quantityComponent.destroy()
      priceComponent.destroy()
      snapshot = null
      root.remove()
    }
  }
}
