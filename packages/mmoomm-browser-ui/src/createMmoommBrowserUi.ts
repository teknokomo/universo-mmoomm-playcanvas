import { Button, TextInput } from '@playcanvas/pcui'
import type {
  PlayCanvasWidgetAlertModel,
  PlayCanvasWidgetChoicePanel,
  PlayCanvasWidgetController,
  PlayCanvasWidgetControllerInput,
  PlayCanvasWidgetDialogField,
  PlayCanvasWidgetDialogModel,
  PlayCanvasWidgetDialogSection,
  PlayCanvasWidgetViewModel
} from '@teknokomo/platformo-react-contracts/playcanvas/host'
import type { MmoommStructurePlacementSnapshot } from '@teknokomo/mmoomm-contracts'
import { localizeUiText, normalizeLocale, resolvePlayCanvasWidgetText, type MmoommBrowserUiLocale } from './localization.js'
import { createMmoommRingoPanel, type MmoommRingoClient, type MmoommRingoPanelHandle } from './ringoPanel.js'
import { createMmoommExplorationPanel, type MmoommExplorationClient, type MmoommExplorationPanelHandle } from './explorationPanel.js'
import { createMmoommNavigationPanel, type MmoommNavigationClient, type MmoommNavigationPanelHandle } from './navigationPanel.js'
import {
  createMmoommShipOperationsPanel,
  type MmoommShipOperationsPanelClient,
  type MmoommShipOperationsPanelHandle
} from './shipOperationsPanel.js'
import { createMmoommPilotSkillsPanel, type MmoommPilotSkillsPanelClient, type MmoommPilotSkillsPanelHandle } from './pilotSkillsPanel.js'
import {
  createMmoommStructurePlacementPanel,
  type MmoommStructurePlacementPanelClient,
  type MmoommStructurePlacementPanelHandle
} from './structurePlacementPanel.js'
import {
  createMmoommShipIntegrityPanel,
  type MmoommShipIntegrityPanelClient,
  type MmoommShipIntegrityPanelHandle
} from './shipIntegrityPanel.js'
import {
  createMmoommRemoteFactoryPanel,
  type MmoommRuntimeCommandClient,
  type MmoommRemoteFactoryPanelHandle
} from './remoteFactoryPanel.js'
import { createMmoommMissionPanel, type MmoommMissionPanelClient, type MmoommMissionPanelHandle } from './missionPanel.js'
import { createMmoommLogisticsPanel, type MmoommLogisticsPanelClient, type MmoommLogisticsPanelHandle } from './logisticsPanel.js'
import { createMmoommOnboardingPanel, type MmoommOnboardingPanelClient, type MmoommOnboardingPanelHandle } from './onboardingPanel.js'
import {
  createMmoommOrganizationPanel,
  type MmoommBrowserOrganizationClient,
  type MmoommOrganizationPanelHandle
} from './organizationPanel.js'
import { createMmoommMarketPanel } from './marketPanel.js'
import type { MmoommBrowserMarketClient, MmoommMarketPanelHandle } from './marketPanelContracts.js'
import { createMmoommActivityPanel, type MmoommActivityPanelHandle } from './activityPanel.js'
import type { MmoommActivityNavigationHint, MmoommBrowserActivityClient } from './activityContract.js'
import { acquireBrowserUiStyles } from './pcuiStyles.js'
import { pilotSkillsText } from './pilotSkillsCopy.js'
import { structurePlacementText } from './structurePlacementCopy.js'
import { shipIntegrityText } from './shipIntegrityCopy.js'
import { createCleanupRegistry } from './cleanupRegistry.js'
import { createWorkspaceWindowManager, type WorkspaceWindowKey } from './workspaceWindowManager.js'
import { renderProductionGraphPanel } from './productionGraphPanel.js'
import { isPlayCanvasWidgetController, isPlayCanvasWidgetViewModel } from './validation.js'

type PcuiControl = Button | TextInput

interface Region {
  name: string
  element: HTMLElement
  controls: PcuiControl[]
  listeners: Array<() => void>
  signature: string | null
  focusIndex: number
}

interface FocusAnchor {
  key: string
  selectionStart: number | null
  selectionEnd: number | null
}

interface PcuiButton {
  component: Button
  element: HTMLButtonElement
}

export interface MmoommBrowserUiOptions {
  container: HTMLElement
  controller?: PlayCanvasWidgetController | null
  locale?: MmoommBrowserUiLocale
  ringoClient?: MmoommRingoClient | null
  explorationClient?: MmoommExplorationClient | null
  navigationClient?: MmoommNavigationClient | null
  shipOperationsClient?: MmoommShipOperationsPanelClient | null
  pilotSkillsClient?: MmoommPilotSkillsPanelClient | null
  structurePlacementClient?: MmoommStructurePlacementPanelClient | null
  shipIntegrityClient?: MmoommShipIntegrityPanelClient | null
  remoteFactoryClient?: MmoommRuntimeCommandClient | null
  missionClient?: MmoommMissionPanelClient | null
  logisticsClient?: MmoommLogisticsPanelClient | null
  onboardingClient?: MmoommOnboardingPanelClient | null
  onSettingsApplied?: (settings: Readonly<{ locale: 'en' | 'ru'; theme: 'system' | 'light' | 'dark'; cameraSensitivity: number }>) => void
  organizationClient?: MmoommBrowserOrganizationClient | null
  marketClient?: MmoommBrowserMarketClient | null
  activityClient?: MmoommBrowserActivityClient | null
}

export interface MmoommBrowserUiHandle {
  dispose(): void
}

type MmoommRuntimeEventSubscription = (() => void) | Readonly<{ unsubscribe(): void }> | void
type MmoommRuntimeEventTypeForUi =
  | 'mmoomm_ship_integrity_updated'
  | 'mmoomm_structure_placement_updated'
  | 'mmoomm_logistics_shipment_updated'

type MmoommRuntimeEventSource = {
  subscribeMmoommRuntimeEvent?: (type: MmoommRuntimeEventTypeForUi, listener: () => void) => MmoommRuntimeEventSubscription
  publishMmoommRuntimeEvent?: (
    event: Readonly<{
      type: 'mmoomm_structure_placements_snapshot'
      payload: MmoommStructurePlacementSnapshot
    }>
  ) => void
}

const toUnsubscribe = (subscription: MmoommRuntimeEventSubscription): (() => void) | null => {
  if (typeof subscription === 'function') return subscription
  if (subscription && typeof subscription === 'object' && 'unsubscribe' in subscription && typeof subscription.unsubscribe === 'function')
    return () => subscription.unsubscribe()
  return null
}

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const toneValue = (value: string | undefined): string => (value && /^[a-z-]+$/.test(value) ? value : 'default')

const getSignature = (value: unknown): string | null => {
  try {
    const result = JSON.stringify(value)
    return typeof result === 'string' ? result : null
  } catch {
    return null
  }
}

const getFocusAnchor = (region: Region): FocusAnchor | null => {
  const document = region.element.ownerDocument
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || !region.element.contains(active)) return null
  const focusTarget = active.closest<HTMLElement>('[data-mmoomm-focus-target]')
  const key = focusTarget?.getAttribute('data-mmoomm-focus-target')
  if (!key) return null

  let selectionStart: number | null = null
  let selectionEnd: number | null = null
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    try {
      selectionStart = active.selectionStart
      selectionEnd = active.selectionEnd
    } catch {
      selectionStart = null
      selectionEnd = null
    }
  }
  return { key, selectionStart, selectionEnd }
}

const focusRegionTarget = (region: Region, key: string | null): HTMLElement | null => {
  if (!key) return null
  const target = Array.from(region.element.querySelectorAll<HTMLElement>('[data-mmoomm-focus-target]')).find(
    (element) => element.getAttribute('data-mmoomm-focus-target') === key
  )
  return target ?? null
}

const restoreFocus = (region: Region, anchor: FocusAnchor | null): void => {
  if (!anchor) return
  const target = focusRegionTarget(region, anchor.key)
  if (!target) return
  target.focus({ preventScroll: true })
  if ((target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) && anchor.selectionStart !== null) {
    try {
      target.setSelectionRange(anchor.selectionStart, anchor.selectionEnd)
    } catch {
      // Number inputs do not support selection ranges in every browser.
    }
  }
}

const clearRegion = (region: Region): void => {
  for (const removeListener of region.listeners.splice(0).reverse()) removeListener()
  for (const control of region.controls.splice(0).reverse()) control.destroy()
  region.element.replaceChildren()
  region.focusIndex = 0
}

const updateRegion = (region: Region, value: unknown, render: () => void): boolean => {
  const signature = getSignature(value)
  if (signature === null || signature === region.signature) return false

  const focus = getFocusAnchor(region)
  clearRegion(region)
  region.signature = signature
  render()
  restoreFocus(region, focus)
  return true
}

const createRegion = (document: Document, name: string, parent: HTMLElement, className: string): Region => {
  const element = createElement(document, 'div', className)
  element.setAttribute('data-mmoomm-region', name)
  parent.appendChild(element)
  return { name, element, controls: [], listeners: [], signature: null, focusIndex: 0 }
}

const registerFocusTarget = (region: Region, element: HTMLElement): string => {
  const key = region.name + '-' + region.focusIndex++
  element.setAttribute('data-mmoomm-focus-target', key)
  return key
}

const addButton = (region: Region, parent: HTMLElement, label: string, enabled: boolean, pressed?: boolean): PcuiButton => {
  const component = new Button({ text: label })
  component.enabled = enabled
  const element = component.dom as HTMLButtonElement
  element.disabled = !enabled
  element.type = 'button'
  element.setAttribute('aria-label', label)
  element.setAttribute('data-mmoomm-focus-target', region.name + '-' + region.focusIndex++)
  if (pressed !== undefined) element.setAttribute('aria-pressed', String(pressed))
  region.controls.push(component)
  parent.appendChild(element)
  return { component, element }
}

const listen = (region: Region, element: HTMLElement, eventName: string, listener: EventListener): void => {
  element.addEventListener(eventName, listener)
  region.listeners.push(() => element.removeEventListener(eventName, listener))
}

const listenButton = (region: Region, button: PcuiButton, listener: () => void): void => {
  const suppressNativeEnter = (event: KeyboardEvent): void => {
    if (event.key === 'Enter') event.preventDefault()
  }
  button.element.addEventListener('keydown', suppressNativeEnter, true)
  region.listeners.push(() => button.element.removeEventListener('keydown', suppressNativeEnter, true))
  const handle = button.component.on('click', listener)
  region.listeners.push(() => handle.unbind())
}

const listenProductionKeyboardButton = (region: Region, button: PcuiButton, listener: () => void): void => {
  let spacePressed = false
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) listener()
      return
    }
    if (event.key === ' ') {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) spacePressed = true
    }
  }
  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.key !== ' ' || !spacePressed) return
    event.preventDefault()
    event.stopImmediatePropagation()
    spacePressed = false
    listener()
  }
  const resetSpace = (): void => {
    spacePressed = false
  }
  button.element.addEventListener('keydown', onKeyDown, true)
  button.element.addEventListener('keyup', onKeyUp, true)
  button.element.addEventListener('blur', resetSpace)
  const handle = button.component.on('click', listener)
  region.listeners.push(() => button.element.removeEventListener('keydown', onKeyDown, true))
  region.listeners.push(() => button.element.removeEventListener('keyup', onKeyUp, true))
  region.listeners.push(() => button.element.removeEventListener('blur', resetSpace))
  region.listeners.push(() => handle.unbind())
}

const formatCount = (label: string, count: number): string => label + ': ' + String(count)

export const createMmoommBrowserUi = (options: MmoommBrowserUiOptions): MmoommBrowserUiHandle => {
  const container = options?.container
  if (!container || typeof container.appendChild !== 'function' || !container.ownerDocument) {
    throw new TypeError('A DOM container is required to mount the MMOOMM browser UI.')
  }

  const document = container.ownerDocument
  const locale = normalizeLocale(options.locale)
  const cleanupRegistry = createCleanupRegistry()
  const releaseStyles = acquireBrowserUiStyles(document)
  cleanupRegistry.add(releaseStyles, 'mount')
  const root = createElement(document, 'section', 'mmoomm-browser-ui')
  root.lang = locale
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', localizeUiText('rootLabel', locale))

  const workspace = createElement(document, 'div', 'mmoomm-browser-ui__workspace')
  workspace.setAttribute('role', 'group')
  workspace.setAttribute('aria-label', localizeUiText('workspaceLabel', locale))
  const rail = createElement(document, 'nav', 'mmoomm-browser-ui__rail')
  rail.setAttribute('aria-label', localizeUiText('sectionNavigation', locale))
  const railItems = createElement(document, 'div', 'mmoomm-browser-ui__rail-items')
  rail.appendChild(railItems)
  const stage = createElement(document, 'div', 'mmoomm-browser-ui__stage')
  stage.setAttribute('role', 'region')
  stage.setAttribute('aria-label', localizeUiText('workspaceLabel', locale))
  workspace.append(rail, stage)

  const statusSection = createElement(document, 'section', 'mmoomm-browser-ui__status')
  const statusMessage = createElement(document, 'p', 'mmoomm-browser-ui__status-message')
  const statusLine = createElement(document, 'div', 'mmoomm-browser-ui__status-line')
  const onboardingElement = createElement(document, 'div', 'mmoomm-browser-ui__overview-onboarding-host')
  const participantCount = createElement(document, 'span', 'mmoomm-browser-ui__participant-count')
  const viewOnly = createElement(document, 'span', 'mmoomm-browser-ui__view-only')
  statusLine.append(participantCount, viewOnly)
  statusSection.append(statusMessage, statusLine, onboardingElement)

  const toolbar = createElement(document, 'section', 'mmoomm-browser-ui__toolbar')
  toolbar.setAttribute('aria-label', localizeUiText('controlsLabel', locale))
  const actionsElement = createElement(document, 'div', 'mmoomm-browser-ui__toolbar-actions')
  toolbar.appendChild(actionsElement)

  const panelsElement = createElement(document, 'div', 'mmoomm-browser-ui__panels')
  const systemsElement = createElement(document, 'div', 'mmoomm-browser-ui__systems')
  const shipOperationsElement = createElement(document, 'div', 'mmoomm-browser-ui__ship-operations-host')
  const pilotSkillsElement = createElement(document, 'div', 'mmoomm-browser-ui__pilot-skills-host')
  systemsElement.append(panelsElement, shipOperationsElement, pilotSkillsElement)
  const shipIntegrityElement = createElement(document, 'div', 'mmoomm-browser-ui__ship-integrity-host mmoomm-browser-ui__pilot-skills-host')
  const productionElement = createElement(document, 'div', 'mmoomm-browser-ui__production')
  const remoteFactoriesElement = createElement(document, 'div', 'mmoomm-browser-ui__remote-factories-host')
  const structurePlacementElement = createElement(document, 'div', 'mmoomm-browser-ui__structure-placement-host')
  productionElement.append(remoteFactoriesElement, structurePlacementElement)
  const missionsElement = createElement(document, 'div', 'mmoomm-browser-ui__missions')
  const navigationElement = createElement(document, 'div', 'mmoomm-browser-ui__navigation-host')
  const explorationElement = createElement(document, 'div', 'mmoomm-browser-ui__exploration-host')
  const logisticsElement = createElement(document, 'div', 'mmoomm-browser-ui__logistics-host')
  const organizationElement = createElement(document, 'div', 'mmoomm-browser-ui__organization-host')
  const marketElement = createElement(document, 'div', 'mmoomm-browser-ui__market-host')
  const activityElement = createElement(document, 'div', 'mmoomm-browser-ui__activity-host')
  const hudElement = createElement(document, 'section', 'mmoomm-browser-ui__hud')
  const communicationsElement = createElement(document, 'div', 'mmoomm-browser-ui__communications')
  const ringoElement = createElement(document, 'div', 'mmoomm-browser-ui__communications-ringo')
  const alertsElement = createElement(document, 'div', 'mmoomm-browser-ui__alerts')
  communicationsElement.append(ringoElement, alertsElement)
  const dialogsElement = createElement(document, 'div', 'mmoomm-browser-ui__dialogs')
  dialogsElement.hidden = true
  const fallback = createElement(document, 'p', 'mmoomm-browser-ui__fallback')
  fallback.setAttribute('role', 'alert')
  fallback.textContent = localizeUiText('unavailable', locale)
  fallback.hidden = true
  root.append(workspace, dialogsElement, fallback)
  container.appendChild(root)
  cleanupRegistry.add(() => root.remove(), 'mount')

  const contentElements: Record<WorkspaceWindowKey, HTMLElement> = {
    overview: statusSection,
    controls: toolbar,
    systems: systemsElement,
    integrity: shipIntegrityElement,
    production: productionElement,
    missions: missionsElement,
    navigation: navigationElement,
    exploration: explorationElement,
    telemetry: hudElement,
    communications: communicationsElement,
    logistics: logisticsElement,
    organization: organizationElement,
    market: marketElement,
    activity: activityElement
  }
  const availableWindows: Record<WorkspaceWindowKey, boolean> = {
    overview: true,
    controls: true,
    systems: true,
    integrity: Boolean(options.shipIntegrityClient),
    production: false,
    missions: Boolean(options.missionClient),
    navigation: Boolean(options.navigationClient),
    exploration: Boolean(options.explorationClient),
    telemetry: true,
    communications: true,
    logistics: Boolean(options.logisticsClient),
    organization: Boolean(options.organizationClient),
    market: Boolean(options.marketClient),
    activity: Boolean(options.activityClient)
  }
  let activityHandle: MmoommActivityPanelHandle | null = null
  let marketHandle: MmoommMarketPanelHandle | null = null
  let workspaceWindowManager: ReturnType<typeof createWorkspaceWindowManager>
  try {
    workspaceWindowManager = createWorkspaceWindowManager({
      document,
      locale,
      root,
      railItems,
      stage,
      contentElements,
      availableWindows,
      onWindowActivated: (key) => {
        if (key === 'activity') void activityHandle?.refresh()
        if (key === 'market') marketHandle?.refresh()
      }
    })
  } catch (error) {
    cleanupRegistry.dispose()
    throw error
  }
  cleanupRegistry.add(() => workspaceWindowManager.dispose())

  const actionsRegion = createRegion(document, 'actions', actionsElement, 'mmoomm-browser-ui__actions-region')
  const panelsRegion = createRegion(document, 'panels', panelsElement, 'mmoomm-browser-ui__panels-region')
  const productionRegion = createRegion(document, 'production', productionElement, 'mmoomm-browser-ui__production-region')
  const missionsRegion = createRegion(document, 'missions', missionsElement, 'mmoomm-browser-ui__missions-region')
  const missionPanelHost = createElement(document, 'div', 'mmoomm-browser-ui__missions-panel-host')
  missionsElement.appendChild(missionPanelHost)
  const navigationRegion = createRegion(document, 'navigation', navigationElement, 'mmoomm-browser-ui__navigation-region')
  const hudRegion = createRegion(document, 'hud', hudElement, 'mmoomm-browser-ui__hud-list')
  const alertsRegion = createRegion(document, 'alerts', alertsElement, 'mmoomm-browser-ui__alerts-region')
  const dialogRegion = createRegion(document, 'dialog', dialogsElement, 'mmoomm-browser-ui__dialog-region')
  const contentRegions = [
    actionsRegion,
    panelsRegion,
    productionRegion,
    missionsRegion,
    navigationRegion,
    hudRegion,
    alertsRegion,
    dialogRegion
  ]
  const regions = [...contentRegions]
  for (const region of regions) cleanupRegistry.add(() => clearRegion(region))

  let disposed = false
  let controller: PlayCanvasWidgetController | null = null
  let unsubscribe: (() => void) | null = null
  let ringoHandle: MmoommRingoPanelHandle | null = null
  let explorationHandle: MmoommExplorationPanelHandle | null = null
  let navigationHandle: MmoommNavigationPanelHandle | null = null
  let shipOperationsHandle: MmoommShipOperationsPanelHandle | null = null
  let pilotSkillsHandle: MmoommPilotSkillsPanelHandle | null = null
  let structurePlacementHandle: MmoommStructurePlacementPanelHandle | null = null
  let shipIntegrityHandle: MmoommShipIntegrityPanelHandle | null = null
  let remoteFactoryHandle: MmoommRemoteFactoryPanelHandle | null = null
  let missionHandle: MmoommMissionPanelHandle | null = null
  let logisticsHandle: MmoommLogisticsPanelHandle | null = null
  let onboardingHandle: MmoommOnboardingPanelHandle | null = null
  let organizationHandle: MmoommOrganizationPanelHandle | null = null
  const registerPanelHandle = <T extends { dispose(): void }>(handle: T | null, clear: () => void): void => {
    if (!handle) return
    cleanupRegistry.add(() => {
      try {
        handle.dispose()
      } finally {
        clear()
      }
    })
  }
  const registerRuntimeSubscription = (subscription: MmoommRuntimeEventSubscription): void => {
    const cleanup = toUnsubscribe(subscription)
    if (cleanup) cleanupRegistry.add(cleanup)
  }
  cleanupRegistry.add(() => {
    try {
      options.shipIntegrityClient?.dispose?.()
    } finally {
      shipIntegrityHandle = null
    }
  })
  let currentSnapshot: PlayCanvasWidgetViewModel | null = null
  let lastRealtimeStatus: string | null = null
  let activeDialogId: string | null = null
  let dialogReturnFocusKey: string | null = null

  const clearAllRegions = (): void => {
    for (const region of contentRegions) {
      clearRegion(region)
      region.signature = null
    }
  }

  const renderUnavailable = (): void => {
    clearAllRegions()
    currentSnapshot = null
    activeDialogId = null
    dialogReturnFocusKey = null
    workspace.hidden = true
    dialogsElement.hidden = true
    fallback.hidden = false
  }

  const restoreDialogOpener = (): void => {
    const key = dialogReturnFocusKey
    dialogReturnFocusKey = null
    const target = focusRegionTarget(actionsRegion, key)
    target?.focus({ preventScroll: true })
  }

  const closeDialog = (): void => {
    if (!activeDialogId || disposed) return
    activeDialogId = null
    const rendered = renderCurrentSnapshot()
    if (rendered) restoreDialogOpener()
  }

  const sendInput = (input: PlayCanvasWidgetControllerInput): void => {
    if (disposed || !controller) return
    try {
      controller.dispatch(input)
    } catch {
      renderUnavailable()
    }
  }

  const renderActions = (snapshot: PlayCanvasWidgetViewModel): void => {
    updateRegion(actionsRegion, snapshot.actions, () => {
      for (const action of snapshot.actions) {
        const label = resolvePlayCanvasWidgetText(action.label, locale)
        const button = addButton(actionsRegion, actionsRegion.element, label, !action.disabled)
        if (action.shortcut && !action.disabled) button.element.setAttribute('aria-keyshortcuts', action.shortcut)
        listenButton(actionsRegion, button, () => {
          if (action.disabled) return
          const latestSnapshot = currentSnapshot
          const dialogAvailable = Boolean(action.dialogId && latestSnapshot?.dialogs.some((dialog) => dialog.id === action.dialogId))
          if (dialogAvailable && action.dialogId) {
            dialogReturnFocusKey = button.element.getAttribute('data-mmoomm-focus-target')
            activeDialogId = action.dialogId
            renderCurrentSnapshot()
            focusDialog()
          }
          sendInput({ type: 'activate', actionId: action.id })
        })
        if (action.shortcut && !action.disabled) {
          const shortcut = createElement(document, 'span', 'mmoomm-browser-ui__shortcut')
          shortcut.textContent = action.shortcut
          shortcut.setAttribute('aria-hidden', 'true')
          button.element.appendChild(shortcut)
        }
      }
    })
  }

  const renderChoicePanelContents = (region: Region, panels: readonly PlayCanvasWidgetChoicePanel[]): void => {
    for (const panel of panels) {
      if (panel.choices.length === 0) continue
      const section = createElement(document, 'section', 'mmoomm-browser-ui__panel')
      const heading = createElement(document, 'h2', 'mmoomm-browser-ui__panel-title')
      heading.textContent = resolvePlayCanvasWidgetText(panel.label, locale)
      section.appendChild(heading)
      if (panel.selectedSummary) {
        const summary = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
        summary.textContent = resolvePlayCanvasWidgetText(panel.selectedSummary, locale)
        section.appendChild(summary)
      }
      const choices = createElement(document, 'div', 'mmoomm-browser-ui__choices')
      for (const choice of panel.choices) {
        const label = resolvePlayCanvasWidgetText(choice.label, locale)
        const button = addButton(region, choices, label, true, choice.pressed)
        button.element.classList.add('mmoomm-browser-ui__choice')
        listenButton(region, button, () => sendInput({ type: 'select', panelId: panel.id, value: choice.value }))
        if (choice.detail) {
          const detail = createElement(document, 'span', 'mmoomm-browser-ui__choice-detail')
          detail.textContent = resolvePlayCanvasWidgetText(choice.detail, locale)
          button.element.appendChild(detail)
        }
      }
      section.appendChild(choices)
      region.element.appendChild(section)
    }
  }

  const renderPanels = (snapshot: PlayCanvasWidgetViewModel): void => {
    const panels = snapshot.panels.filter((panel) => !panel.id.startsWith('production-'))
    updateRegion(panelsRegion, panels, () => {
      renderChoicePanelContents(panelsRegion, panels)
    })
  }

  const renderHud = (snapshot: PlayCanvasWidgetViewModel): void => {
    const hud = snapshot.hud.visible ? snapshot.hud : { visible: false, items: [] }
    updateRegion(hudRegion, hud, () => {
      if (!hud.visible || hud.items.length === 0) return
      hudElement.hidden = false
      for (const item of hud.items) {
        const message = createElement(document, 'p', 'mmoomm-browser-ui__hud-item')
        message.textContent = resolvePlayCanvasWidgetText(item.message, locale)
        message.setAttribute('data-tone', toneValue(item.tone))
        hudRegion.element.appendChild(message)
      }
    })
    hudElement.hidden = !hud.visible || hud.items.length === 0
  }

  const renderAlert = (region: Region, alert: PlayCanvasWidgetAlertModel): void => {
    const element = createElement(document, 'section', 'mmoomm-browser-ui__alert')
    element.setAttribute('role', alert.tone === 'error' ? 'alert' : 'status')
    element.setAttribute('aria-live', alert.tone === 'error' ? 'assertive' : 'polite')
    element.setAttribute('data-tone', alert.tone)
    const message = createElement(document, 'p', 'mmoomm-browser-ui__alert-message')
    message.textContent = resolvePlayCanvasWidgetText(alert.message, locale)
    element.appendChild(message)

    const actionGroup = createElement(document, 'div', 'mmoomm-browser-ui__alert-actions')
    if (alert.action) {
      const label = resolvePlayCanvasWidgetText(alert.action.label, locale)
      const button = addButton(region, actionGroup, label, true)
      listenButton(region, button, () => sendInput({ type: 'activate', actionId: alert.action?.id ?? '' }))
    }
    if (alert.dismissible) {
      const dismiss = addButton(region, actionGroup, localizeUiText('dismiss', locale), true)
      listenButton(region, dismiss, () => sendInput({ type: 'dismiss-alert', alertId: alert.id }))
    }
    if (alert.action || alert.dismissible) element.appendChild(actionGroup)
    region.element.appendChild(element)
  }

  const renderAlerts = (snapshot: PlayCanvasWidgetViewModel): void => {
    updateRegion(alertsRegion, snapshot.alerts, () => {
      for (const alert of snapshot.alerts) renderAlert(alertsRegion, alert)
    })
    alertsElement.hidden = snapshot.alerts.length === 0
  }

  const focusDialog = (): void => {
    const dialog = dialogRegion.element.querySelector<HTMLElement>('[role="dialog"]')
    const initialFocus =
      dialog?.querySelector<HTMLElement>('input:not([disabled]):not([readonly])') ??
      dialog?.querySelector<HTMLElement>('button:not([disabled])')
    ;(initialFocus ?? dialog)?.focus({ preventScroll: true })
  }

  const renderDialogField = (region: Region, field: PlayCanvasWidgetDialogField): HTMLElement => {
    const wrapper = createElement(document, 'div', 'mmoomm-browser-ui__field')
    const label = resolvePlayCanvasWidgetText(field.label, locale)
    const labelElement = createElement(document, 'span', 'mmoomm-browser-ui__field-label')
    labelElement.textContent = label
    const component = new TextInput({ value: field.value })
    component.enabled = !field.disabled
    component.dom.classList.add('mmoomm-browser-ui__field-input')
    component.dom.setAttribute('data-mmoomm-field', String(region.focusIndex))
    region.controls.push(component)
    const input = component.dom.querySelector<HTMLInputElement>('input')
    if (!input) {
      component.destroy()
      region.controls.pop()
      return wrapper
    }
    input.type = field.type
    input.disabled = Boolean(field.disabled)
    input.setAttribute('aria-label', label)
    input.setAttribute('aria-invalid', String(Boolean(field.error)))
    input.autocomplete = 'off'
    registerFocusTarget(region, input)
    if (field.min !== undefined) input.min = String(field.min)
    if (field.step !== undefined) input.step = String(field.step)
    wrapper.append(labelElement, component.dom)

    if (field.helperText) {
      const helper = createElement(document, 'span', 'mmoomm-browser-ui__dialog-helper')
      helper.id = 'mmoomm-browser-ui-helper-' + region.name + '-' + region.focusIndex++
      helper.textContent = resolvePlayCanvasWidgetText(field.helperText, locale)
      input.setAttribute('aria-describedby', helper.id)
      wrapper.appendChild(helper)
    }

    listen(region, input, 'input', () => sendInput({ type: 'change-field', fieldId: field.id, value: input.value }))
    return wrapper
  }

  const renderDialogSection = (region: Region, section: PlayCanvasWidgetDialogSection): HTMLElement => {
    const element = createElement(document, 'section', 'mmoomm-browser-ui__dialog-section')
    if (section.title) {
      const title = createElement(document, 'h3', 'mmoomm-browser-ui__section-title')
      title.textContent = resolvePlayCanvasWidgetText(section.title, locale)
      element.appendChild(title)
    }
    if (section.description) {
      const description = createElement(document, 'p', 'mmoomm-browser-ui__dialog-description')
      description.textContent = resolvePlayCanvasWidgetText(section.description, locale)
      element.appendChild(description)
    }
    for (const row of section.rows ?? []) {
      const rowElement = createElement(document, 'dl', 'mmoomm-browser-ui__dialog-row')
      rowElement.setAttribute('data-tone', toneValue(row.tone))
      const term = createElement(document, 'dt')
      term.textContent = resolvePlayCanvasWidgetText(row.label, locale)
      const definition = createElement(document, 'dd')
      definition.textContent = resolvePlayCanvasWidgetText(row.value, locale)
      rowElement.append(term, definition)
      element.appendChild(rowElement)
    }
    if (section.progress) {
      const progressGroup = createElement(document, 'div', 'mmoomm-browser-ui__progress')
      const label = resolvePlayCanvasWidgetText(section.progress.label, locale)
      const progressLabel = createElement(document, 'span')
      progressLabel.textContent = label
      const progress = createElement(document, 'progress')
      const max = Math.max(0, section.progress.max)
      progress.max = max > 0 ? max : 1
      progress.value = Math.min(max, Math.max(0, section.progress.value))
      progress.setAttribute('aria-label', label)
      progressGroup.append(progressLabel, progress)
      element.appendChild(progressGroup)
    }
    for (const field of section.fields ?? []) element.appendChild(renderDialogField(region, field))
    if (section.actions?.length) {
      const actions = createElement(document, 'div', 'mmoomm-browser-ui__dialog-actions')
      for (const action of section.actions) {
        const label = resolvePlayCanvasWidgetText(action.label, locale)
        const button = addButton(region, actions, label, !action.disabled)
        listenButton(region, button, () => {
          if (!action.disabled) sendInput({ type: 'activate', actionId: action.id })
        })
      }
      element.appendChild(actions)
    }
    return element
  }

  const renderProduction = (snapshot: PlayCanvasWidgetViewModel): void => {
    const dialog = snapshot.dialogs.find((candidate) => candidate.id === 'production') ?? null
    const panels = snapshot.panels.filter((panel) => panel.id.startsWith('production-'))
    const content = dialog ? { dialog, panels } : null
    updateRegion(productionRegion, content, () => {
      if (!dialog) return
      const stepPanel = panels.find((panel) => panel.id === 'production-plan-steps')
      const edgePanel = panels.find((panel) => panel.id === 'production-plan-edges')
      const dependencyPanel = panels.find((panel) => panel.id === 'production-dependency-candidates')
      const facilityPanel = panels.filter((panel) => panel.id === 'production-facilities')
      const remainingPanels = panels.filter(
        (panel) =>
          !['production-facilities', 'production-plan-steps', 'production-plan-edges', 'production-dependency-candidates'].includes(
            panel.id
          )
      )
      renderChoicePanelContents(productionRegion, facilityPanel)
      if (stepPanel && stepPanel.choices.length > 0) {
        const graph = renderProductionGraphPanel({
          document,
          locale,
          label: stepPanel.label,
          ...(edgePanel ? { edgeLabel: edgePanel.label } : {}),
          description: {
            key: 'playcanvasCanvas.production.graphDescription',
            defaultValue: 'Arrows point from prerequisites to dependent steps. Select a node, then toggle prerequisites below.',
            localized: {
              en: 'Arrows point from prerequisites to dependent steps. Select a node, then toggle prerequisites below.',
              ru: 'Стрелки ведут от предшественников к зависимым шагам. Выберите узел, затем измените связи ниже.'
            }
          },
          nodes: stepPanel.choices,
          edges: edgePanel?.choices ?? [],
          createButton: (parent, label, pressed) => {
            const button = addButton(productionRegion, parent, label, true, pressed)
            return {
              element: button.element,
              listen: (listener: () => void) => listenProductionKeyboardButton(productionRegion, button, listener)
            }
          },
          onSelectNode: (stepId) => sendInput({ type: 'select', panelId: stepPanel.id, value: stepId })
        })
        productionRegion.element.appendChild(graph)
      }
      renderChoicePanelContents(productionRegion, remainingPanels)
      if (dependencyPanel?.choices.length) {
        const section = createElement(document, 'section', 'mmoomm-browser-ui__panel')
        section.setAttribute('aria-label', resolvePlayCanvasWidgetText(dependencyPanel.label, locale))
        const heading = createElement(document, 'h2', 'mmoomm-browser-ui__panel-title')
        heading.textContent = resolvePlayCanvasWidgetText(dependencyPanel.label, locale)
        section.appendChild(heading)
        if (dependencyPanel.selectedSummary) {
          const summary = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
          summary.textContent = resolvePlayCanvasWidgetText(dependencyPanel.selectedSummary, locale)
          section.appendChild(summary)
        }
        const choices = createElement(document, 'div', 'mmoomm-browser-ui__choices')
        for (const choice of dependencyPanel.choices) {
          const label = resolvePlayCanvasWidgetText(choice.label, locale)
          const button = addButton(productionRegion, choices, label, true, choice.pressed)
          button.element.classList.add('mmoomm-browser-ui__choice')
          listenProductionKeyboardButton(productionRegion, button, () =>
            sendInput({ type: 'select', panelId: dependencyPanel.id, value: choice.value })
          )
          if (choice.detail) {
            const detail = createElement(document, 'span', 'mmoomm-browser-ui__choice-detail')
            detail.textContent = resolvePlayCanvasWidgetText(choice.detail, locale)
            button.element.appendChild(detail)
          }
        }
        section.appendChild(choices)
        productionRegion.element.appendChild(section)
      }
      for (const section of dialog.sections) {
        const renderedSection = renderDialogSection(productionRegion, section)
        if (section.rows?.some((row) => row.id === 'production-command-error')) {
          const alert = renderedSection.querySelector<HTMLElement>('[data-tone="error"]')
          alert?.setAttribute('role', 'alert')
          alert?.setAttribute('aria-live', 'assertive')
        }
        productionRegion.element.appendChild(renderedSection)
      }
    })
  }

  const renderMissions = (snapshot: PlayCanvasWidgetViewModel): void => {
    const dialog = snapshot.dialogs.find((candidate) => candidate.id === 'missions') ?? null
    updateRegion(missionsRegion, dialog, () => {
      if (!dialog) return
      for (const section of dialog.sections) {
        missionsRegion.element.appendChild(renderDialogSection(missionsRegion, section))
      }
    })
  }

  const renderDialog = (region: Region, dialog: PlayCanvasWidgetDialogModel | null): void => {
    if (!dialog) return
    const overlay = createElement(document, 'div', 'mmoomm-browser-ui__dialog-backdrop')
    const element = createElement(document, 'section', 'mmoomm-browser-ui__dialog')
    const title = resolvePlayCanvasWidgetText(dialog.title, locale)
    element.setAttribute('role', 'dialog')
    element.setAttribute('aria-modal', 'true')
    element.setAttribute('aria-label', title)
    element.tabIndex = -1

    const header = createElement(document, 'div', 'mmoomm-browser-ui__dialog-header')
    const heading = createElement(document, 'h2', 'mmoomm-browser-ui__dialog-title')
    heading.textContent = title
    const close = addButton(
      region,
      header,
      dialog.closeLabel ? resolvePlayCanvasWidgetText(dialog.closeLabel, locale) : localizeUiText('close', locale),
      true
    )
    listenButton(region, close, closeDialog)
    header.insertBefore(heading, close.element)
    element.appendChild(header)

    const sections = createElement(document, 'div', 'mmoomm-browser-ui__dialog-sections')
    for (const section of dialog.sections) sections.appendChild(renderDialogSection(region, section))
    element.appendChild(sections)

    const onDialogKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return
      const focusable = Array.from(
        element.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]):not([readonly]), [tabindex]:not([tabindex="-1"])'
        )
      )
      if (focusable.length === 0) {
        event.preventDefault()
        element.focus({ preventScroll: true })
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }
    listen(region, element, 'keydown', onDialogKeyDown as EventListener)
    overlay.appendChild(element)
    region.element.appendChild(overlay)
  }

  const renderDialogRegion = (snapshot: PlayCanvasWidgetViewModel): void => {
    const activeDialog = snapshot.dialogs.find((dialog) => dialog.id === activeDialogId) ?? null
    updateRegion(dialogRegion, activeDialog, () => renderDialog(dialogRegion, activeDialog))
    dialogsElement.hidden = activeDialog === null
    if (activeDialog) {
      workspace.setAttribute('inert', '')
      workspace.setAttribute('aria-hidden', 'true')
    } else {
      workspace.removeAttribute('inert')
      workspace.removeAttribute('aria-hidden')
    }
  }

  function renderCurrentSnapshot(): boolean {
    if (disposed || !currentSnapshot) return false
    const snapshot = currentSnapshot
    if (activeDialogId && !snapshot.dialogs.some((dialog) => dialog.id === activeDialogId)) {
      activeDialogId = null
      const returnKey = dialogReturnFocusKey
      dialogReturnFocusKey = null
      renderDialogRegion(snapshot)
      focusRegionTarget(actionsRegion, returnKey)?.focus({ preventScroll: true })
      return true
    }

    fallback.hidden = true
    workspace.hidden = false
    statusSection.hidden = false

    statusMessage.textContent = resolvePlayCanvasWidgetText(snapshot.status.message, locale)
    statusMessage.setAttribute('data-tone', toneValue(snapshot.status.tone))
    statusMessage.setAttribute('role', snapshot.status.tone === 'error' ? 'alert' : 'status')
    participantCount.textContent = formatCount(
      snapshot.participantLabel ? resolvePlayCanvasWidgetText(snapshot.participantLabel, locale) : localizeUiText('players', locale),
      snapshot.participants.total
    )
    viewOnly.textContent = localizeUiText('viewOnly', locale)
    viewOnly.hidden = !snapshot.showViewOnly

    workspaceWindowManager.setWindowAvailable('overview', true)
    workspaceWindowManager.setWindowAvailable('controls', snapshot.actions.length > 0)
    workspaceWindowManager.setWindowAvailable('integrity', Boolean(options.shipIntegrityClient))
    workspaceWindowManager.setWindowAvailable(
      'systems',
      Boolean(options.shipOperationsClient) ||
        Boolean(options.pilotSkillsClient) ||
        snapshot.panels.some((panel) => !panel.id.startsWith('production-') && panel.choices.length > 0)
    )
    workspaceWindowManager.setWindowAvailable('telemetry', snapshot.hud.visible && snapshot.hud.items.length > 0)
    workspaceWindowManager.setWindowAvailable('communications', snapshot.alerts.length > 0 || Boolean(options.ringoClient))
    workspaceWindowManager.setWindowAvailable('navigation', Boolean(options.navigationClient))
    workspaceWindowManager.setWindowAvailable('exploration', Boolean(options.explorationClient))
    workspaceWindowManager.setWindowAvailable(
      'production',
      snapshot.dialogs.some((dialog) => dialog.id === 'production') ||
        Boolean(options.remoteFactoryClient) ||
        Boolean(options.structurePlacementClient)
    )
    workspaceWindowManager.setWindowAvailable(
      'missions',
      snapshot.dialogs.some((dialog) => dialog.id === 'missions') || Boolean(options.missionClient)
    )
    workspaceWindowManager.setWindowAvailable('logistics', Boolean(options.logisticsClient))
    workspaceWindowManager.setWindowAvailable('organization', Boolean(options.organizationClient))
    workspaceWindowManager.setWindowAvailable('market', Boolean(options.marketClient))
    workspaceWindowManager.setWindowAvailable('activity', Boolean(options.activityClient))

    renderActions(snapshot)
    renderPanels(snapshot)
    renderProduction(snapshot)
    renderMissions(snapshot)
    renderHud(snapshot)
    renderAlerts(snapshot)
    renderDialogRegion(snapshot)
    return true
  }

  const showSnapshot = (candidate: unknown): void => {
    if (!isPlayCanvasWidgetViewModel(candidate) || getSignature(candidate) === null) {
      renderUnavailable()
      return
    }
    currentSnapshot = candidate
    try {
      renderCurrentSnapshot()
    } catch {
      renderUnavailable()
    }
  }

  const onControllerUpdate = (): void => {
    if (disposed || !controller) return
    try {
      const snapshot = controller.getSnapshot()
      const realtimeStatus = snapshot.status.id
      if (
        (realtimeStatus === 'restored' && lastRealtimeStatus !== null && lastRealtimeStatus !== 'restored') ||
        (realtimeStatus === 'connected' && ['reconnecting', 'disconnected', 'failed_reconnect'].includes(lastRealtimeStatus ?? ''))
      ) {
        structurePlacementHandle?.refresh()
      }
      lastRealtimeStatus = realtimeStatus
      showSnapshot(snapshot)
    } catch {
      renderUnavailable()
    }
  }

  const onContainerKeyDown = (event: KeyboardEvent): void => {
    if (disposed || !controller || !currentSnapshot) return
    if (activeDialogId) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeDialog()
      }
      return
    }
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    if (target.closest('input, textarea, select, button, [contenteditable="true"], [role="dialog"]')) return
    const canvasTarget =
      target instanceof HTMLCanvasElement ||
      target.closest('canvas') !== null ||
      target === container ||
      target === root ||
      target.hasAttribute('data-game-surface')
    if (!canvasTarget) return

    const key = event.key.toLowerCase()
    const action = currentSnapshot.actions.find((candidate) => candidate.shortcut?.toLowerCase() === key)
    if (event.key !== 'Escape' && (!action || action.disabled)) return
    sendInput({ type: 'keyboard', key: event.key })
    event.preventDefault()
    event.stopPropagation()
  }

  container.addEventListener('keydown', onContainerKeyDown)
  cleanupRegistry.add(() => container.removeEventListener('keydown', onContainerKeyDown))

  const handle: MmoommBrowserUiHandle = {
    dispose: () => {
      if (disposed) return
      disposed = true
      cleanupRegistry.dispose()
      controller = null
      currentSnapshot = null
    }
  }

  if (!isPlayCanvasWidgetController(options.controller)) {
    renderUnavailable()
    return handle
  }

  controller = options.controller
  try {
    if (options.ringoClient) {
      try {
        ringoHandle = createMmoommRingoPanel({ container: ringoElement, client: options.ringoClient, locale })
        registerPanelHandle(ringoHandle, () => {
          ringoHandle = null
        })
      } catch {
        ringoElement.textContent = localizeUiText('ringoUnavailable', locale)
      }
    }
    if (options.explorationClient) {
      try {
        explorationHandle = createMmoommExplorationPanel({
          container: explorationElement,
          client: options.explorationClient,
          locale
        })
        registerPanelHandle(explorationHandle, () => {
          explorationHandle = null
        })
      } catch {
        explorationElement.textContent = localizeUiText('explorationScanUnavailable', locale)
      }
    }
    if (options.navigationClient) {
      try {
        navigationHandle = createMmoommNavigationPanel({
          container: navigationElement,
          client: options.navigationClient,
          locale
        })
        registerPanelHandle(navigationHandle, () => {
          navigationHandle = null
        })
      } catch {
        navigationElement.textContent = localizeUiText('navigationUnavailable', locale)
      }
    }
    if (options.shipOperationsClient) {
      try {
        shipOperationsHandle = createMmoommShipOperationsPanel({
          container: shipOperationsElement,
          client: options.shipOperationsClient,
          locale
        })
        registerPanelHandle(shipOperationsHandle, () => {
          shipOperationsHandle = null
        })
      } catch {
        shipOperationsElement.textContent = localizeUiText('unavailable', locale)
      }
    }
    if (options.pilotSkillsClient) {
      try {
        pilotSkillsHandle = createMmoommPilotSkillsPanel({
          container: pilotSkillsElement,
          client: options.pilotSkillsClient,
          locale
        })
        registerPanelHandle(pilotSkillsHandle, () => {
          pilotSkillsHandle = null
        })
      } catch {
        pilotSkillsElement.textContent = pilotSkillsText('unavailable', locale)
      }
    }
    if (options.shipIntegrityClient) {
      try {
        shipIntegrityHandle = createMmoommShipIntegrityPanel({
          container: shipIntegrityElement,
          client: options.shipIntegrityClient,
          locale
        })
        registerPanelHandle(shipIntegrityHandle, () => {
          shipIntegrityHandle = null
        })
        try {
          const eventSource = controller as PlayCanvasWidgetController & MmoommRuntimeEventSource
          const subscription = eventSource.subscribeMmoommRuntimeEvent?.('mmoomm_ship_integrity_updated', () =>
            shipIntegrityHandle?.refresh()
          )
          registerRuntimeSubscription(subscription)
        } catch {
          // The panel still supports manual and post-command refresh without the optional event bridge.
        }
      } catch {
        shipIntegrityElement.textContent = shipIntegrityText('unavailable', locale)
      }
    }
    if (options.remoteFactoryClient) {
      try {
        remoteFactoryHandle = createMmoommRemoteFactoryPanel({
          container: remoteFactoriesElement,
          client: options.remoteFactoryClient,
          locale
        })
        registerPanelHandle(remoteFactoryHandle, () => {
          remoteFactoryHandle = null
        })
      } catch {
        remoteFactoriesElement.textContent = localizeUiText('factoryUnavailable', locale)
      }
    }
    if (options.structurePlacementClient) {
      try {
        const eventSource = controller as PlayCanvasWidgetController & MmoommRuntimeEventSource
        structurePlacementHandle = createMmoommStructurePlacementPanel({
          container: structurePlacementElement,
          client: options.structurePlacementClient,
          locale,
          onSnapshot: (snapshot) => {
            eventSource.publishMmoommRuntimeEvent?.({
              type: 'mmoomm_structure_placements_snapshot',
              payload: snapshot
            })
          }
        })
        registerPanelHandle(structurePlacementHandle, () => {
          structurePlacementHandle = null
        })
        try {
          const subscription = eventSource.subscribeMmoommRuntimeEvent?.('mmoomm_structure_placement_updated', () =>
            structurePlacementHandle?.refresh()
          )
          registerRuntimeSubscription(subscription)
        } catch {
          // The panel still supports manual and post-command refresh without the optional event bridge.
        }
      } catch {
        structurePlacementElement.textContent = structurePlacementText('unavailable', locale)
      }
    }
    if (options.missionClient) {
      try {
        missionHandle = createMmoommMissionPanel({ container: missionPanelHost, client: options.missionClient, locale })
        registerPanelHandle(missionHandle, () => {
          missionHandle = null
        })
      } catch {
        missionPanelHost.textContent = localizeUiText('unavailable', locale)
      }
    }
    if (options.logisticsClient) {
      try {
        logisticsHandle = createMmoommLogisticsPanel({
          container: logisticsElement,
          client: options.logisticsClient,
          locale
        })
        registerPanelHandle(logisticsHandle, () => {
          logisticsHandle = null
        })
        try {
          const eventSource = controller as PlayCanvasWidgetController & MmoommRuntimeEventSource
          const subscription = eventSource.subscribeMmoommRuntimeEvent?.('mmoomm_logistics_shipment_updated', () =>
            logisticsHandle?.refresh()
          )
          registerRuntimeSubscription(subscription)
        } catch {
          // The panel still supports manual and post-command refresh without the optional event bridge.
        }
      } catch {
        logisticsElement.textContent = localizeUiText('logisticsUnavailable', locale)
      }
    }
    if (options.onboardingClient) {
      try {
        onboardingHandle = createMmoommOnboardingPanel({
          container: onboardingElement,
          client: options.onboardingClient,
          locale,
          ...(options.onSettingsApplied ? { onSettingsApplied: options.onSettingsApplied } : {})
        })
        registerPanelHandle(onboardingHandle, () => {
          onboardingHandle = null
        })
      } catch {
        onboardingElement.textContent = localizeUiText('onboardingUnavailable', locale)
      }
    }
    if (options.organizationClient) {
      try {
        organizationHandle = createMmoommOrganizationPanel({
          container: organizationElement,
          client: options.organizationClient,
          locale
        })
        registerPanelHandle(organizationHandle, () => {
          organizationHandle = null
        })
      } catch {
        organizationElement.textContent = localizeUiText('organizationUnavailable', locale)
      }
    }
    if (options.marketClient) {
      try {
        marketHandle = createMmoommMarketPanel({
          container: marketElement,
          client: options.marketClient,
          ...(options.organizationClient ? { organizationClient: options.organizationClient } : {}),
          locale
        })
        registerPanelHandle(marketHandle, () => {
          marketHandle = null
        })
      } catch {
        marketElement.textContent = localizeUiText('marketUnavailable', locale)
      }
    }
    if (options.activityClient) {
      try {
        const destinations: Record<MmoommActivityNavigationHint, WorkspaceWindowKey> = {
          missions: 'missions',
          navigation: 'navigation',
          exploration: 'exploration',
          logistics: 'logistics',
          production: 'production',
          remoteFactories: 'production',
          onboarding: 'overview',
          organization: 'organization',
          pilotSkills: 'systems',
          structures: 'production',
          shipIntegrity: 'integrity',
          shipOperations: 'systems'
        }
        activityHandle = createMmoommActivityPanel({
          container: activityElement,
          client: options.activityClient,
          locale,
          onNavigate: (hint) => {
            workspaceWindowManager.focusWindow(destinations[hint])
          }
        })
        registerPanelHandle(activityHandle, () => {
          activityHandle = null
        })
      } catch {
        activityElement.textContent = localizeUiText('unavailable', locale)
      }
    }
    showSnapshot(controller.getSnapshot())
    const cleanup = controller.subscribe(onControllerUpdate)
    if (typeof cleanup !== 'function') {
      cleanupRegistry.disposeResources()
      renderUnavailable()
    } else {
      unsubscribe = cleanup
      cleanupRegistry.add(() => {
        if (unsubscribe === cleanup) unsubscribe = null
        cleanup()
      })
      onControllerUpdate()
    }
  } catch {
    cleanupRegistry.disposeResources()
    renderUnavailable()
  }

  return handle
}
