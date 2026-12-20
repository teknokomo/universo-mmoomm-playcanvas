import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'

export type MmoommLogisticsShipmentStatus = 'reserved' | 'in_transit' | 'delivered' | 'cancelled'

export type MmoommLogisticsCargoChange = Readonly<{
  itemId: string
  unitId: string
  quantity: number
}>

export type MmoommLogisticsChange =
  | Readonly<{
      type: 'reserve'
      destinationLocationId: string
      cargo: readonly MmoommLogisticsCargoChange[]
    }>
  | Readonly<{ type: 'dispatch' | 'deliver' | 'cancel'; shipmentId: string }>

type MmoommLogisticsCommandBase = Readonly<{
  contractVersion: 1
  operationId: string
  scope: 'runtime'
}>

export type MmoommLogisticsCommand =
  | (MmoommLogisticsCommandBase &
      Readonly<{
        commandName: 'mmoomm.logistics.snapshot'
        payload: Readonly<Record<never, never>>
      }>)
  | (MmoommLogisticsCommandBase &
      Readonly<{
        commandName: 'mmoomm.logistics.update'
        payload: Readonly<{
          expectedRevision: number
          change: MmoommLogisticsChange
        }>
      }>)

/** Host-owned authenticated command capability. It exposes no identity or credentials to product UI. */
export interface MmoommLogisticsPanelClient {
  execute(command: MmoommLogisticsCommand): Promise<unknown>
  createOperationId(): string
}

export interface MmoommLogisticsPanelHandle {
  refresh(): void
  dispose(): void
}

type LocalizedName = Readonly<{ en: string; ru: string }>
type LogisticsDestination = Readonly<{ locationId: string; code: string; name: LocalizedName }>
type LogisticsInventoryItem = Readonly<{
  itemId: string
  unitId: string
  name: LocalizedName
  unitName: LocalizedName
  quantity: number
  capacityUnitsPerUnit: number
}>
type LogisticsShipmentCargo = Readonly<{
  itemId: string
  unitId: string
  name: LocalizedName
  unitName: LocalizedName
  quantity: number
}>
type LogisticsShipment = Readonly<{
  shipmentId: string
  status: MmoommLogisticsShipmentStatus
  sourceName: LocalizedName
  destinationName: LocalizedName
  cargo: readonly LogisticsShipmentCargo[]
  capacityUnits: number
}>
export type MmoommLogisticsSnapshot = Readonly<{
  kind: 'snapshot'
  revision: number
  reconnectRequired: boolean
  carrier: Readonly<{ name: LocalizedName; capacityUnits: number }>
  source: Readonly<{ name: LocalizedName }>
  destinations: readonly LogisticsDestination[]
  inventory: readonly LogisticsInventoryItem[]
  shipments: readonly LogisticsShipment[]
}>
type LogisticsSnapshot = MmoommLogisticsSnapshot
type LogisticsCopyKey = Parameters<typeof localizeUiText>[0]
type ShipmentAction = Extract<MmoommLogisticsChange, { type: 'dispatch' | 'deliver' | 'cancel' }>['type']
type ButtonControl = Readonly<{
  component: Button
  element: HTMLButtonElement
  listener: () => void
}>
type CargoControl = Readonly<{
  item: LogisticsInventoryItem
  availableQuantity: number
  checkbox: HTMLInputElement
  quantity: HTMLInputElement
}>
type ReservationValidation =
  | Readonly<{ ok: true; change: Extract<MmoommLogisticsChange, { type: 'reserve' }> }>
  | Readonly<{ ok: false; error: LogisticsCopyKey }>

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const UUID_V7_FRAGMENT = /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/iu
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u
const CONTROL_CHARACTER_PATTERN = {
  test(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index)
      if (code <= 0x1f || code === 0x7f) return true
    }
    return false
  }
} as const
const MAX_QUANTITY = 1_000_000_000
const MAX_DESTINATIONS = 256
const MAX_INVENTORY_ITEMS = 512
const MAX_SHIPMENTS = 512
const MAX_CARGO_LINES = 64
const MAX_TOTAL_CARGO_LINES = 4_096
const MAX_NAME_LENGTH = 120

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isTransitNotCompleteRejection = (value: unknown): boolean =>
  isRecord(value) && value.status === 409 && value.code === 'RUNTIME_LOGISTICS_TRANSIT_NOT_COMPLETE'

const hasExactKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  return actual.length === expected.length && actual.every((key, index) => key === expected[index])
}

const isBoundedText = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength && !CONTROL_CHARACTER_PATTERN.test(value)

const isDisplayName = (value: unknown): value is string => isBoundedText(value, MAX_NAME_LENGTH) && !UUID_V7_FRAGMENT.test(value)

const isLocalizedName = (value: unknown): value is LocalizedName =>
  isRecord(value) && hasExactKeys(value, ['en', 'ru']) && isDisplayName(value.en) && isDisplayName(value.ru)

const isCode = (value: unknown): value is string => typeof value === 'string' && CODE_PATTERN.test(value)

const isQuantity = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= MAX_QUANTITY

const isPositiveQuantity = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0 && (value as number) <= MAX_QUANTITY

const isRevision = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

const isDestination = (value: unknown): value is LogisticsDestination =>
  isRecord(value) &&
  hasExactKeys(value, ['locationId', 'code', 'name']) &&
  typeof value.locationId === 'string' &&
  UUID_V7_PATTERN.test(value.locationId) &&
  isCode(value.code) &&
  isLocalizedName(value.name)

const isInventoryItem = (value: unknown): value is LogisticsInventoryItem =>
  isRecord(value) &&
  hasExactKeys(value, ['itemId', 'unitId', 'name', 'unitName', 'quantity', 'capacityUnitsPerUnit']) &&
  isCode(value.itemId) &&
  isCode(value.unitId) &&
  isLocalizedName(value.name) &&
  isLocalizedName(value.unitName) &&
  isQuantity(value.quantity) &&
  isPositiveQuantity(value.capacityUnitsPerUnit)

const isShipmentCargo = (value: unknown): value is LogisticsShipmentCargo =>
  isRecord(value) &&
  hasExactKeys(value, ['itemId', 'unitId', 'name', 'unitName', 'quantity']) &&
  isCode(value.itemId) &&
  isCode(value.unitId) &&
  isLocalizedName(value.name) &&
  isLocalizedName(value.unitName) &&
  isPositiveQuantity(value.quantity)

const isShipmentStatus = (value: unknown): value is MmoommLogisticsShipmentStatus =>
  value === 'reserved' || value === 'in_transit' || value === 'delivered' || value === 'cancelled'

const isShipment = (value: unknown): value is LogisticsShipment => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['shipmentId', 'status', 'sourceName', 'destinationName', 'cargo', 'capacityUnits']) ||
    typeof value.shipmentId !== 'string' ||
    !UUID_V7_PATTERN.test(value.shipmentId) ||
    !isShipmentStatus(value.status) ||
    !isLocalizedName(value.sourceName) ||
    !isLocalizedName(value.destinationName) ||
    !isPositiveQuantity(value.capacityUnits) ||
    !Array.isArray(value.cargo) ||
    value.cargo.length === 0 ||
    value.cargo.length > MAX_CARGO_LINES ||
    !value.cargo.every(isShipmentCargo)
  ) {
    return false
  }
  return new Set(value.cargo.map((line) => (line as LogisticsShipmentCargo).itemId)).size === value.cargo.length
}

const isLogisticsSnapshot = (value: unknown): value is LogisticsSnapshot => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['kind', 'revision', 'reconnectRequired', 'carrier', 'source', 'destinations', 'inventory', 'shipments']) ||
    value.kind !== 'snapshot' ||
    !isRevision(value.revision) ||
    typeof value.reconnectRequired !== 'boolean' ||
    !isRecord(value.carrier) ||
    !hasExactKeys(value.carrier, ['name', 'capacityUnits']) ||
    !isLocalizedName(value.carrier.name) ||
    !isPositiveQuantity(value.carrier.capacityUnits) ||
    !isRecord(value.source) ||
    !hasExactKeys(value.source, ['name']) ||
    !isLocalizedName(value.source.name) ||
    !Array.isArray(value.destinations) ||
    value.destinations.length > MAX_DESTINATIONS ||
    !value.destinations.every(isDestination) ||
    !Array.isArray(value.inventory) ||
    value.inventory.length > MAX_INVENTORY_ITEMS ||
    !value.inventory.every(isInventoryItem) ||
    !Array.isArray(value.shipments) ||
    value.shipments.length > MAX_SHIPMENTS ||
    !value.shipments.every(isShipment)
  ) {
    return false
  }

  const destinations = value.destinations as LogisticsDestination[]
  const inventory = value.inventory as LogisticsInventoryItem[]
  const shipments = value.shipments as LogisticsShipment[]
  if (new Set(destinations.map((destination) => destination.locationId)).size !== destinations.length) return false
  if (new Set(inventory.map((item) => item.itemId)).size !== inventory.length) return false
  if (new Set(shipments.map((shipment) => shipment.shipmentId)).size !== shipments.length) return false
  if (shipments.reduce((total, shipment) => total + shipment.cargo.length, 0) > MAX_TOTAL_CARGO_LINES) return false
  return true
}

const unwrapCompletedResult = (value: unknown, operationId: string): unknown | null => {
  const envelope = isRecord(value) && hasExactKeys(value, ['response']) ? value.response : value
  if (
    !isRecord(envelope) ||
    !hasExactKeys(envelope, ['contractVersion', 'operationId', 'status', 'result']) ||
    envelope.contractVersion !== 1 ||
    envelope.operationId !== operationId ||
    envelope.status !== 'completed' ||
    !isRecord(envelope.result)
  ) {
    return null
  }
  return envelope.result
}

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const activeShipment = (shipment: LogisticsShipment): boolean => shipment.status === 'reserved' || shipment.status === 'in_transit'

const allowedShipmentActions = (status: MmoommLogisticsShipmentStatus): readonly ShipmentAction[] => {
  if (status === 'reserved') return ['dispatch', 'cancel']
  if (status === 'in_transit') return ['deliver', 'cancel']
  return []
}

export const createMmoommLogisticsPanel = (options: {
  container: HTMLElement
  client: MmoommLogisticsPanelClient
  locale: MmoommBrowserUiLocale
}): MmoommLogisticsPanelHandle => {
  const { container, client, locale } = options
  if (!container?.ownerDocument) throw new TypeError('A logistics panel container is required.')

  const document = container.ownerDocument
  const copy = (key: LogisticsCopyKey): string => localizeUiText(key, locale)
  const root = createElement(document, 'section', 'mmoomm-browser-ui__logistics mmoomm-browser-ui__panel')
  root.dataset.mmoommLogistics = ''
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', copy('logisticsTitle'))

  const header = createElement(document, 'header', 'mmoomm-browser-ui__status-line')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__panel-title')
  title.textContent = copy('logisticsTitle')
  const status = createElement(document, 'p', 'mmoomm-browser-ui__status-message')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const content = createElement(document, 'div', 'mmoomm-browser-ui__logistics-content')
  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__logistics-toolbar')
  header.append(title, toolbar)

  const overview = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const carrierAndSource = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const availableCapacity = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const reconnectNotice = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  reconnectNotice.setAttribute('role', 'status')
  overview.append(carrierAndSource, availableCapacity, reconnectNotice)

  const reservation = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const reservationHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  reservationHeading.textContent = copy('logisticsReserve')
  const destinationLabel = createElement(document, 'label')
  destinationLabel.append(document.createTextNode(copy('logisticsDestination') + ' '))
  const destinationSelect = createElement(document, 'select')
  destinationSelect.setAttribute('aria-label', copy('logisticsDestination'))
  destinationLabel.append(destinationSelect)
  const destinationEmpty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const cargoFieldset = createElement(document, 'fieldset', 'mmoomm-browser-ui__logistics-cargo')
  const cargoLegend = createElement(document, 'legend', 'mmoomm-browser-ui__section-title')
  cargoLegend.textContent = copy('logisticsCargo')
  const cargoList = createElement(document, 'div', 'mmoomm-browser-ui__panels-region')
  cargoFieldset.append(cargoLegend, cargoList)
  const inventoryEmpty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const validationMessage = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  validationMessage.setAttribute('role', 'status')
  validationMessage.setAttribute('aria-live', 'polite')
  reservation.append(reservationHeading, destinationLabel, destinationEmpty, cargoFieldset, inventoryEmpty, validationMessage)

  const history = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const historyHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  historyHeading.textContent = copy('logisticsShipments')
  const shipmentList = createElement(document, 'div', 'mmoomm-browser-ui__logistics-history')
  history.append(historyHeading, shipmentList)

  content.append(overview, reservation, history)
  root.append(header, status, content)
  container.appendChild(root)

  let disposed = false
  let busy = false
  let refreshQueued = false
  let requiresRefresh = false
  let snapshot: LogisticsSnapshot | null = null
  let selectedDestinationId = ''
  let uncertainCommand: Extract<MmoommLogisticsCommand, { commandName: 'mmoomm.logistics.update' }> | null = null
  let cargoControls: CargoControl[] = []
  const staticControls: ButtonControl[] = []
  const shipmentControls: ButtonControl[] = []
  const staticListeners: Array<() => void> = []
  const dynamicListeners: Array<() => void> = []

  const setStatus = (key: LogisticsCopyKey, tone: 'default' | 'error' | 'success' = 'default'): void => {
    if (disposed) return
    status.textContent = copy(key)
    status.dataset.tone = tone
    status.setAttribute('role', tone === 'error' ? 'alert' : 'status')
    status.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite')
  }

  const makeOperationId = (): string => {
    const operationId = client.createOperationId()
    if (!UUID_V7_PATTERN.test(operationId)) throw new TypeError('Invalid logistics operation identifier.')
    return operationId
  }

  const makeSnapshotCommand = (): MmoommLogisticsCommand => ({
    contractVersion: 1,
    operationId: makeOperationId(),
    scope: 'runtime',
    commandName: 'mmoomm.logistics.snapshot',
    payload: {}
  })

  const makeUpdateCommand = (
    change: MmoommLogisticsChange
  ): Extract<MmoommLogisticsCommand, { commandName: 'mmoomm.logistics.update' }> => {
    if (!snapshot) throw new TypeError('A current logistics snapshot is required.')
    return {
      contractVersion: 1,
      operationId: makeOperationId(),
      scope: 'runtime',
      commandName: 'mmoomm.logistics.update',
      payload: { expectedRevision: snapshot.revision, change }
    }
  }

  const destroyButtonControls = (controls: ButtonControl[]): void => {
    for (const control of controls.splice(0).reverse()) {
      control.element.removeEventListener('click', control.listener)
      control.component.destroy()
    }
  }

  const createButton = (
    parent: HTMLElement,
    label: string,
    action: string,
    callback: () => void | Promise<void>,
    controls: ButtonControl[],
    listeners: Array<() => void>
  ): HTMLButtonElement => {
    const component = new Button({ text: label })
    const element = component.dom as HTMLButtonElement
    element.type = 'button'
    element.dataset.logisticsAction = action
    element.setAttribute('aria-label', label)
    const listener = (): void => {
      if (!disposed) void callback()
    }
    element.addEventListener('click', listener)
    controls.push({ component, element, listener })
    listeners.push(() => element.removeEventListener('click', listener))
    parent.appendChild(element)
    return element
  }

  const refreshControl = createButton(toolbar, copy('logisticsRefresh'), 'refresh', () => loadSnapshot(), staticControls, staticListeners)
  const retryControl = createButton(
    toolbar,
    copy('logisticsRetryUpdate'),
    'retry-update',
    () => retryUncertainUpdate(),
    staticControls,
    staticListeners
  )
  retryControl.hidden = true
  const reserveControl = createButton(
    reservation,
    copy('logisticsReserve'),
    'reserve',
    () => reserveSelectedCargo(),
    staticControls,
    staticListeners
  )

  const activeCapacityUsed = (current: LogisticsSnapshot): number =>
    current.shipments.filter(activeShipment).reduce((total, shipment) => total + shipment.capacityUnits, 0)

  const reservedQuantityFor = (current: LogisticsSnapshot, item: LogisticsInventoryItem): number =>
    current.shipments
      .filter(activeShipment)
      .flatMap((shipment) => shipment.cargo)
      .filter((line) => line.itemId === item.itemId && line.unitId === item.unitId)
      .reduce((total, line) => total + line.quantity, 0)

  const validateReservation = (): ReservationValidation => {
    if (!snapshot || !snapshot.destinations.some((destination) => destination.locationId === selectedDestinationId)) {
      return { ok: false, error: 'logisticsChooseDestination' }
    }
    const selectedCargo: MmoommLogisticsCargoChange[] = []
    let selectedCapacity = 0
    for (const control of cargoControls) {
      if (!control.checkbox.checked) continue
      const quantity = Number(control.quantity.value)
      if (!isPositiveQuantity(quantity) || quantity > control.availableQuantity) {
        return { ok: false, error: 'logisticsInvalidQuantity' }
      }
      const lineCapacity = quantity * control.item.capacityUnitsPerUnit
      if (!Number.isSafeInteger(lineCapacity) || lineCapacity > MAX_QUANTITY) {
        return { ok: false, error: 'logisticsInvalidQuantity' }
      }
      selectedCapacity += lineCapacity
      if (!Number.isSafeInteger(selectedCapacity) || selectedCapacity > MAX_QUANTITY) {
        return { ok: false, error: 'logisticsCapacityExceeded' }
      }
      selectedCargo.push({
        itemId: control.item.itemId,
        unitId: control.item.unitId,
        quantity
      })
    }
    if (selectedCargo.length === 0) return { ok: false, error: 'logisticsChooseCargo' }
    if (selectedCargo.length > MAX_CARGO_LINES) return { ok: false, error: 'logisticsTooManyCargoLines' }
    const remainingCapacity = snapshot.carrier.capacityUnits - activeCapacityUsed(snapshot)
    if (selectedCapacity > remainingCapacity) return { ok: false, error: 'logisticsCapacityExceeded' }
    return {
      ok: true,
      change: {
        type: 'reserve',
        destinationLocationId: selectedDestinationId,
        cargo: selectedCargo
      }
    }
  }

  const locked = (): boolean => busy || requiresRefresh || uncertainCommand !== null || Boolean(snapshot?.reconnectRequired)

  const updateControlState = (): void => {
    if (disposed) return
    refreshControl.disabled = busy
    retryControl.hidden = uncertainCommand === null
    retryControl.disabled = busy || uncertainCommand === null
    const current = snapshot
    const mutationLocked = locked()
    destinationSelect.disabled = mutationLocked || !current || current.destinations.length === 0
    for (const control of cargoControls) {
      control.checkbox.disabled = mutationLocked || control.availableQuantity === 0
      control.quantity.disabled = mutationLocked || control.availableQuantity === 0 || !control.checkbox.checked
    }
    reserveControl.disabled = mutationLocked || !validateReservation().ok
    for (const control of shipmentControls) control.element.disabled = mutationLocked
    reconnectNotice.hidden = !current?.reconnectRequired
    content.hidden = current === null
    if (current) {
      const remaining = Math.max(0, current.carrier.capacityUnits - activeCapacityUsed(current))
      availableCapacity.textContent = copy('logisticsCapacity') + ': ' + String(remaining) + ' ' + copy('logisticsCapacityUnits')
    }
    const reservationState = validateReservation()
    validationMessage.textContent = reservationState.ok ? '' : copy(reservationState.error)
  }

  const clearDynamicContent = (): void => {
    for (const cleanup of dynamicListeners.splice(0).reverse()) cleanup()
    destroyButtonControls(shipmentControls)
    cargoControls = []
    cargoList.replaceChildren()
    shipmentList.replaceChildren()
  }

  const renderSnapshot = (next: LogisticsSnapshot): void => {
    if (disposed) return
    const retainedDestination = next.destinations.some((destination) => destination.locationId === selectedDestinationId)
    snapshot = next
    selectedDestinationId = retainedDestination ? selectedDestinationId : ''
    clearDynamicContent()

    const placeholder = createElement(document, 'option')
    placeholder.value = ''
    placeholder.textContent = copy('logisticsChooseDestination')
    destinationSelect.replaceChildren(placeholder)
    for (const destination of next.destinations) {
      const option = createElement(document, 'option')
      option.value = destination.locationId
      option.textContent = destination.name[locale]
      destinationSelect.appendChild(option)
    }
    destinationSelect.value = selectedDestinationId
    destinationEmpty.textContent = next.destinations.length === 0 ? copy('logisticsNoDestinations') : ''

    carrierAndSource.textContent =
      copy('logisticsCarrier') + ': ' + next.carrier.name[locale] + ' · ' + copy('logisticsSource') + ': ' + next.source.name[locale]
    reconnectNotice.textContent = next.reconnectRequired ? copy('logisticsReconnectRequired') : ''
    const remainingCapacity = Math.max(0, next.carrier.capacityUnits - activeCapacityUsed(next))
    availableCapacity.textContent = copy('logisticsCapacity') + ': ' + String(remainingCapacity) + ' ' + copy('logisticsCapacityUnits')

    for (const item of next.inventory) {
      const alreadyReserved = reservedQuantityFor(next, item)
      const availableQuantity = Math.max(0, item.quantity - alreadyReserved)
      const row = createElement(document, 'div', 'mmoomm-browser-ui__logistics-cargo-row')
      const includeLabel = createElement(document, 'label')
      const checkbox = createElement(document, 'input')
      checkbox.type = 'checkbox'
      checkbox.setAttribute('aria-label', copy('logisticsIncludeCargo') + ': ' + item.name[locale])
      const itemName = createElement(document, 'span')
      itemName.textContent = item.name[locale] + ' · ' + item.unitName[locale]
      includeLabel.append(checkbox, itemName)

      const quantityLabel = createElement(document, 'label')
      quantityLabel.append(document.createTextNode(copy('logisticsQuantity') + ' '))
      const quantity = createElement(document, 'input')
      quantity.type = 'number'
      quantity.min = availableQuantity > 0 ? '1' : '0'
      quantity.max = String(availableQuantity)
      quantity.step = '1'
      quantity.value = availableQuantity > 0 ? '1' : '0'
      quantity.setAttribute('aria-label', copy('logisticsQuantity') + ': ' + item.name[locale])
      quantityLabel.append(quantity)
      row.append(includeLabel, quantityLabel)
      cargoList.appendChild(row)

      const onCargoChange = (): void => updateControlState()
      checkbox.addEventListener('change', onCargoChange)
      quantity.addEventListener('input', onCargoChange)
      quantity.addEventListener('change', onCargoChange)
      dynamicListeners.push(
        () => checkbox.removeEventListener('change', onCargoChange),
        () => quantity.removeEventListener('input', onCargoChange),
        () => quantity.removeEventListener('change', onCargoChange)
      )
      cargoControls.push({ item, availableQuantity, checkbox, quantity })
    }
    inventoryEmpty.textContent = next.inventory.length === 0 ? copy('logisticsNoInventory') : ''

    if (next.shipments.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      empty.textContent = copy('logisticsNoShipments')
      shipmentList.appendChild(empty)
    }
    for (const shipment of next.shipments) {
      const card = createElement(document, 'article', 'mmoomm-browser-ui__panel mmoomm-browser-ui__logistics-shipment')
      const route = createElement(document, 'h5', 'mmoomm-browser-ui__section-title')
      route.textContent = shipment.sourceName[locale] + ' → ' + shipment.destinationName[locale]
      const shipmentStatus = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      const statusLabel: Record<MmoommLogisticsShipmentStatus, LogisticsCopyKey> = {
        reserved: 'logisticsStatusReserved',
        in_transit: 'logisticsStatusInTransit',
        delivered: 'logisticsStatusDelivered',
        cancelled: 'logisticsStatusCancelled'
      }
      shipmentStatus.textContent = copy('logisticsStatus') + ': ' + copy(statusLabel[shipment.status])
      const cargoSummary = createElement(document, 'ul', 'mmoomm-browser-ui__logistics-shipment-cargo')
      for (const line of shipment.cargo) {
        const item = createElement(document, 'li')
        item.textContent = line.name[locale] + ' · ' + String(line.quantity) + ' ' + line.unitName[locale]
        cargoSummary.appendChild(item)
      }
      const capacitySummary = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      capacitySummary.textContent =
        copy('logisticsShipmentCapacity') + ': ' + String(shipment.capacityUnits) + ' ' + copy('logisticsCapacityUnits')
      const actions = createElement(document, 'div', 'mmoomm-browser-ui__logistics-shipment-actions')
      card.append(route, shipmentStatus, cargoSummary, capacitySummary, actions)
      shipmentList.appendChild(card)

      for (const action of allowedShipmentActions(shipment.status)) {
        const actionKey: Record<ShipmentAction, LogisticsCopyKey> = {
          dispatch: 'logisticsDispatch',
          deliver: 'logisticsDeliver',
          cancel: 'logisticsCancel'
        }
        createButton(
          actions,
          copy(actionKey[action]),
          action,
          () => updateShipment(shipment.shipmentId, action),
          shipmentControls,
          dynamicListeners
        )
      }
    }
    updateControlState()
  }

  const performSnapshotRequest = async (): Promise<LogisticsSnapshot> => {
    const command = makeSnapshotCommand()
    const result = unwrapCompletedResult(await client.execute(command), command.operationId)
    if (!isLogisticsSnapshot(result)) throw new TypeError('Invalid logistics snapshot response.')
    return result
  }

  async function loadSnapshot(): Promise<void> {
    if (disposed) return
    if (busy) {
      refreshQueued = true
      return
    }
    busy = true
    setStatus('logisticsLoading')
    updateControlState()
    try {
      const next = await performSnapshotRequest()
      if (disposed) return
      renderSnapshot(next)
      requiresRefresh = false
      setStatus(
        uncertainCommand ? 'logisticsOperationUnconfirmed' : next.reconnectRequired ? 'logisticsReconnectRequired' : 'logisticsReady',
        uncertainCommand || next.reconnectRequired ? 'default' : 'success'
      )
    } catch {
      if (!disposed) {
        requiresRefresh = true
        setStatus('logisticsUnavailable', 'error')
      }
    } finally {
      busy = false
      updateControlState()
      flushQueuedRefresh()
    }
  }

  const flushQueuedRefresh = (): void => {
    if (disposed || busy || !refreshQueued) return
    refreshQueued = false
    queueMicrotask(() => {
      if (!disposed) void loadSnapshot()
    })
  }

  async function submitUpdate(
    command: Extract<MmoommLogisticsCommand, { commandName: 'mmoomm.logistics.update' }>,
    retry = false
  ): Promise<void> {
    if (
      disposed ||
      busy ||
      (!retry && requiresRefresh) ||
      (uncertainCommand !== null && (!retry || uncertainCommand !== command)) ||
      (!retry && snapshot?.reconnectRequired)
    ) {
      return
    }
    busy = true
    setStatus('logisticsWorking')
    updateControlState()
    try {
      let acknowledged = false
      let transitNotComplete = false
      try {
        const response = await client.execute(command)
        acknowledged = unwrapCompletedResult(response, command.operationId) !== null
      } catch (error) {
        acknowledged = false
        transitNotComplete = isTransitNotCompleteRejection(error)
      }
      if (disposed) return
      if (!acknowledged) {
        if (transitNotComplete) {
          uncertainCommand = null
          requiresRefresh = true
          setStatus('logisticsTransitNotComplete', 'error')
          return
        }
        uncertainCommand = command
        setStatus('logisticsOperationUnconfirmed', 'error')
        return
      }

      uncertainCommand = null
      requiresRefresh = true
      setStatus('logisticsLoading')
      try {
        const next = await performSnapshotRequest()
        if (disposed) return
        renderSnapshot(next)
        requiresRefresh = false
        setStatus(next.reconnectRequired ? 'logisticsReconnectRequired' : 'logisticsReady', next.reconnectRequired ? 'default' : 'success')
      } catch {
        if (!disposed) setStatus('logisticsUnavailable', 'error')
      }
    } catch {
      if (!disposed) {
        uncertainCommand = command
        setStatus('logisticsOperationUnconfirmed', 'error')
      }
    } finally {
      busy = false
      updateControlState()
      flushQueuedRefresh()
    }
  }

  async function retryUncertainUpdate(): Promise<void> {
    const command = uncertainCommand
    if (!command || disposed || busy) return
    await submitUpdate(command, true)
  }

  const reserveSelectedCargo = (): void => {
    if (disposed || busy || requiresRefresh || uncertainCommand || snapshot?.reconnectRequired) return
    const validation = validateReservation()
    if (!validation.ok) {
      setStatus(validation.error, 'error')
      updateControlState()
      return
    }
    try {
      void submitUpdate(makeUpdateCommand(validation.change))
    } catch {
      setStatus('logisticsUnavailable', 'error')
    }
  }

  const updateShipment = (shipmentId: string, action: ShipmentAction): void => {
    if (disposed || busy || requiresRefresh || uncertainCommand || !snapshot || snapshot.reconnectRequired) return
    const shipment = snapshot.shipments.find((item) => item.shipmentId === shipmentId)
    if (!shipment || !allowedShipmentActions(shipment.status).includes(action)) return
    try {
      void submitUpdate(makeUpdateCommand({ type: action, shipmentId }))
    } catch {
      setStatus('logisticsUnavailable', 'error')
    }
  }

  const onDestinationChange = (): void => {
    selectedDestinationId = destinationSelect.value
    updateControlState()
  }
  destinationSelect.addEventListener('change', onDestinationChange)
  staticListeners.push(() => destinationSelect.removeEventListener('change', onDestinationChange))

  updateControlState()
  void loadSnapshot()

  return {
    refresh(): void {
      void loadSnapshot()
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      refreshQueued = false
      for (const cleanup of dynamicListeners.splice(0).reverse()) cleanup()
      for (const cleanup of staticListeners.splice(0).reverse()) cleanup()
      destroyButtonControls(shipmentControls)
      destroyButtonControls(staticControls)
      cargoControls = []
      root.remove()
      snapshot = null
      uncertainCommand = null
    }
  }
}
