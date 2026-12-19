import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'

export type RemoteFactoryCommandName =
  | 'mmoomm.remote-factory.snapshot'
  | 'mmoomm.remote-factory.initialize'
  | 'mmoomm.remote-factory.operate'

export type RemoteFactoryCommand = Readonly<{
  contractVersion: 1
  operationId: string
  scope: 'runtime'
  commandName: RemoteFactoryCommandName
  payload: Record<string, unknown>
}>

/** Generic authenticated host command capability. It carries no product route or credentials. */
export interface MmoommRuntimeCommandClient {
  execute(command: RemoteFactoryCommand): Promise<unknown>
  createOperationId(): string
}

type Localized = Readonly<{ en: string; ru: string }>
type FactoryRecipe = Readonly<{
  inputs: readonly Readonly<{ name: Localized; unitsPerCycle: number }>[]
  output: Readonly<{ name: Localized; unitsPerCycle: number }>
  productionCyclesPerHour: number
}>
type Site = Readonly<{ siteId: string; name: Localized; worldName: Localized; available: boolean; recipe: FactoryRecipe }>
type ShipInventoryItem = Readonly<{ itemCode: string; name: Localized; quantity: number }>
type Factory = Readonly<{
  factoryId: string
  siteId: string
  siteName: Localized
  worldName: Localized
  status: 'configured' | 'running' | 'paused' | 'exhausted' | 'full'
  revision: number
  powerUnits: number
  fuelUnits: number
  queuedCycles: number
  outputBufferUnits: number
  outputResourceName: Localized
  resources: readonly Readonly<{ resourceId: string; name: Localized; units: number; maxSupplyUnits: number }>[]
  maxSupplyPowerUnits: number
  maxSupplyFuelUnits: number
}>
type Snapshot = Readonly<{ sites: readonly Site[]; factories: readonly Factory[]; shipInventory: readonly ShipInventoryItem[] }>

export interface MmoommRemoteFactoryPanelHandle {
  dispose(): void
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isName = (value: unknown): value is Localized =>
  isRecord(value) &&
  Object.keys(value).sort().join('|') === 'en|ru' &&
  typeof value.en === 'string' &&
  value.en.trim().length > 0 &&
  value.en.length <= 120 &&
  typeof value.ru === 'string' &&
  value.ru.trim().length > 0 &&
  value.ru.length <= 120
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isPositiveCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0
const hasExactKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  return actual.length === expected.length && actual.every((key, index) => key === expected[index])
}
const isRecipe = (value: unknown): value is FactoryRecipe =>
  isRecord(value) &&
  hasExactKeys(value, ['inputs', 'output', 'productionCyclesPerHour']) &&
  Array.isArray(value.inputs) &&
  value.inputs.length > 0 &&
  value.inputs.length <= 32 &&
  value.inputs.every(
    (input) =>
      isRecord(input) && hasExactKeys(input, ['name', 'unitsPerCycle']) && isName(input.name) && isPositiveCount(input.unitsPerCycle)
  ) &&
  isRecord(value.output) &&
  hasExactKeys(value.output, ['name', 'unitsPerCycle']) &&
  isName(value.output.name) &&
  isPositiveCount(value.output.unitsPerCycle) &&
  isPositiveCount(value.productionCyclesPerHour)
const isSite = (value: unknown): value is Site =>
  isRecord(value) &&
  hasExactKeys(value, ['siteId', 'name', 'worldName', 'available', 'recipe']) &&
  typeof value.siteId === 'string' &&
  UUID_V7.test(value.siteId) &&
  isName(value.name) &&
  isName(value.worldName) &&
  typeof value.available === 'boolean' &&
  isRecipe(value.recipe)
const isFactory = (value: unknown): value is Factory =>
  isRecord(value) &&
  hasExactKeys(value, [
    'factoryId',
    'siteId',
    'siteName',
    'worldName',
    'status',
    'revision',
    'powerUnits',
    'fuelUnits',
    'queuedCycles',
    'outputBufferUnits',
    'outputResourceName',
    'resources',
    'maxSupplyPowerUnits',
    'maxSupplyFuelUnits'
  ]) &&
  typeof value.factoryId === 'string' &&
  UUID_V7.test(value.factoryId) &&
  typeof value.siteId === 'string' &&
  UUID_V7.test(value.siteId) &&
  isName(value.siteName) &&
  isName(value.worldName) &&
  ['configured', 'running', 'paused', 'exhausted', 'full'].includes(String(value.status)) &&
  isCount(value.revision) &&
  isCount(value.powerUnits) &&
  isCount(value.fuelUnits) &&
  isCount(value.queuedCycles) &&
  isCount(value.outputBufferUnits) &&
  isName(value.outputResourceName) &&
  isCount(value.maxSupplyPowerUnits) &&
  isCount(value.maxSupplyFuelUnits) &&
  Array.isArray(value.resources) &&
  value.resources.length <= 32 &&
  value.resources.every(
    (resource) =>
      isRecord(resource) &&
      hasExactKeys(resource, ['resourceId', 'name', 'units', 'maxSupplyUnits']) &&
      typeof resource.resourceId === 'string' &&
      /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/u.test(resource.resourceId) &&
      isName(resource.name) &&
      isCount(resource.units) &&
      isCount(resource.maxSupplyUnits)
  )
const isShipInventoryItem = (value: unknown): value is ShipInventoryItem =>
  isRecord(value) &&
  hasExactKeys(value, ['itemCode', 'name', 'quantity']) &&
  typeof value.itemCode === 'string' &&
  /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/u.test(value.itemCode) &&
  isName(value.name) &&
  isCount(value.quantity)
const unwrap = (value: unknown): unknown => (isRecord(value) && isRecord(value.result) ? value.result : value)
const isExplicitFailure = (value: unknown): boolean => {
  if (!isRecord(value)) return false
  if (value.status === 'failed') return true
  return isRecord(value.result) && value.result.status === 'failed'
}
const readSnapshot = (value: unknown): Snapshot | null => {
  const data = unwrap(value)
  if (
    !isRecord(data) ||
    !hasExactKeys(data, ['kind', 'sites', 'factories', 'shipInventory']) ||
    data.kind !== 'snapshot' ||
    !Array.isArray(data.sites) ||
    data.sites.length > 200 ||
    !data.sites.every(isSite) ||
    !Array.isArray(data.factories) ||
    data.factories.length > 200 ||
    !data.factories.every(isFactory) ||
    !Array.isArray(data.shipInventory) ||
    data.shipInventory.length > 500 ||
    !data.shipInventory.every(isShipInventoryItem)
  )
    return null
  return { sites: data.sites, factories: data.factories, shipInventory: data.shipInventory }
}
const local = (name: Localized, locale: MmoommBrowserUiLocale): string => name[locale]
type FactoryCopyKey = Extract<Parameters<typeof localizeUiText>[0], `factory${string}`>
const copy = (locale: MmoommBrowserUiLocale, key: FactoryCopyKey): string => localizeUiText(key, locale)
const element = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

export const createMmoommRemoteFactoryPanel = (options: {
  container: HTMLElement
  client: MmoommRuntimeCommandClient
  locale: MmoommBrowserUiLocale
}): MmoommRemoteFactoryPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = element(document, 'section', 'mmoomm-browser-ui__remote-factories')
  root.dataset.mmoommRemoteFactories = ''
  root.setAttribute('aria-label', copy(locale, 'factoryTitle'))
  const toolbar = element(document, 'div', 'mmoomm-browser-ui__remote-factories-toolbar')
  const heading = element(document, 'h3')
  heading.textContent = copy(locale, 'factoryTitle')
  const refresh = new Button({ text: copy(locale, 'factoryRefresh') })
  const refreshButton = refresh.dom as HTMLButtonElement
  refreshButton.type = 'button'
  toolbar.append(heading, refreshButton)
  const status = element(document, 'p')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const sitesHeading = element(document, 'h4')
  sitesHeading.textContent = copy(locale, 'factorySites')
  const sites = element(document, 'div', 'mmoomm-browser-ui__remote-factories-sites')
  const factoriesHeading = element(document, 'h4')
  factoriesHeading.textContent = copy(locale, 'factoryInstallations')
  const factories = element(document, 'div', 'mmoomm-browser-ui__remote-factories-list')
  root.append(toolbar, status, sitesHeading, sites, factoriesHeading, factories)
  container.append(root)
  let disposed = false
  let busy = false
  let requiresRefresh = false
  let currentSnapshot: Snapshot | null = null
  const controls: Button[] = [refresh]
  const destroyControls = (): void => {
    for (const control of controls.splice(1)) control.destroy()
  }
  const run = async (commandName: RemoteFactoryCommandName, payload: Record<string, unknown>): Promise<unknown> => {
    const operationId = client.createOperationId()
    if (!UUID_V7.test(operationId)) throw new Error('INVALID_OPERATION_ID')
    return client.execute({ contractVersion: 1, operationId, scope: 'runtime', commandName, payload })
  }
  const render = (snapshot: Snapshot): void => {
    currentSnapshot = snapshot
    destroyControls()
    sites.replaceChildren()
    factories.replaceChildren()
    const cargoQuantity = (itemCode: string): number => snapshot.shipInventory.find((item) => item.itemCode === itemCode)?.quantity ?? 0
    if (!snapshot.sites.length) sites.textContent = copy(locale, 'factoryNoSites')
    for (const site of snapshot.sites) {
      const row = element(document, 'article', 'mmoomm-browser-ui__remote-factory-site')
      const name = element(document, 'strong')
      name.textContent = local(site.name, locale)
      const location = element(document, 'p')
      location.textContent = `${local(site.worldName, locale)} · ${copy(locale, 'factoryOrbital')}`
      const recipe = element(document, 'p')
      const inputSummary = site.recipe.inputs.map((input) => `${local(input.name, locale)} × ${input.unitsPerCycle}`).join(' + ')
      recipe.textContent = `${inputSummary} → ${local(site.recipe.output.name, locale)} × ${site.recipe.output.unitsPerCycle} · ${
        site.recipe.productionCyclesPerHour
      }/h`
      const action = new Button({ text: copy(locale, 'factoryInitialize') })
      const button = action.dom as HTMLButtonElement
      button.type = 'button'
      button.disabled = busy || requiresRefresh || !site.available || snapshot.factories.some((factory) => factory.siteId === site.siteId)
      button.addEventListener('click', () => void perform('initialize', { siteId: site.siteId }))
      controls.push(action)
      row.append(name, location, button)
      sites.append(row)
    }
    if (!snapshot.factories.length) factories.textContent = copy(locale, 'factoryNoInstallations')
    for (const factory of snapshot.factories) {
      const card = element(document, 'article', 'mmoomm-browser-ui__remote-factory-card')
      const name = element(document, 'strong')
      name.textContent = local(factory.siteName, locale)
      const location = element(document, 'p')
      location.textContent = `${local(factory.worldName, locale)} · ${copy(locale, 'factoryOrbital')}`
      const state = element(document, 'p')
      const statusCopy = {
        configured: copy(locale, 'factoryStatusConfigured'),
        running: copy(locale, 'factoryStatusRunning'),
        paused: copy(locale, 'factoryStatusPaused'),
        exhausted: copy(locale, 'factoryStatusExhausted'),
        full: copy(locale, 'factoryStatusFull')
      }[factory.status]
      state.textContent = `${copy(locale, 'factoryStatus')}: ${statusCopy} · ${copy(locale, 'factoryQueued')}: ${
        factory.queuedCycles
      } · ${copy(locale, 'factoryPower')}: ${factory.powerUnits} · ${copy(locale, 'factoryFuel')}: ${factory.fuelUnits} · ${copy(
        locale,
        'factoryOutput'
      )}: ${factory.outputBufferUnits} ${local(factory.outputResourceName, locale)}`
      const stock = element(document, 'p')
      stock.textContent = `${copy(locale, 'factoryStock')}: ${
        factory.resources.map((resource) => `${local(resource.name, locale)}: ${resource.units}`).join(' · ') ||
        copy(locale, 'factoryEmpty')
      }`
      const actions = element(document, 'div', 'mmoomm-browser-ui__remote-factory-actions')
      const supplySection = element(document, 'fieldset', 'mmoomm-browser-ui__remote-factory-supply')
      const supplyLegend = element(document, 'legend')
      supplyLegend.textContent = copy(locale, 'factorySupply')
      supplySection.append(supplyLegend)
      const supplyInputs = new Map<string, HTMLInputElement>()
      for (const resource of factory.resources) {
        const label = element(document, 'label')
        label.textContent = `${local(resource.name, locale)} (${copy(locale, 'factoryCargoAvailable')}: ${cargoQuantity(
          resource.resourceId
        )}) `
        const input = element(document, 'input')
        input.type = 'number'
        input.min = '0'
        input.max = String(Math.min(resource.maxSupplyUnits, cargoQuantity(resource.resourceId)))
        input.step = '1'
        input.value = '0'
        label.append(input)
        supplyInputs.set(resource.resourceId, input)
        supplySection.append(label)
      }
      const createSupplyInput = (
        labelKey: FactoryCopyKey,
        maximum: number,
        cargoAvailable: number
      ): { label: HTMLLabelElement; input: HTMLInputElement } => {
        const label = element(document, 'label')
        label.textContent = `${copy(locale, labelKey)} (${copy(locale, 'factoryCargoAvailable')}: ${cargoAvailable}) `
        const input = element(document, 'input')
        input.type = 'number'
        input.min = '0'
        input.max = String(maximum)
        input.step = '1'
        input.value = '0'
        label.append(input)
        return { label, input }
      }
      const powerCargo = cargoQuantity('POWER_CELL')
      const fuelCargo = cargoQuantity('FUEL')
      const powerInput = createSupplyInput('factoryPower', Math.min(factory.maxSupplyPowerUnits, powerCargo), powerCargo)
      const fuelInput = createSupplyInput('factoryFuel', Math.min(factory.maxSupplyFuelUnits, fuelCargo), fuelCargo)
      supplySection.append(powerInput.label, fuelInput.label)
      actions.append(supplySection)
      const readSupply = (): Record<string, unknown> | null => {
        const resources: Record<string, number> = {}
        for (const [resourceId, input] of supplyInputs) {
          const units = Number(input.value)
          const maximum = Number(input.max)
          if (!Number.isSafeInteger(units) || units < 0 || units > maximum) return null
          if (units > 0) resources[resourceId] = units
        }
        const powerUnits = Number(powerInput.input.value)
        const fuelUnits = Number(fuelInput.input.value)
        if (
          !Number.isSafeInteger(powerUnits) ||
          powerUnits < 0 ||
          powerUnits > Math.min(factory.maxSupplyPowerUnits, cargoQuantity('POWER_CELL')) ||
          !Number.isSafeInteger(fuelUnits) ||
          fuelUnits < 0 ||
          fuelUnits > Math.min(factory.maxSupplyFuelUnits, cargoQuantity('FUEL'))
        )
          return null
        return { resources, powerUnits, fuelUnits }
      }
      const cyclesLabel = element(document, 'label')
      cyclesLabel.textContent = `${copy(locale, 'factoryCycles')} `
      const cycles = element(document, 'input')
      cycles.type = 'number'
      cycles.min = '1'
      cycles.max = '1000000000'
      cycles.step = '1'
      cycles.value = '1'
      cycles.dataset.factoryCycles = ''
      cyclesLabel.append(cycles)
      actions.append(cyclesLabel)
      const addAction = (
        key: FactoryCopyKey,
        type: string,
        extra: Record<string, unknown> = {},
        disabled = false,
        needsSupply = false
      ): void => {
        const control = new Button({ text: copy(locale, key) })
        const button = control.dom as HTMLButtonElement
        button.type = 'button'
        button.disabled = busy || requiresRefresh || disabled
        button.addEventListener('click', () => {
          const supply = needsSupply ? readSupply() : null
          if (needsSupply && !supply) {
            status.textContent = copy(locale, 'factoryInvalidSupply')
            return
          }
          void perform(type, { factoryId: factory.factoryId, expectedRevision: factory.revision, ...extra, ...(supply ? { supply } : {}) })
        })
        controls.push(control)
        actions.append(button)
      }
      const enqueue = new Button({ text: copy(locale, 'factoryEnqueue') })
      const enqueueButton = enqueue.dom as HTMLButtonElement
      enqueueButton.type = 'button'
      enqueueButton.disabled = busy || requiresRefresh || factory.status === 'full' || factory.status === 'exhausted'
      enqueueButton.addEventListener('click', () => {
        const count = Number(cycles.value)
        if (!Number.isSafeInteger(count) || count < 1 || count > 1_000_000_000) {
          status.textContent = copy(locale, 'factoryInvalidCycles')
          cycles.focus()
          return
        }
        void perform('enqueue', { factoryId: factory.factoryId, expectedRevision: factory.revision, cycles: count })
      })
      controls.push(enqueue)
      actions.append(enqueueButton)
      addAction('factoryStart', 'start', {}, factory.status === 'running')
      addAction('factoryPause', 'pause', {}, factory.status !== 'running')
      addAction('factoryResume', 'resume', {}, factory.status !== 'paused', true)
      addAction('factoryRecover', 'recover', {}, factory.status !== 'exhausted' && factory.status !== 'full', true)
      addAction('factoryRestart', 'restart', {}, factory.status === 'running', true)
      if (factory.outputBufferUnits > 0) addAction('factoryCollect', 'collect', { units: factory.outputBufferUnits })
      card.append(name, location, state, stock, actions)
      factories.append(card)
    }
  }
  const load = async (): Promise<void> => {
    if (disposed || busy) return
    busy = true
    status.textContent = copy(locale, 'factoryLoading')
    refresh.enabled = false
    try {
      const result = await run('mmoomm.remote-factory.snapshot', {})
      if (disposed) return
      const snapshot = readSnapshot(result)
      if (!snapshot) throw new Error('INVALID_RESPONSE')
      requiresRefresh = false
      render(snapshot)
      status.textContent = copy(locale, 'factoryReady')
    } catch {
      if (!disposed) status.textContent = copy(locale, 'factoryUnavailable')
    } finally {
      busy = false
      refresh.enabled = true
      if (currentSnapshot && !disposed) render(currentSnapshot)
    }
  }
  const perform = async (type: string, payload: Record<string, unknown>): Promise<void> => {
    if (disposed || busy) return
    busy = true
    status.textContent = copy(locale, 'factoryWorking')
    refresh.enabled = false
    try {
      const result = await run(
        type === 'initialize' ? 'mmoomm.remote-factory.initialize' : 'mmoomm.remote-factory.operate',
        type === 'initialize' ? payload : { ...payload, type }
      )
      if (disposed) return
      if (isExplicitFailure(result)) {
        requiresRefresh = true
        status.textContent = copy(locale, 'factoryOperationRejected')
        return
      }
      const snapshot = readSnapshot(result)
      if (snapshot) render(snapshot)
      else await loadAfterOperation()
      status.textContent = copy(locale, 'factoryComplete')
    } catch {
      requiresRefresh = true
      if (!disposed) status.textContent = copy(locale, 'factoryOperationFailed')
    } finally {
      busy = false
      refresh.enabled = true
      if (currentSnapshot && !disposed) render(currentSnapshot)
    }
  }
  const loadAfterOperation = async (): Promise<void> => {
    const response = await run('mmoomm.remote-factory.snapshot', {})
    const snapshot = readSnapshot(response)
    if (!snapshot) throw new Error('INVALID_RESPONSE')
    render(snapshot)
  }
  const refreshListener = (): void => {
    void load()
  }
  refreshButton.addEventListener('click', refreshListener)
  void load()
  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      refreshButton.removeEventListener('click', refreshListener)
      for (const control of controls.splice(0).reverse()) control.destroy()
      root.remove()
    }
  }
}
