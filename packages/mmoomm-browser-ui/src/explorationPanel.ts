import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'

export interface MmoommExplorationDiscovery {
  name: { en: string; ru: string }
  rewardExperience: number
  occurredAtMs: number
}

export type MmoommExplorationScanResult =
  | { status: 'discovered'; name: { en: string; ru: string }; rewardExperience: number }
  | { status: 'already_discovered' }
  | { status: 'no_signal' }
  | { status: 'control_required' }
  | { status: 'cooldown'; retryAfterMs: number }

export interface MmoommExplorationClient {
  scan(operationId: string): Promise<MmoommExplorationScanResult>
  loadJournal(operationId: string, limit: number): Promise<readonly MmoommExplorationDiscovery[]>
  createOperationId(): string
}

export interface MmoommExplorationPanelHandle {
  dispose(): void
}

const PAGE_SIZE = 100
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const localizedName = (name: { en: string; ru: string }, locale: MmoommBrowserUiLocale): string =>
  (locale === 'ru' ? name.ru : name.en).trim()

const formatOccurredAt = (value: number, locale: MmoommBrowserUiLocale): string => {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date)
  } catch {
    return ''
  }
}

const isScanResult = (value: unknown): value is MmoommExplorationScanResult => {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || !('status' in value)) return false
  const result = value as Record<string, unknown>
  if (result.status === 'discovered') {
    return (
      typeof result.rewardExperience === 'number' &&
      Number.isSafeInteger(result.rewardExperience) &&
      result.rewardExperience >= 0 &&
      typeof result.name === 'object' &&
      result.name !== null &&
      !Array.isArray(result.name) &&
      typeof (result.name as Record<string, unknown>).en === 'string' &&
      typeof (result.name as Record<string, unknown>).ru === 'string'
    )
  }
  if (result.status === 'cooldown')
    return typeof result.retryAfterMs === 'number' && Number.isSafeInteger(result.retryAfterMs) && result.retryAfterMs >= 0
  return result.status === 'already_discovered' || result.status === 'no_signal' || result.status === 'control_required'
}

const isJournal = (value: unknown): value is readonly MmoommExplorationDiscovery[] =>
  Array.isArray(value) &&
  value.length <= PAGE_SIZE &&
  value.every(
    (entry) =>
      typeof entry === 'object' &&
      entry !== null &&
      !Array.isArray(entry) &&
      typeof (entry as Record<string, unknown>).name === 'object' &&
      (entry as Record<string, unknown>).name !== null &&
      typeof ((entry as Record<string, unknown>).name as Record<string, unknown>).en === 'string' &&
      typeof ((entry as Record<string, unknown>).name as Record<string, unknown>).ru === 'string' &&
      typeof (entry as Record<string, unknown>).rewardExperience === 'number' &&
      Number.isSafeInteger((entry as Record<string, unknown>).rewardExperience) &&
      typeof (entry as Record<string, unknown>).occurredAtMs === 'number' &&
      Number.isSafeInteger((entry as Record<string, unknown>).occurredAtMs)
  )

export const createMmoommExplorationPanel = (options: {
  container: HTMLElement
  client: MmoommExplorationClient
  locale: MmoommBrowserUiLocale
}): MmoommExplorationPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__exploration')
  root.setAttribute('aria-label', localizeUiText('explorationTitle', locale))
  root.setAttribute('data-mmoomm-exploration', '')

  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__exploration-toolbar')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__exploration-title')
  title.textContent = localizeUiText('explorationTitle', locale)
  const scan = new Button({ text: localizeUiText('explorationScan', locale) })
  const scanElement = scan.dom as HTMLButtonElement
  scanElement.type = 'button'
  const refresh = new Button({ text: localizeUiText('explorationRefreshJournal', locale) })
  const refreshElement = refresh.dom as HTMLButtonElement
  refreshElement.type = 'button'
  toolbar.append(title, scanElement, refreshElement)

  const scanStatus = createElement(document, 'p', 'mmoomm-browser-ui__exploration-status')
  scanStatus.setAttribute('role', 'status')
  scanStatus.setAttribute('aria-live', 'polite')
  const journalStatus = createElement(document, 'p', 'mmoomm-browser-ui__exploration-status')
  journalStatus.setAttribute('role', 'status')
  journalStatus.setAttribute('aria-live', 'polite')
  const journalHeading = createElement(document, 'h4', 'mmoomm-browser-ui__exploration-heading')
  journalHeading.textContent = localizeUiText('explorationJournal', locale)
  const journal = createElement(document, 'ol', 'mmoomm-browser-ui__exploration-journal')
  journal.setAttribute('aria-label', localizeUiText('explorationJournal', locale))
  root.append(toolbar, scanStatus, journalStatus, journalHeading, journal)
  container.appendChild(root)

  let disposed = false
  let scanning = false
  let loadingJournal = false
  let journalRefreshQueued = false
  let journalLoadPromise: Promise<void> | null = null
  let pendingOperationId: string | null = null
  let entries: readonly MmoommExplorationDiscovery[] = []

  const setStatus = (element: HTMLElement, value: string, tone: 'default' | 'error' | 'success' = 'default') => {
    element.textContent = value
    element.dataset.tone = tone
  }

  const renderJournal = (): void => {
    journal.replaceChildren()
    for (const entry of entries) {
      const item = createElement(document, 'li', 'mmoomm-browser-ui__exploration-entry')
      const entryName = createElement(document, 'span', 'mmoomm-browser-ui__exploration-entry-name')
      entryName.textContent = localizedName(entry.name, locale)
      const details = createElement(document, 'span', 'mmoomm-browser-ui__exploration-entry-details')
      details.textContent =
        localizeUiText('explorationExperience', locale) +
        ': ' +
        String(entry.rewardExperience) +
        ' · ' +
        formatOccurredAt(entry.occurredAtMs, locale)
      item.append(entryName, details)
      journal.appendChild(item)
    }
    if (entries.length === 0 && !loadingJournal) {
      const empty = createElement(document, 'li', 'mmoomm-browser-ui__exploration-empty')
      empty.textContent = localizeUiText('explorationJournalEmpty', locale)
      journal.appendChild(empty)
    }
  }

  const loadJournal = (): Promise<void> => {
    if (disposed) return Promise.resolve()
    if (journalLoadPromise) {
      journalRefreshQueued = true
      return journalLoadPromise
    }

    const load = async (): Promise<void> => {
      loadingJournal = true
      refreshElement.disabled = true
      journalStatus.textContent = localizeUiText('explorationJournalLoading', locale)
      renderJournal()
      try {
        do {
          journalRefreshQueued = false
          try {
            const operationId = client.createOperationId()
            if (!UUID_V7_PATTERN.test(operationId)) throw new Error('invalid operation id')
            const result = await client.loadJournal(operationId, PAGE_SIZE)
            if (disposed) return
            if (!isJournal(result)) throw new Error('invalid journal')
            entries = result
            journalStatus.textContent = ''
            renderJournal()
          } catch {
            if (disposed) return
            setStatus(journalStatus, localizeUiText('explorationJournalUnavailable', locale), 'error')
          }
        } while (journalRefreshQueued && !disposed)
      } finally {
        loadingJournal = false
        if (!disposed) {
          refreshElement.disabled = false
          renderJournal()
        }
      }
    }

    const trackedLoad = load().finally(() => {
      if (journalLoadPromise !== trackedLoad) return
      journalLoadPromise = null
      if (journalRefreshQueued && !disposed) void loadJournal()
    })
    journalLoadPromise = trackedLoad
    return trackedLoad
  }

  const scanNearbySpace = async (): Promise<void> => {
    if (disposed || scanning) return
    scanning = true
    scanElement.disabled = true
    setStatus(scanStatus, localizeUiText('explorationScanning', locale))
    if (!pendingOperationId) {
      try {
        pendingOperationId = client.createOperationId()
      } catch {
        setStatus(scanStatus, localizeUiText('explorationScanUnavailable', locale), 'error')
        scanning = false
        scanElement.disabled = false
        return
      }
    }
    if (!UUID_V7_PATTERN.test(pendingOperationId)) {
      pendingOperationId = null
      setStatus(scanStatus, localizeUiText('explorationScanUnavailable', locale), 'error')
      scanning = false
      scanElement.disabled = false
      return
    }
    try {
      const result = await client.scan(pendingOperationId)
      if (disposed) return
      if (!isScanResult(result)) throw new Error('invalid scan result')
      pendingOperationId = null
      if (result.status === 'discovered') {
        setStatus(
          scanStatus,
          localizeUiText('explorationDiscovered', locale) +
            ' ' +
            localizedName(result.name, locale) +
            ' · ' +
            localizeUiText('explorationExperience', locale) +
            ': ' +
            String(result.rewardExperience),
          'success'
        )
        await loadJournal()
      } else if (result.status === 'already_discovered') {
        setStatus(scanStatus, localizeUiText('explorationAlreadyDiscovered', locale))
        await loadJournal()
      } else if (result.status === 'no_signal') {
        setStatus(scanStatus, localizeUiText('explorationNoSignal', locale))
      } else if (result.status === 'control_required') {
        setStatus(scanStatus, localizeUiText('explorationControlRequired', locale), 'error')
      } else {
        const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000))
        setStatus(scanStatus, localizeUiText('explorationCooldown', locale) + ' ' + String(seconds) + 's')
      }
    } catch {
      if (!disposed) setStatus(scanStatus, localizeUiText('explorationScanUnavailable', locale), 'error')
    } finally {
      scanning = false
      if (!disposed) scanElement.disabled = false
    }
  }

  const onScan = (): void => void scanNearbySpace()
  const onRefresh = (): void => void loadJournal()
  scanElement.addEventListener('click', onScan)
  refreshElement.addEventListener('click', onRefresh)
  renderJournal()
  void loadJournal()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      scanElement.removeEventListener('click', onScan)
      refreshElement.removeEventListener('click', onRefresh)
      scan.destroy()
      refresh.destroy()
      root.remove()
    }
  }
}
