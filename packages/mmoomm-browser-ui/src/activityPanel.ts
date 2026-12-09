import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import {
  MMOOMM_ACTIVITY_EVENT_TYPES,
  MMOOMM_ACTIVITY_FILTERS,
  MMOOMM_ACTIVITY_NAVIGATION_HINTS,
  type MmoommActivityFilter,
  type MmoommActivityNavigationHint,
  type MmoommBrowserActivityClient,
  type MmoommBrowserActivityItem
} from './activityContract.js'
import { activityDestinationCopyKey, activityEventCopyKey, activityFilterCopyKey, activityText } from './activityCopy.js'

export interface MmoommActivityPanelHandle {
  refresh(): Promise<void>
  dispose(): void
}

const PAGE_CURSOR_PATTERN = /^[A-Za-z0-9_-]{1,256}$/u
const MAX_TIMESTAMP_MS = 8_640_000_000_000_000

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const isActivityItem = (value: unknown): value is MmoommBrowserActivityItem => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const item = value as Record<string, unknown>
  return (
    Object.keys(item).length === 3 &&
    MMOOMM_ACTIVITY_EVENT_TYPES.includes(item.type as (typeof MMOOMM_ACTIVITY_EVENT_TYPES)[number]) &&
    typeof item.occurredAtMs === 'number' &&
    Number.isSafeInteger(item.occurredAtMs) &&
    item.occurredAtMs >= 0 &&
    item.occurredAtMs <= MAX_TIMESTAMP_MS &&
    MMOOMM_ACTIVITY_NAVIGATION_HINTS.includes(item.navigationHint as (typeof MMOOMM_ACTIVITY_NAVIGATION_HINTS)[number])
  )
}

const isActivityFilter = (value: string): value is MmoommActivityFilter => MMOOMM_ACTIVITY_FILTERS.includes(value as MmoommActivityFilter)

const formatOccurredAt = (timestamp: number, locale: MmoommBrowserUiLocale): string => {
  try {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(new Date(timestamp))
  } catch {
    return ''
  }
}

export const createMmoommActivityPanel = (options: {
  container: HTMLElement
  client: MmoommBrowserActivityClient
  locale: MmoommBrowserUiLocale
  onNavigate?: (hint: MmoommActivityNavigationHint) => void
}): MmoommActivityPanelHandle => {
  const { container, client, locale, onNavigate } = options
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__activity')
  root.dataset.mmoommActivity = ''
  root.setAttribute('aria-label', activityText('title', locale))

  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__activity-toolbar')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__activity-title')
  title.textContent = activityText('title', locale)
  const filterLabel = createElement(document, 'label', 'mmoomm-browser-ui__activity-filter-label')
  filterLabel.textContent = activityText('filter', locale)
  const filter = createElement(document, 'select', 'mmoomm-browser-ui__activity-filter')
  filter.dataset.activityFilter = ''
  filter.setAttribute('aria-label', activityText('filter', locale))
  for (const value of MMOOMM_ACTIVITY_FILTERS) {
    const option = createElement(document, 'option')
    option.value = value
    option.textContent = activityText(activityFilterCopyKey(value), locale)
    filter.appendChild(option)
  }
  filterLabel.appendChild(filter)

  const refresh = new Button({ text: activityText('refresh', locale) })
  const refreshElement = refresh.dom as HTMLButtonElement
  refreshElement.type = 'button'
  refreshElement.dataset.activityAction = 'refresh'
  const next = new Button({ text: activityText('nextPage', locale) })
  const nextElement = next.dom as HTMLButtonElement
  nextElement.type = 'button'
  nextElement.dataset.activityAction = 'next'
  const actions = createElement(document, 'div', 'mmoomm-browser-ui__activity-actions')
  actions.append(refreshElement, nextElement)
  toolbar.append(title, filterLabel, actions)

  const status = createElement(document, 'p', 'mmoomm-browser-ui__activity-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const empty = createElement(document, 'p', 'mmoomm-browser-ui__activity-empty')
  empty.textContent = activityText('empty', locale)
  const list = createElement(document, 'ol', 'mmoomm-browser-ui__activity-list')
  list.setAttribute('aria-label', activityText('title', locale))
  root.append(toolbar, status, empty, list)
  container.appendChild(root)

  let disposed = false
  let loading = false
  let loaded = false
  let filterValue: MmoommActivityFilter = 'all'
  let nextCursor: string | null = null
  let items: MmoommBrowserActivityItem[] = []
  let requestController: AbortController | null = null
  let requestSequence = 0
  const latestSignatures = new Map<MmoommActivityFilter, string>()
  const actionButtons: Button[] = []

  const destroyActionButtons = (): void => {
    for (const button of actionButtons.splice(0)) button.destroy()
  }

  const render = (): void => {
    if (disposed) return
    destroyActionButtons()
    list.replaceChildren()
    empty.hidden = loading || items.length > 0
    nextElement.disabled = loading || nextCursor === null
    refreshElement.disabled = loading

    for (const item of items) {
      const row = createElement(document, 'li', 'mmoomm-browser-ui__activity-item')
      const description = createElement(document, 'p', 'mmoomm-browser-ui__activity-event')
      description.textContent = activityText(activityEventCopyKey(item.type), locale)
      const timestamp = createElement(document, 'time', 'mmoomm-browser-ui__activity-time')
      const occurredAt = new Date(item.occurredAtMs)
      timestamp.dateTime = occurredAt.toISOString()
      timestamp.textContent = formatOccurredAt(item.occurredAtMs, locale)
      row.append(description, timestamp)

      if (onNavigate) {
        const navigationButton = new Button({
          text: `${activityText('open', locale)}: ${activityText(activityDestinationCopyKey(item.navigationHint), locale)}`
        })
        const navigationElement = navigationButton.dom as HTMLButtonElement
        navigationElement.type = 'button'
        navigationElement.dataset.activityNavigate = item.navigationHint
        navigationElement.addEventListener('click', () => {
          if (!disposed) onNavigate(item.navigationHint)
        })
        row.appendChild(navigationElement)
        actionButtons.push(navigationButton)
      } else {
        const hint = createElement(document, 'p', 'mmoomm-browser-ui__activity-hint')
        hint.textContent = `${activityText('open', locale)}: ${activityText(activityDestinationCopyKey(item.navigationHint), locale)}`
        row.appendChild(hint)
      }
      list.appendChild(row)
    }
  }

  const loadPage = async (reset: boolean, announceNew: boolean): Promise<void> => {
    if (disposed || (loading && !reset)) return
    if (reset) requestController?.abort()
    const currentFilter = filterValue
    const sequence = ++requestSequence
    const controller = new AbortController()
    requestController = controller
    loading = true
    status.dataset.tone = 'default'
    status.textContent = activityText('loading', locale)
    if (reset) {
      items = []
      nextCursor = null
    }
    render()

    try {
      const page = await client.listPage({
        filter: currentFilter,
        ...(!reset && nextCursor ? { cursor: nextCursor } : {}),
        signal: controller.signal
      })
      if (disposed || sequence !== requestSequence) return
      if (
        !Array.isArray(page.items) ||
        page.items.length > 25 ||
        !page.items.every(isActivityItem) ||
        (page.nextCursor !== null && (typeof page.nextCursor !== 'string' || !PAGE_CURSOR_PATTERN.test(page.nextCursor)))
      ) {
        throw new Error('MMOOMM_ACTIVITY_PAGE_INVALID')
      }

      const incoming = page.items as MmoommBrowserActivityItem[]
      const signature = incoming[0] ? `${incoming[0].type}:${incoming[0].occurredAtMs}` : ''
      const previousSignature = latestSignatures.get(currentFilter)
      const hasNewActivity =
        announceNew && loaded && signature.length > 0 && previousSignature !== undefined && signature !== previousSignature
      if (reset) items = incoming
      else items = [...items, ...incoming]
      nextCursor = page.nextCursor
      if (reset) latestSignatures.set(currentFilter, signature)
      loaded = true
      status.textContent = activityText(hasNewActivity ? 'newActivity' : 'ready', locale)
      status.dataset.tone = hasNewActivity ? 'success' : 'default'
    } catch {
      if (disposed || sequence !== requestSequence || controller.signal.aborted) return
      status.textContent = activityText('unavailable', locale)
      status.dataset.tone = 'error'
    } finally {
      if (sequence === requestSequence) {
        loading = false
        requestController = null
        render()
      }
    }
  }

  const handleFilterChange = (): void => {
    if (!isActivityFilter(filter.value)) {
      filter.value = filterValue
      return
    }
    filterValue = filter.value
    void loadPage(true, false)
  }
  const handleRefresh = (): void => void loadPage(true, true)
  const handleNextPage = (): void => void loadPage(false, false)
  filter.addEventListener('change', handleFilterChange)
  refreshElement.addEventListener('click', handleRefresh)
  nextElement.addEventListener('click', handleNextPage)
  void loadPage(true, false)

  return {
    refresh: () => loadPage(true, true),
    dispose() {
      if (disposed) return
      disposed = true
      requestSequence += 1
      requestController?.abort()
      requestController = null
      filter.removeEventListener('change', handleFilterChange)
      refreshElement.removeEventListener('click', handleRefresh)
      nextElement.removeEventListener('click', handleNextPage)
      destroyActionButtons()
      refresh.destroy()
      next.destroy()
      root.remove()
    }
  }
}
