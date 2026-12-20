import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { shipOperationsText, type ShipOperationsCopyKey } from './shipOperationsCopy.js'

type LocalizedName = Readonly<{ en: string; ru: string }>
type ItemDefinition = Readonly<{
  itemCode: string
  name: LocalizedName
  category: 'ore' | 'component' | 'fuel' | 'goods' | 'equipment'
  unitCode: string
  massGrams: number
  volumeMilliliters: number
  isStackable: boolean
  compatibleSlotKinds: readonly string[]
  allowedShipModelCodes: readonly string[]
  powerDraw: number
  cargoMassBonusGrams: number
  cargoVolumeBonusMilliliters: number
}>
type ShipModel = Readonly<{
  modelCode: string
  name: LocalizedName
  cargoMassCapacityGrams: number
  cargoVolumeCapacityMilliliters: number
  powerCapacity: number
  slots: readonly Readonly<{ code: string; kind: string; name: LocalizedName; maxPowerDraw: number }>[]
}>
type CargoEntry = Readonly<{ itemCode: string; quantity: number }>
type FittingEntry = Readonly<{ slotCode: string; slotName: LocalizedName; itemCode: string | null; itemName: LocalizedName | null }>
type ShipSnapshot = Readonly<{
  shipId: string
  shipName: LocalizedName
  model: ShipModel
  items: readonly ItemDefinition[]
  cargo: readonly CargoEntry[]
  fitting: readonly FittingEntry[]
  presets: readonly Readonly<{ presetId: string; name: string }>[]
  capacity: Readonly<{ massGrams: number; massCapacityGrams: number; volumeMilliliters: number; volumeCapacityMilliliters: number }>
  power: Readonly<{ used: number; capacity: number }>
  nearbyStations: readonly Readonly<{ stationId: string; name: LocalizedName; inventory: readonly CargoEntry[] }>[]
}>
type FitCalculation = Readonly<{
  massGrams: number
  massCapacityGrams: number
  volumeMilliliters: number
  volumeCapacityMilliliters: number
  powerUsed: number
  powerCapacity: number
}>
type ShipOperationsResult =
  | Readonly<{ kind: 'snapshot' | 'transfer' | 'fit-applied' | 'preset-saved' | 'preset-applied'; snapshot: ShipSnapshot }>
  | Readonly<{ kind: 'fit-preview'; valid: boolean; code?: string; calculation: FitCalculation }>
type ShipOperationsCommandName =
  | 'mmoomm.ship.operations.snapshot'
  | 'mmoomm.ship.inventory.transfer'
  | 'mmoomm.ship.fitting.preview'
  | 'mmoomm.ship.fitting.apply'
  | 'mmoomm.ship.fitting.preset.save'
  | 'mmoomm.ship.fitting.preset.apply'
type ShipOperationsCommand = Readonly<{
  contractVersion: 1
  operationId: string
  scope: 'runtime'
  commandName: ShipOperationsCommandName
  payload: Record<string, unknown>
}>

export interface MmoommShipOperationsPanelClient {
  execute(command: ShipOperationsCommand): Promise<unknown>
  createOperationId(): string
}

export interface MmoommShipOperationsPanelHandle {
  dispose(): void
}

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isLocalizedName = (value: unknown): value is LocalizedName =>
  isRecord(value) && typeof value.en === 'string' && value.en.length > 0 && typeof value.ru === 'string' && value.ru.length > 0

const isNonNegativeInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isPositiveInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0
const isCargoEntry = (value: unknown): value is CargoEntry =>
  isRecord(value) && typeof value.itemCode === 'string' && value.itemCode.length > 0 && isPositiveInteger(value.quantity)
const isSnapshotKind = (value: unknown): value is Extract<ShipOperationsResult, { snapshot: ShipSnapshot }>['kind'] =>
  value === 'snapshot' || value === 'transfer' || value === 'fit-applied' || value === 'preset-saved' || value === 'preset-applied'

const isShipSnapshot = (value: unknown): value is ShipSnapshot => {
  if (!isRecord(value) || typeof value.shipId !== 'string' || !UUID_V7_PATTERN.test(value.shipId) || !isLocalizedName(value.shipName))
    return false
  if (
    !isRecord(value.model) ||
    typeof value.model.modelCode !== 'string' ||
    !isLocalizedName(value.model.name) ||
    !isPositiveInteger(value.model.cargoMassCapacityGrams) ||
    !isPositiveInteger(value.model.cargoVolumeCapacityMilliliters) ||
    !isNonNegativeInteger(value.model.powerCapacity) ||
    !Array.isArray(value.model.slots) ||
    !value.model.slots.every((slot) => isRecord(slot) && typeof slot.code === 'string' && isLocalizedName(slot.name))
  )
    return false
  if (
    !Array.isArray(value.items) ||
    value.items.length > 500 ||
    !value.items.every(
      (item) => isRecord(item) && typeof item.itemCode === 'string' && isLocalizedName(item.name) && typeof item.unitCode === 'string'
    ) ||
    !Array.isArray(value.cargo) ||
    !value.cargo.every(isCargoEntry) ||
    !Array.isArray(value.fitting) ||
    !value.fitting.every((entry) => isRecord(entry) && typeof entry.slotCode === 'string' && isLocalizedName(entry.slotName)) ||
    !Array.isArray(value.presets) ||
    !value.presets.every(
      (preset) =>
        isRecord(preset) && typeof preset.presetId === 'string' && UUID_V7_PATTERN.test(preset.presetId) && typeof preset.name === 'string'
    ) ||
    !Array.isArray(value.nearbyStations) ||
    !value.nearbyStations.every(
      (station) =>
        isRecord(station) &&
        typeof station.stationId === 'string' &&
        UUID_V7_PATTERN.test(station.stationId) &&
        isLocalizedName(station.name) &&
        Array.isArray(station.inventory) &&
        station.inventory.every(isCargoEntry)
    )
  )
    return false
  if (!isRecord(value.capacity) || !isRecord(value.power)) return false
  return (
    isNonNegativeInteger(value.capacity.massGrams) &&
    isNonNegativeInteger(value.capacity.massCapacityGrams) &&
    isNonNegativeInteger(value.capacity.volumeMilliliters) &&
    isNonNegativeInteger(value.capacity.volumeCapacityMilliliters) &&
    isNonNegativeInteger(value.power.used) &&
    isNonNegativeInteger(value.power.capacity)
  )
}

const isFitCalculation = (value: unknown): value is FitCalculation =>
  isRecord(value) &&
  isNonNegativeInteger(value.massGrams) &&
  isNonNegativeInteger(value.massCapacityGrams) &&
  isNonNegativeInteger(value.volumeMilliliters) &&
  isNonNegativeInteger(value.volumeCapacityMilliliters) &&
  isNonNegativeInteger(value.powerUsed) &&
  isNonNegativeInteger(value.powerCapacity)

const readErrorCode = (error: unknown): string | null => {
  if (!isRecord(error)) return null
  if (typeof error.code === 'string') return error.code.replace(/^RUNTIME_SHIP_OPERATIONS_/u, '')
  if (isRecord(error.error) && typeof error.error.code === 'string') return error.error.code.replace(/^RUNTIME_SHIP_OPERATIONS_/u, '')
  return null
}

const errorCopyKey = (code: string | null): ShipOperationsCopyKey => {
  switch (code) {
    case 'INVALID_COMMAND':
      return 'invalidCommand'
    case 'SHIP_NOT_FOUND':
      return 'shipUnavailable'
    case 'SHIP_NOT_OWNED':
      return 'shipAccessDenied'
    case 'CATALOG_UNAVAILABLE':
      return 'catalogUnavailable'
    case 'SHIP_STATE_CONFLICT':
      return 'stateConflict'
    case 'ITEM_UNAVAILABLE':
      return 'itemUnavailable'
    case 'INSUFFICIENT_STOCK':
      return 'insufficientStock'
    case 'CARGO_MASS_LIMIT':
      return 'massLimit'
    case 'CARGO_VOLUME_LIMIT':
      return 'volumeLimit'
    case 'INVALID_SLOT':
      return 'invalidSlot'
    case 'INCOMPATIBLE_ITEM':
      return 'incompatibleItem'
    case 'INSUFFICIENT_POWER':
      return 'insufficientPower'
    case 'INSUFFICIENT_SLOT_POWER':
      return 'insufficientSlotPower'
    case 'PRESET_NOT_FOUND':
      return 'presetNotFound'
    case 'PRESET_NAME_TAKEN':
      return 'presetNameTaken'
    case 'INVALID_PRESET_NAME':
      return 'invalidPresetName'
    case 'INVALID_QUANTITY':
      return 'invalidQuantity'
    case 'STATION_UNAVAILABLE':
      return 'stationUnavailable'
    case 'STATION_OUT_OF_RANGE':
      return 'stationOutOfRange'
    case 'STATION_ACCESS_DENIED':
      return 'stationRequired'
    case 'STORAGE_UNAVAILABLE':
      return 'storageUnavailable'
    default:
      return 'genericError'
  }
}

const localizedName = (name: LocalizedName, locale: MmoommBrowserUiLocale): string => (locale === 'ru' ? name.ru : name.en).trim()

const formatNumber = (value: number, locale: MmoommBrowserUiLocale, maximumFractionDigits = 0): string =>
  new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits }).format(value)

const formatMass = (grams: number, locale: MmoommBrowserUiLocale): string =>
  `${formatNumber(grams / 1000, locale, 3)} ${shipOperationsText('unitKg', locale)}`

const formatVolume = (milliliters: number, locale: MmoommBrowserUiLocale): string =>
  `${formatNumber(milliliters / 1000, locale, 3)} ${shipOperationsText('unitLiter', locale)}`

const unitLabel = (unitCode: string, locale: MmoommBrowserUiLocale): string => {
  if (unitCode === 'Kg') return shipOperationsText('unitKg', locale)
  if (unitCode === 'Liter') return shipOperationsText('unitLiter', locale)
  return shipOperationsText('unitUnit', locale)
}

const makeCommand = (
  commandName: ShipOperationsCommandName,
  payload: Record<string, unknown>,
  operationId: string
): ShipOperationsCommand => ({ contractVersion: 1, operationId, scope: 'runtime', commandName, payload })

export const createMmoommShipOperationsPanel = (options: {
  container: HTMLElement
  client: MmoommShipOperationsPanelClient
  shipId?: string
  locale: MmoommBrowserUiLocale
}): MmoommShipOperationsPanelHandle => {
  const { container, client, shipId, locale } = options
  if (shipId !== undefined && !UUID_V7_PATTERN.test(shipId)) throw new TypeError('Invalid ship identifier')
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__ship-operations')
  root.setAttribute('aria-label', shipOperationsText('title', locale))
  root.dataset.mmoommShipOperations = ''

  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__ship-operations-toolbar')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__ship-operations-title')
  title.textContent = shipOperationsText('title', locale)
  const refresh = new Button({ text: shipOperationsText('refresh', locale) })
  const refreshElement = refresh.dom as HTMLButtonElement
  refreshElement.type = 'button'
  toolbar.append(title, refreshElement)

  const status = createElement(document, 'p', 'mmoomm-browser-ui__ship-operations-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const shipSummary = createElement(document, 'p', 'mmoomm-browser-ui__ship-operations-summary')
  const capacity = createElement(document, 'p', 'mmoomm-browser-ui__ship-operations-capacity')

  const cargoSection = createElement(document, 'section', 'mmoomm-browser-ui__ship-operations-section')
  const cargoHeading = createElement(document, 'h4')
  cargoHeading.textContent = shipOperationsText('inventory', locale)
  const cargoList = createElement(document, 'ul')
  cargoSection.append(cargoHeading, cargoList)

  const stationSection = createElement(document, 'section', 'mmoomm-browser-ui__ship-operations-section')
  const stationHeading = createElement(document, 'h4')
  stationHeading.textContent = shipOperationsText('stationInventory', locale)
  const stationLabel = createElement(document, 'label')
  stationLabel.append(document.createTextNode(`${shipOperationsText('station', locale)} `))
  const stationSelect = createElement(document, 'select')
  stationLabel.append(stationSelect)
  const stationList = createElement(document, 'ul')
  stationSection.append(stationLabel, stationHeading, stationList)

  const transferForm = createElement(document, 'form', 'mmoomm-browser-ui__ship-operations-form')
  const transferHeading = createElement(document, 'h4')
  transferHeading.textContent = shipOperationsText('transfer', locale)
  const directionLabel = createElement(document, 'label')
  directionLabel.append(document.createTextNode(`${shipOperationsText('direction', locale)} `))
  const directionSelect = createElement(document, 'select')
  for (const [value, textKey] of [
    ['to_ship', 'toShip'],
    ['to_station', 'toStation']
  ] as const) {
    const option = createElement(document, 'option')
    option.value = value
    option.textContent = shipOperationsText(textKey, locale)
    directionSelect.append(option)
  }
  directionLabel.append(directionSelect)
  const itemLabel = createElement(document, 'label')
  itemLabel.append(document.createTextNode(`${shipOperationsText('item', locale)} `))
  const itemSelect = createElement(document, 'select')
  itemLabel.append(itemSelect)
  const quantityLabel = createElement(document, 'label')
  quantityLabel.append(document.createTextNode(`${shipOperationsText('quantity', locale)} `))
  const quantityInput = createElement(document, 'input')
  quantityInput.type = 'number'
  quantityInput.min = '1'
  quantityInput.max = '1000000'
  quantityInput.step = '1'
  quantityInput.required = true
  quantityInput.value = '1'
  quantityLabel.append(quantityInput)
  const transferButton = new Button({ text: shipOperationsText('transferSubmit', locale) })
  const transferButtonElement = transferButton.dom as HTMLButtonElement
  transferButtonElement.type = 'submit'
  transferForm.append(transferHeading, directionLabel, itemLabel, quantityLabel, transferButtonElement)

  const fittingForm = createElement(document, 'form', 'mmoomm-browser-ui__ship-operations-form')
  const fittingHeading = createElement(document, 'h4')
  fittingHeading.textContent = shipOperationsText('fitting', locale)
  const fittingSlots = createElement(document, 'div')
  const previewButton = new Button({ text: shipOperationsText('previewFit', locale) })
  const previewButtonElement = previewButton.dom as HTMLButtonElement
  previewButtonElement.type = 'button'
  const applyFitButton = new Button({ text: shipOperationsText('applyFit', locale) })
  const applyFitButtonElement = applyFitButton.dom as HTMLButtonElement
  applyFitButtonElement.type = 'submit'
  fittingForm.append(fittingHeading, fittingSlots, previewButtonElement, applyFitButtonElement)

  const presetForm = createElement(document, 'form', 'mmoomm-browser-ui__ship-operations-form')
  const presetsHeading = createElement(document, 'h4')
  presetsHeading.textContent = shipOperationsText('presets', locale)
  const presetNameLabel = createElement(document, 'label')
  presetNameLabel.append(document.createTextNode(`${shipOperationsText('presetName', locale)} `))
  const presetNameInput = createElement(document, 'input')
  presetNameInput.type = 'text'
  presetNameInput.maxLength = 80
  presetNameInput.required = true
  presetNameLabel.append(presetNameInput)
  const savePresetButton = new Button({ text: shipOperationsText('savePreset', locale) })
  const savePresetButtonElement = savePresetButton.dom as HTMLButtonElement
  savePresetButtonElement.type = 'submit'
  const presetSelectLabel = createElement(document, 'label')
  presetSelectLabel.append(document.createTextNode(`${shipOperationsText('presets', locale)} `))
  const presetSelect = createElement(document, 'select')
  presetSelectLabel.append(presetSelect)
  const applyPresetButton = new Button({ text: shipOperationsText('applyPreset', locale) })
  const applyPresetButtonElement = applyPresetButton.dom as HTMLButtonElement
  applyPresetButtonElement.type = 'button'
  presetForm.append(presetsHeading, presetNameLabel, savePresetButtonElement, presetSelectLabel, applyPresetButtonElement)

  root.append(toolbar, status, shipSummary, capacity, cargoSection, stationSection, transferForm, fittingForm, presetForm)
  container.appendChild(root)

  const buttons = [refresh, transferButton, previewButton, applyFitButton, savePresetButton, applyPresetButton]
  for (const button of buttons) (button.dom as HTMLButtonElement).disabled = true
  refreshElement.disabled = false
  const slotSelects = new Map<string, HTMLSelectElement>()
  const editedSlotCodes = new Set<string>()
  let snapshot: ShipSnapshot | null = null
  let activeShipId = shipId ?? null
  let busy = false
  let disposed = false
  let uncertainCommand: ShipOperationsCommand | null = null

  const setStatus = (message: string, tone: 'default' | 'error' | 'success' = 'default'): void => {
    status.textContent = message
    status.dataset.tone = tone
  }

  const nextOperationId = (): string => {
    const operationId = client.createOperationId()
    if (!UUID_V7_PATTERN.test(operationId)) throw new TypeError('Invalid operation identifier')
    return operationId
  }

  const withShipId = (payload: Record<string, unknown> = {}): Record<string, unknown> =>
    activeShipId ? { shipId: activeShipId, ...payload } : payload

  const extractResult = (value: unknown, operationId: string): ShipOperationsResult => {
    const envelope = isRecord(value) && isRecord(value.response) ? value.response : value
    if (
      !isRecord(envelope) ||
      envelope.contractVersion !== 1 ||
      envelope.operationId !== operationId ||
      envelope.status !== 'completed' ||
      !isRecord(envelope.result)
    ) {
      throw new TypeError('Invalid ship operation response')
    }
    const result = envelope.result
    if (isSnapshotKind(result.kind) && isShipSnapshot(result.snapshot)) {
      return { kind: result.kind, snapshot: result.snapshot }
    }
    if (result.kind === 'fit-preview' && typeof result.valid === 'boolean' && isFitCalculation(result.calculation)) {
      return {
        kind: 'fit-preview',
        valid: result.valid,
        ...(typeof result.code === 'string' ? { code: result.code } : {}),
        calculation: result.calculation
      }
    }
    throw new TypeError('Invalid ship operation result')
  }

  const execute = async (commandName: ShipOperationsCommandName, payload: Record<string, unknown>): Promise<ShipOperationsResult> => {
    const pending = uncertainCommand
    const canRefreshAroundUncertainCommand = commandName === 'mmoomm.ship.operations.snapshot'
    const command = pending && !canRefreshAroundUncertainCommand ? pending : makeCommand(commandName, payload, nextOperationId())
    if (
      pending &&
      !canRefreshAroundUncertainCommand &&
      (command.commandName !== commandName || JSON.stringify(command.payload) !== JSON.stringify(payload))
    ) {
      throw new Error('operation result unknown')
    }
    try {
      const result = extractResult(await client.execute(command), command.operationId)
      if (canRefreshAroundUncertainCommand || command === uncertainCommand) uncertainCommand = null
      return result
    } catch (error) {
      if (readErrorCode(error)) {
        if (!canRefreshAroundUncertainCommand) uncertainCommand = null
      } else if (!canRefreshAroundUncertainCommand) {
        uncertainCommand = command
      }
      throw error
    }
  }

  const findItem = (itemCode: string): ItemDefinition | undefined => snapshot?.items.find((item) => item.itemCode === itemCode)

  const fillItemSelect = (): void => {
    const current = itemSelect.value
    itemSelect.replaceChildren()
    const selectedStation = snapshot?.nearbyStations.find((station) => station.stationId === stationSelect.value)
    const available = directionSelect.value === 'to_ship' ? selectedStation?.inventory ?? [] : snapshot?.cargo ?? []
    for (const entry of available) {
      const item = findItem(entry.itemCode)
      if (!item) continue
      const option = createElement(document, 'option')
      option.value = item.itemCode
      option.textContent = `${localizedName(item.name, locale)} · ${formatNumber(entry.quantity, locale)} ${unitLabel(
        item.unitCode,
        locale
      )}`
      itemSelect.append(option)
    }
    if ([...itemSelect.options].some((option) => option.value === current)) itemSelect.value = current
  }

  const renderStationInventory = (): void => {
    stationList.replaceChildren()
    const activeStation = snapshot?.nearbyStations.find((station) => station.stationId === stationSelect.value)
    if (activeStation) {
      for (const entry of activeStation.inventory) {
        const item = findItem(entry.itemCode)
        if (!item) continue
        const line = createElement(document, 'li')
        line.textContent = `${localizedName(item.name, locale)} · ${formatNumber(entry.quantity, locale)} ${unitLabel(
          item.unitCode,
          locale
        )}`
        stationList.append(line)
      }
    }
    if (!activeStation || activeStation.inventory.length === 0) {
      const empty = createElement(document, 'li')
      empty.textContent = activeStation
        ? shipOperationsText('stationInventoryEmpty', locale)
        : shipOperationsText('stationUnavailable', locale)
      stationList.append(empty)
    }
    fillItemSelect()
    transferButtonElement.disabled = busy || !activeStation || itemSelect.options.length === 0
  }

  const currentAssignments = (): Array<{ slotCode: string; itemCode: string | null }> =>
    [...slotSelects.entries()].map(([slotCode, select]) => ({ slotCode, itemCode: select.value || null }))

  const render = (): void => {
    if (disposed || !snapshot) return
    shipSummary.textContent = `${shipOperationsText('ship', locale)}: ${localizedName(snapshot.shipName, locale)} · ${shipOperationsText(
      'model',
      locale
    )}: ${localizedName(snapshot.model.name, locale)}`
    capacity.textContent =
      `${shipOperationsText('mass', locale)}: ${formatMass(snapshot.capacity.massGrams, locale)} / ${formatMass(
        snapshot.capacity.massCapacityGrams,
        locale
      )} · ` +
      `${shipOperationsText('volume', locale)}: ${formatVolume(snapshot.capacity.volumeMilliliters, locale)} / ${formatVolume(
        snapshot.capacity.volumeCapacityMilliliters,
        locale
      )} · ` +
      `${shipOperationsText('power', locale)}: ${formatNumber(snapshot.power.used, locale)} / ${formatNumber(
        snapshot.power.capacity,
        locale
      )}`

    cargoList.replaceChildren()
    for (const entry of snapshot.cargo) {
      const item = findItem(entry.itemCode)
      if (!item) continue
      const line = createElement(document, 'li')
      line.textContent = `${localizedName(item.name, locale)} · ${formatNumber(entry.quantity, locale)} ${unitLabel(item.unitCode, locale)}`
      cargoList.append(line)
    }
    if (snapshot.cargo.length === 0) {
      const empty = createElement(document, 'li')
      empty.textContent = shipOperationsText('inventoryEmpty', locale)
      cargoList.append(empty)
    }

    const previousStationId = stationSelect.value
    stationSelect.replaceChildren()
    for (const station of snapshot.nearbyStations) {
      const option = createElement(document, 'option')
      option.value = station.stationId
      option.textContent = localizedName(station.name, locale)
      stationSelect.append(option)
    }
    if ([...stationSelect.options].some((option) => option.value === previousStationId)) stationSelect.value = previousStationId
    stationSelect.disabled = snapshot.nearbyStations.length === 0
    renderStationInventory()
    const activeStation = snapshot.nearbyStations.find((station) => station.stationId === stationSelect.value)

    const previousAssignments = new Map(currentAssignments().map((entry) => [entry.slotCode, entry.itemCode]))
    fittingSlots.replaceChildren()
    slotSelects.clear()
    for (const slot of snapshot.model.slots) {
      const label = createElement(document, 'label', 'mmoomm-browser-ui__ship-operations-slot')
      label.append(document.createTextNode(`${localizedName(slot.name, locale)} `))
      const select = createElement(document, 'select')
      select.setAttribute('aria-label', `${shipOperationsText('slot', locale)}: ${localizedName(slot.name, locale)}`)
      const empty = createElement(document, 'option')
      empty.value = ''
      empty.textContent = shipOperationsText('emptySlot', locale)
      select.append(empty)
      for (const item of snapshot.items.filter((candidate) => candidate.category === 'equipment')) {
        const option = createElement(document, 'option')
        option.value = item.itemCode
        option.textContent = localizedName(item.name, locale)
        select.append(option)
      }
      const fittingEntry = snapshot.fitting.find((entry) => entry.slotCode === slot.code)
      const selectedItemCode = editedSlotCodes.has(slot.code) ? previousAssignments.get(slot.code) ?? null : fittingEntry?.itemCode ?? null
      select.value = selectedItemCode ?? ''
      select.disabled = busy
      select.addEventListener('change', () => editedSlotCodes.add(slot.code))
      slotSelects.set(slot.code, select)
      label.append(select)
      fittingSlots.append(label)
    }
    presetSelect.replaceChildren()
    const placeholder = createElement(document, 'option')
    placeholder.value = ''
    placeholder.textContent = shipOperationsText('choosePreset', locale)
    presetSelect.append(placeholder)
    for (const preset of snapshot.presets) {
      const option = createElement(document, 'option')
      option.value = preset.presetId
      option.textContent = preset.name
      presetSelect.append(option)
    }
    presetSelect.disabled = busy || snapshot.presets.length === 0
    for (const button of buttons) (button.dom as HTMLButtonElement).disabled = busy
    refreshElement.disabled = busy
    transferButtonElement.disabled = busy || !activeStation || itemSelect.options.length === 0
    previewButtonElement.disabled = busy
    applyFitButtonElement.disabled = busy || !activeStation
    savePresetButtonElement.disabled = busy
    applyPresetButtonElement.disabled = busy || !activeStation || !snapshot.presets.length
  }

  const loadSnapshot = async (): Promise<void> => {
    if (disposed || busy) return
    busy = true
    setStatus(shipOperationsText('loading', locale))
    try {
      const result = await execute('mmoomm.ship.operations.snapshot', withShipId())
      if (result.kind !== 'snapshot') throw new TypeError('Unexpected ship snapshot result')
      if (activeShipId !== null && activeShipId !== result.snapshot.shipId) editedSlotCodes.clear()
      snapshot = result.snapshot
      activeShipId = result.snapshot.shipId
      uncertainCommand = null
      setStatus(shipOperationsText('ready', locale), 'success')
      render()
    } catch (error) {
      setStatus(shipOperationsText(readErrorCode(error) ? errorCopyKey(readErrorCode(error)) : 'loadFailed', locale), 'error')
    } finally {
      busy = false
      refreshElement.disabled = false
      render()
    }
  }

  const runMutation = async (
    commandName: ShipOperationsCommandName,
    payload: Record<string, unknown>,
    successKey: ShipOperationsCopyKey
  ): Promise<ShipOperationsResult | null> => {
    if (busy || !snapshot) return null
    busy = true
    setStatus(shipOperationsText('loading', locale))
    render()
    try {
      const result = await execute(commandName, payload)
      if ('snapshot' in result) {
        snapshot = result.snapshot
        activeShipId = result.snapshot.shipId
        if (result.kind === 'fit-applied' || result.kind === 'preset-applied') {
          slotSelects.clear()
          editedSlotCodes.clear()
        }
      }
      setStatus(shipOperationsText(successKey, locale), 'success')
      render()
      return result
    } catch (error) {
      const code = readErrorCode(error)
      if (!code && uncertainCommand) setStatus(shipOperationsText('operationUnknown', locale), 'error')
      else setStatus(shipOperationsText(errorCopyKey(code), locale), 'error')
      return null
    } finally {
      busy = false
      render()
    }
  }

  const handleRefresh = (): void => {
    void loadSnapshot()
  }
  const handleDirectionChange = (): void => {
    fillItemSelect()
  }
  const handleStationChange = (): void => {
    renderStationInventory()
  }
  const handleTransfer = (event: SubmitEvent): void => {
    event.preventDefault()
    const quantity = Number(quantityInput.value)
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
      setStatus(shipOperationsText('invalidQuantity', locale), 'error')
      return
    }
    const station = snapshot?.nearbyStations.find((entry) => entry.stationId === stationSelect.value)
    const itemCode = itemSelect.value
    if (!station || !itemCode) return
    const direction = directionSelect.value === 'to_station' ? 'to_station' : 'to_ship'
    void runMutation(
      'mmoomm.ship.inventory.transfer',
      withShipId({ stationId: station.stationId, direction, itemCode, quantity }),
      'transferComplete'
    )
  }
  const handlePreview = (): void => {
    const assignments = currentAssignments()
    void runMutation('mmoomm.ship.fitting.preview', withShipId({ assignments }), 'previewValid').then((result) => {
      if (result?.kind === 'fit-preview') {
        const message = result.valid
          ? `${shipOperationsText('previewValid', locale)} ${shipOperationsText('mass', locale)}: ${formatMass(
              result.calculation.massGrams,
              locale
            )} / ${formatMass(result.calculation.massCapacityGrams, locale)} · ` +
            `${shipOperationsText('volume', locale)}: ${formatVolume(result.calculation.volumeMilliliters, locale)} / ${formatVolume(
              result.calculation.volumeCapacityMilliliters,
              locale
            )} · ` +
            `${shipOperationsText('power', locale)}: ${formatNumber(result.calculation.powerUsed, locale)} / ${formatNumber(
              result.calculation.powerCapacity,
              locale
            )}`
          : shipOperationsText(errorCopyKey(result.code ?? null), locale)
        setStatus(message, result.valid ? 'success' : 'error')
      }
    })
  }
  const handleApplyFit = (event: SubmitEvent): void => {
    event.preventDefault()
    void runMutation('mmoomm.ship.fitting.apply', withShipId({ assignments: currentAssignments() }), 'fitComplete')
  }
  const handleSavePreset = (event: SubmitEvent): void => {
    event.preventDefault()
    const name = presetNameInput.value.trim()
    if (!name || name.length > 80) {
      setStatus(shipOperationsText('invalidPresetName', locale), 'error')
      return
    }
    void runMutation('mmoomm.ship.fitting.preset.save', withShipId({ name, assignments: currentAssignments() }), 'presetSaved').then(
      (result) => {
        if (result?.kind === 'preset-saved') presetNameInput.value = ''
      }
    )
  }
  const handleApplyPreset = (): void => {
    if (!presetSelect.value) return
    void runMutation('mmoomm.ship.fitting.preset.apply', withShipId({ presetId: presetSelect.value }), 'presetApplied')
  }

  refreshElement.addEventListener('click', handleRefresh)
  directionSelect.addEventListener('change', handleDirectionChange)
  stationSelect.addEventListener('change', handleStationChange)
  transferForm.addEventListener('submit', handleTransfer)
  fittingForm.addEventListener('submit', handleApplyFit)
  presetForm.addEventListener('submit', handleSavePreset)
  previewButtonElement.addEventListener('click', handlePreview)
  applyPresetButtonElement.addEventListener('click', handleApplyPreset)
  void loadSnapshot()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      refreshElement.removeEventListener('click', handleRefresh)
      directionSelect.removeEventListener('change', handleDirectionChange)
      stationSelect.removeEventListener('change', handleStationChange)
      transferForm.removeEventListener('submit', handleTransfer)
      fittingForm.removeEventListener('submit', handleApplyFit)
      presetForm.removeEventListener('submit', handleSavePreset)
      previewButtonElement.removeEventListener('click', handlePreview)
      applyPresetButtonElement.removeEventListener('click', handleApplyPreset)
      for (const button of buttons) button.destroy()
      root.remove()
    }
  }
}
