import { Button } from '@playcanvas/pcui'
import type {
  MmoommGateTravelCommandResult,
  MmoommNavigationActiveTransfer as NavigationActiveTransferContract,
  MmoommNavigationGate as NavigationGateContract,
  MmoommNavigationSnapshot as NavigationSnapshotContract,
  MmoommNavigationWorld as NavigationWorldContract
} from '@teknokomo/mmoomm-contracts'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'

export type MmoommNavigationWorld = NavigationWorldContract
export type MmoommNavigationGate = NavigationGateContract
export type MmoommNavigationActiveTransfer = NavigationActiveTransferContract
export type MmoommNavigationSnapshot = NavigationSnapshotContract
export type MmoommNavigationTransferResult = MmoommGateTravelCommandResult

export interface MmoommNavigationClient {
  snapshot(operationId: string): Promise<MmoommNavigationSnapshot>
  reserve(input: { operationId: string; sourceGateId: string; destinationGateId: string }): Promise<MmoommNavigationTransferResult>
  commit(input: { operationId: string; transferId: string }): Promise<MmoommNavigationTransferResult>
  recover(input: { operationId: string; transferId: string }): Promise<MmoommNavigationTransferResult>
  arrive(input: { operationId: string; transferId: string }): Promise<MmoommNavigationTransferResult>
  cancel(input: { operationId: string; transferId: string }): Promise<MmoommNavigationTransferResult>
  createOperationId(): string
}

export interface MmoommNavigationPanelHandle {
  dispose(): void
}

type TravelStep = 'reserve' | 'commit' | 'recover' | 'arrive' | 'cancel'
type PanelPhase = 'loading' | 'ready' | 'travelling' | 'recovery' | 'arrived' | 'error'

interface PendingTransfer {
  transferId: string
  sourceGateId: string
  destinationGateId: string
  step: TravelStep
  operationId: string
  status: MmoommNavigationTransferResult['status'] | null
}

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const localizedName = (name: { en: string; ru: string }, locale: MmoommBrowserUiLocale): string =>
  (locale === 'ru' ? name.ru : name.en).trim()

const formatDistance = (value: number, locale: MmoommBrowserUiLocale): string => {
  try {
    return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 2 }).format(value)
  } catch {
    return String(value)
  }
}

const readErrorCode = (error: unknown): string | null => {
  if (typeof error !== 'object' || error === null || Array.isArray(error)) return null
  const value = error as Record<string, unknown>
  if (typeof value.code === 'string') return value.code
  if (typeof value.error === 'object' && value.error !== null && !Array.isArray(value.error)) {
    const code = (value.error as Record<string, unknown>).code
    if (typeof code === 'string') return code
  }
  return null
}

export const createMmoommNavigationPanel = (options: {
  container: HTMLElement
  client: MmoommNavigationClient
  locale: MmoommBrowserUiLocale
}): MmoommNavigationPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__navigation')
  root.setAttribute('aria-label', localizeUiText('navigationTitle', locale))
  root.setAttribute('data-mmoomm-navigation', '')

  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__navigation-toolbar')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__navigation-title')
  title.textContent = localizeUiText('navigationTitle', locale)
  const refresh = new Button({ text: localizeUiText('navigationRefresh', locale) })
  const refreshElement = refresh.dom as HTMLButtonElement
  refreshElement.type = 'button'
  refreshElement.setAttribute('aria-label', localizeUiText('navigationRefresh', locale))
  toolbar.append(title, refreshElement)

  const status = createElement(document, 'p', 'mmoomm-browser-ui__navigation-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const currentWorld = createElement(document, 'p', 'mmoomm-browser-ui__navigation-current')
  const worldHeading = createElement(document, 'h4', 'mmoomm-browser-ui__navigation-heading')
  worldHeading.textContent = localizeUiText('navigationWorlds', locale)
  const worlds = createElement(document, 'ul', 'mmoomm-browser-ui__navigation-worlds')
  const gateHeading = createElement(document, 'h4', 'mmoomm-browser-ui__navigation-heading')
  gateHeading.textContent = localizeUiText('navigationGates', locale)
  const gates = createElement(document, 'div', 'mmoomm-browser-ui__navigation-gates')
  gates.setAttribute('role', 'list')
  const actions = createElement(document, 'div', 'mmoomm-browser-ui__navigation-actions')
  const travel = new Button({ text: localizeUiText('navigationTravel', locale) })
  const travelElement = travel.dom as HTMLButtonElement
  travelElement.type = 'button'
  const recover = new Button({ text: localizeUiText('navigationContinue', locale) })
  const recoverElement = recover.dom as HTMLButtonElement
  recoverElement.type = 'button'
  const cancel = new Button({ text: localizeUiText('navigationCancel', locale) })
  const cancelElement = cancel.dom as HTMLButtonElement
  cancelElement.type = 'button'
  actions.append(travelElement, recoverElement, cancelElement)
  root.append(toolbar, status, currentWorld, worldHeading, worlds, gateHeading, gates, actions)
  container.appendChild(root)

  let disposed = false
  let loading = false
  let busy = false
  let phase: PanelPhase = 'loading'
  let snapshot: MmoommNavigationSnapshot | null = null
  let selectedGateId: string | null = null
  let pending: PendingTransfer | null = null
  let statusOverride: string | null = null
  let sessionRetryCount = 0
  let sessionRetryTimer: number | null = null
  const gateButtons: Array<{ button: Button; element: HTMLButtonElement; onClick: () => void }> = []

  const localizedStatus = (key: Parameters<typeof localizeUiText>[0]): void => {
    status.textContent = localizeUiText(key, locale)
    status.dataset.tone = key === 'navigationUnavailable' || key === 'navigationOutOfRange' ? 'error' : 'default'
  }

  const selectedGate = (): MmoommNavigationGate | null => {
    if (!snapshot || snapshot.status !== 'ready' || !selectedGateId) return null
    return snapshot.gates.find((gate) => gate.id === selectedGateId) ?? null
  }

  const destroyGateButtons = (): void => {
    for (const item of gateButtons.splice(0).reverse()) {
      item.element.removeEventListener('click', item.onClick)
      item.button.destroy()
    }
  }

  const render = (): void => {
    if (disposed) return
    destroyGateButtons()
    worlds.replaceChildren()
    gates.replaceChildren()

    if (snapshot?.status === 'ship_required') {
      currentWorld.textContent = localizeUiText('navigationShipRequired', locale)
      for (const world of snapshot.worlds) {
        const item = createElement(document, 'li', 'mmoomm-browser-ui__navigation-world')
        item.textContent = localizedName(world.name, locale)
        worlds.appendChild(item)
      }
    } else if (snapshot) {
      currentWorld.textContent =
        localizeUiText('navigationCurrentWorld', locale) +
        ': ' +
        localizedName(snapshot.currentWorld.name, locale) +
        ' · ' +
        localizedName(snapshot.shipName, locale)
      for (const world of snapshot.worlds) {
        const item = createElement(document, 'li', 'mmoomm-browser-ui__navigation-world')
        item.textContent = localizedName(world.name, locale) + (world.isCurrent ? ' · ' + localizeUiText('navigationHere', locale) : '')
        worlds.appendChild(item)
      }
      if (snapshot.status === 'ready') {
        for (const gate of snapshot.gates) {
          const item = createElement(document, 'div', 'mmoomm-browser-ui__navigation-gate')
          item.setAttribute('role', 'listitem')
          const button = new Button({ text: localizedName(gate.destinationWorldName, locale) })
          const buttonElement = button.dom as HTMLButtonElement
          buttonElement.type = 'button'
          buttonElement.setAttribute('aria-pressed', String(selectedGateId === gate.id))
          buttonElement.setAttribute(
            'aria-label',
            localizeUiText('navigationChooseGate', locale) + ': ' + localizedName(gate.destinationWorldName, locale)
          )
          const detail = createElement(document, 'span', 'mmoomm-browser-ui__navigation-gate-detail')
          detail.textContent =
            localizedName(gate.name, locale) +
            ' · ' +
            localizeUiText('navigationDistance', locale) +
            ': ' +
            formatDistance(gate.distance, locale) +
            ' / ' +
            formatDistance(gate.interactionRange, locale) +
            (gate.inRange ? ' · ' + localizeUiText('navigationInRange', locale) : ' · ' + localizeUiText('navigationOutOfRange', locale))
          const onSelectGate = (): void => {
            if (busy || pending) return
            selectedGateId = gate.id
            statusOverride = null
            render()
          }
          buttonElement.addEventListener('click', onSelectGate)
          item.append(buttonElement, detail)
          gates.appendChild(item)
          gateButtons.push({ button, element: buttonElement, onClick: onSelectGate })
        }
        if (snapshot.gates.length === 0) {
          const empty = createElement(document, 'p', 'mmoomm-browser-ui__navigation-empty')
          empty.textContent = localizeUiText('navigationNoGates', locale)
          gates.appendChild(empty)
        }
      }
    } else {
      currentWorld.textContent = ''
    }

    refreshElement.disabled = loading || busy
    const gate = selectedGate()
    travelElement.disabled =
      loading ||
      busy ||
      Boolean(pending) ||
      snapshot?.status !== 'ready' ||
      !snapshot.hasPilotControl ||
      !gate ||
      !gate.inRange ||
      snapshot.activeTransfer !== null
    recoverElement.hidden = !pending
    recoverElement.disabled = loading || busy || !pending
    cancelElement.hidden = !pending || pending.status !== 'reserved'
    cancelElement.disabled = loading || busy || !pending || pending.status !== 'reserved'

    if (statusOverride) status.textContent = statusOverride
    else if (phase === 'loading') localizedStatus('navigationLoading')
    else if (phase === 'travelling') localizedStatus('navigationTravelling')
    else if (phase === 'recovery') localizedStatus('navigationRecovery')
    else if (phase === 'arrived') localizedStatus('navigationArrived')
    else if (phase === 'error') localizedStatus('navigationUnavailable')
    else if (snapshot?.status === 'ship_required') localizedStatus('navigationShipRequired')
    else if (snapshot?.status === 'session_unavailable') localizedStatus('navigationSessionUnavailable')
    else if (snapshot && !snapshot.hasPilotControl) localizedStatus('navigationControlRequired')
    else if (!snapshot) localizedStatus('navigationUnavailable')
    else if (pending?.status === 'reserved') localizedStatus('navigationReserved')
    else if (!gate) localizedStatus('navigationChooseDestination')
    else if (!gate.inRange) localizedStatus('navigationOutOfRange')
    else localizedStatus('navigationReady')
  }

  const refreshSnapshot = async (): Promise<void> => {
    if (disposed || loading) return
    loading = true
    if (!pending && phase !== 'arrived') phase = 'loading'
    statusOverride = null
    render()
    try {
      const operationId = client.createOperationId()
      if (!UUID_V7_PATTERN.test(operationId)) throw new Error('invalid operation id')
      const result = await client.snapshot(operationId)
      if (disposed) return
      snapshot = result
      if (result.status === 'ready' || result.status === 'session_unavailable') {
        if (result.status === 'ready') sessionRetryCount = 0
        if (result.activeTransfer && !pending) {
          pending = {
            transferId: result.activeTransfer.id,
            sourceGateId: result.activeTransfer.sourceGateId,
            destinationGateId: result.activeTransfer.destinationGateId,
            step: result.activeTransfer.status === 'reserved' ? 'commit' : 'recover',
            operationId: client.createOperationId(),
            status: result.activeTransfer.status
          }
          phase = 'recovery'
        } else if (result.activeTransfer && pending) {
          if (result.activeTransfer.id !== pending.transferId) {
            phase = 'recovery'
            statusOverride = localizeUiText('navigationRouteChanged', locale)
          } else if (
            (result.activeTransfer.status === 'committed' || result.activeTransfer.status === 'recovering') &&
            (pending.step === 'reserve' || pending.step === 'commit')
          ) {
            pending = {
              ...pending,
              step: 'recover',
              operationId: client.createOperationId(),
              status: result.activeTransfer.status
            }
            phase = 'recovery'
          } else {
            pending = { ...pending, status: result.activeTransfer.status }
          }
        }
        if (selectedGateId && result.status === 'ready' && !result.gates.some((candidate) => candidate.id === selectedGateId)) {
          selectedGateId = null
        }
      } else if (result.status === 'ship_required') {
        selectedGateId = null
      }
      if (!pending && phase !== 'arrived') phase = 'ready'
    } catch {
      if (!disposed) {
        phase = pending ? 'recovery' : 'error'
        statusOverride = localizeUiText('navigationUnavailable', locale)
      }
    } finally {
      loading = false
      render()
      if (!disposed && snapshot?.status === 'session_unavailable' && sessionRetryCount < 6 && sessionRetryTimer === null) {
        sessionRetryCount += 1
        sessionRetryTimer =
          document.defaultView?.setTimeout(() => {
            sessionRetryTimer = null
            void refreshSnapshot()
          }, 2_500) ?? null
      }
    }
  }

  const setNextStep = (step: TravelStep, transferId: string, statusValue: PendingTransfer['status']): void => {
    const operationId = step === 'reserve' ? transferId : client.createOperationId()
    if (!UUID_V7_PATTERN.test(operationId)) throw new Error('invalid operation id')
    if (!pending) throw new Error('missing pending transfer')
    pending = { ...pending, transferId, step, operationId, status: statusValue }
  }

  const validateTransferResult = (result: MmoommNavigationTransferResult, expected: PendingTransfer): void => {
    if (
      result.transferId !== expected.transferId ||
      (result.sourceGateId !== undefined && result.sourceGateId !== expected.sourceGateId) ||
      (result.destinationGateId !== undefined && result.destinationGateId !== expected.destinationGateId)
    ) {
      throw new Error('navigation transfer response mismatch')
    }
  }

  const runPendingStep = async (): Promise<void> => {
    if (disposed || busy || !pending) return
    busy = true
    statusOverride = null
    phase = pending.step === 'reserve' ? 'travelling' : 'recovery'
    render()
    try {
      while (pending && !disposed) {
        const current = { ...pending }
        let result: MmoommNavigationTransferResult
        if (current.step === 'reserve') {
          result = await client.reserve({
            operationId: current.operationId,
            sourceGateId: current.sourceGateId,
            destinationGateId: current.destinationGateId
          })
        } else if (current.step === 'commit') {
          result = await client.commit({ operationId: current.operationId, transferId: current.transferId })
        } else if (current.step === 'recover') {
          result = await client.recover({ operationId: current.operationId, transferId: current.transferId })
        } else if (current.step === 'arrive') {
          result = await client.arrive({ operationId: current.operationId, transferId: current.transferId })
        } else {
          result = await client.cancel({ operationId: current.operationId, transferId: current.transferId })
        }
        if (disposed) return
        validateTransferResult(result, current)

        if (result.status === 'arrived') {
          pending = null
          phase = 'arrived'
          selectedGateId = null
          await refreshSnapshot()
          return
        }
        if (result.status === 'cancelled') {
          pending = null
          phase = 'ready'
          await refreshSnapshot()
          return
        }

        if (current.step === 'reserve') {
          if (result.status !== 'reserved') throw new Error('unexpected reservation state')
          setNextStep('commit', current.transferId, 'reserved')
        } else if (current.step === 'commit') {
          if (result.status !== 'committed' && result.status !== 'recovering') throw new Error('unexpected commit state')
          setNextStep(result.status === 'recovering' ? 'recover' : 'arrive', current.transferId, result.status)
        } else if (current.step === 'recover') {
          if (result.status !== 'recovering' && result.status !== 'committed') throw new Error('unexpected recovery state')
          setNextStep('arrive', current.transferId, result.status)
        } else {
          throw new Error('unexpected gate transfer state')
        }
      }
    } catch (error) {
      if (disposed) return
      phase = 'recovery'
      const code = readErrorCode(error)
      statusOverride = localizeUiText(code === 'RUNTIME_COMMAND_CONFLICT' ? 'navigationRouteChanged' : 'navigationUnavailable', locale)
    } finally {
      busy = false
      render()
    }
  }

  const startTravel = (): void => {
    const gate = selectedGate()
    if (disposed || busy || pending || !gate || !gate.inRange || snapshot?.status !== 'ready') return
    try {
      const operationId = client.createOperationId()
      if (!UUID_V7_PATTERN.test(operationId)) throw new Error('invalid operation id')
      pending = {
        transferId: operationId,
        sourceGateId: gate.id,
        destinationGateId: gate.destinationGateId,
        step: 'reserve',
        operationId,
        status: null
      }
      void runPendingStep()
    } catch {
      phase = 'error'
      statusOverride = localizeUiText('navigationUnavailable', locale)
      render()
    }
  }

  const onRefresh = (): void => {
    sessionRetryCount = 0
    if (sessionRetryTimer !== null) document.defaultView?.clearTimeout(sessionRetryTimer)
    sessionRetryTimer = null
    void refreshSnapshot()
  }
  const onTravel = (): void => startTravel()
  const onRecover = (): void => void runPendingStep()
  const onCancel = (): void => {
    if (!pending || pending.status !== 'reserved' || busy) return
    try {
      setNextStep('cancel', pending.transferId, 'reserved')
      void runPendingStep()
    } catch {
      phase = 'recovery'
      statusOverride = localizeUiText('navigationUnavailable', locale)
      render()
    }
  }

  refreshElement.addEventListener('click', onRefresh)
  travelElement.addEventListener('click', onTravel)
  recoverElement.addEventListener('click', onRecover)
  cancelElement.addEventListener('click', onCancel)
  render()
  void refreshSnapshot()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      if (sessionRetryTimer !== null) document.defaultView?.clearTimeout(sessionRetryTimer)
      sessionRetryTimer = null
      refreshElement.removeEventListener('click', onRefresh)
      travelElement.removeEventListener('click', onTravel)
      recoverElement.removeEventListener('click', onRecover)
      cancelElement.removeEventListener('click', onCancel)
      refresh.destroy()
      travel.destroy()
      recover.destroy()
      cancel.destroy()
      destroyGateButtons()
      root.remove()
    }
  }
}
