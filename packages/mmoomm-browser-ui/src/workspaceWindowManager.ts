import { localizeUiText, type MmoommBrowserUiLocale } from './localization.js'
import { shipIntegrityText } from './shipIntegrityCopy.js'

const WINDOW_DEFINITIONS = [
  { key: 'overview', title: 'windowOverview', icon: 'overview' },
  { key: 'controls', title: 'controlsLabel', icon: 'controls' },
  { key: 'systems', title: 'windowSystems', icon: 'systems' },
  { key: 'integrity', title: 'windowSystems', icon: 'integrity' },
  { key: 'production', title: 'windowProduction', icon: 'production' },
  { key: 'missions', title: 'windowMissions', icon: 'missions' },
  { key: 'navigation', title: 'windowNavigation', icon: 'navigation' },
  { key: 'exploration', title: 'windowExploration', icon: 'exploration' },
  { key: 'telemetry', title: 'windowTelemetry', icon: 'telemetry' },
  { key: 'communications', title: 'windowCommunications', icon: 'communications' },
  { key: 'logistics', title: 'windowLogistics', icon: 'logistics' },
  { key: 'market', title: 'windowMarket', icon: 'market' },
  { key: 'organization', title: 'windowOrganization', icon: 'organization' },
  { key: 'activity', title: 'windowActivity', icon: 'activity' }
] as const

export type WorkspaceWindowKey = (typeof WINDOW_DEFINITIONS)[number]['key']

const workspaceWindowTitle = (key: WorkspaceWindowKey, locale: MmoommBrowserUiLocale): string => {
  if (key === 'integrity') return shipIntegrityText('title', locale)
  const titleKey = WINDOW_DEFINITIONS.find((window) => window.key === key)?.title ?? 'windowOverview'
  return localizeUiText(titleKey, locale)
}

interface WorkspaceWindowState {
  open: boolean
  minimized: boolean
  maximized: boolean
  x: number
  y: number
  width: number
  height: number
}

interface WorkspaceLayout {
  version: 1
  activeWindow: WorkspaceWindowKey
  order: WorkspaceWindowKey[]
  windows: Record<WorkspaceWindowKey, WorkspaceWindowState>
}

const LAYOUT_STORAGE_KEY = 'mmoomm-browser-ui-layout-v1'
const MAX_LAYOUT_CHARS = 2048

const DEFAULT_WINDOW_STATES: WorkspaceLayout['windows'] = {
  overview: { open: true, minimized: false, maximized: false, x: 0.02, y: 0.025, width: 0.29, height: 0.22 },
  controls: { open: true, minimized: false, maximized: false, x: 0.33, y: 0.025, width: 0.3, height: 0.27 },
  systems: { open: true, minimized: false, maximized: false, x: 0.02, y: 0.29, width: 0.38, height: 0.42 },
  integrity: { open: false, minimized: false, maximized: false, x: 0.02, y: 0.29, width: 0.34, height: 0.48 },
  production: { open: true, minimized: false, maximized: false, x: 0.68, y: 0.34, width: 0.3, height: 0.48 },
  missions: { open: false, minimized: false, maximized: false, x: 0.34, y: 0.28, width: 0.32, height: 0.5 },
  navigation: { open: true, minimized: false, maximized: false, x: 0.34, y: 0.29, width: 0.32, height: 0.48 },
  exploration: { open: false, minimized: false, maximized: false, x: 0.34, y: 0.29, width: 0.32, height: 0.48 },
  telemetry: { open: true, minimized: false, maximized: false, x: 0.42, y: 0.32, width: 0.25, height: 0.3 },
  communications: { open: true, minimized: false, maximized: false, x: 0.68, y: 0.025, width: 0.3, height: 0.29 },
  logistics: { open: false, minimized: false, maximized: false, x: 0.34, y: 0.28, width: 0.36, height: 0.56 },
  market: { open: false, minimized: false, maximized: false, x: 0.62, y: 0.32, width: 0.36, height: 0.56 },
  organization: { open: false, minimized: false, maximized: false, x: 0.32, y: 0.2, width: 0.42, height: 0.64 },
  activity: { open: false, minimized: false, maximized: false, x: 0.6, y: 0.24, width: 0.36, height: 0.58 }
}

const isWorkspaceWindowKey = (value: unknown): value is WorkspaceWindowKey =>
  typeof value === 'string' && WINDOW_DEFINITIONS.some((window) => window.key === value)

const isLayoutRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

const createDefaultWorkspaceLayout = (): WorkspaceLayout => ({
  version: 1,
  activeWindow: 'overview',
  order: WINDOW_DEFINITIONS.map((window) => window.key),
  windows: Object.fromEntries(WINDOW_DEFINITIONS.map(({ key }) => [key, { ...DEFAULT_WINDOW_STATES[key] }])) as WorkspaceLayout['windows']
})

const readWorkspaceLayout = (document: Document): WorkspaceLayout => {
  const fallback = createDefaultWorkspaceLayout()
  try {
    const storage = document.defaultView?.localStorage
    const serialized = storage?.getItem(LAYOUT_STORAGE_KEY)
    if (!serialized || serialized.length > MAX_LAYOUT_CHARS) return fallback
    const value: unknown = JSON.parse(serialized)
    if (!isLayoutRecord(value) || value.version !== 1 || !isLayoutRecord(value.windows)) return fallback

    const windows = {} as WorkspaceLayout['windows']
    for (const { key } of WINDOW_DEFINITIONS) {
      const saved = value.windows[key]
      const defaults = DEFAULT_WINDOW_STATES[key]
      const candidate = isLayoutRecord(saved) ? saved : {}
      const width =
        typeof candidate.width === 'number' && Number.isFinite(candidate.width) ? clamp(candidate.width, 0.2, 0.92) : defaults.width
      const height =
        typeof candidate.height === 'number' && Number.isFinite(candidate.height) ? clamp(candidate.height, 0.18, 0.92) : defaults.height
      windows[key] = {
        open: typeof candidate.open === 'boolean' ? candidate.open : defaults.open,
        minimized: typeof candidate.minimized === 'boolean' ? candidate.minimized : defaults.minimized,
        maximized: typeof candidate.maximized === 'boolean' ? candidate.maximized : defaults.maximized,
        x:
          typeof candidate.x === 'number' && Number.isFinite(candidate.x)
            ? clamp(candidate.x, 0, 1 - width)
            : clamp(defaults.x, 0, 1 - width),
        y:
          typeof candidate.y === 'number' && Number.isFinite(candidate.y)
            ? clamp(candidate.y, 0, 1 - height)
            : clamp(defaults.y, 0, 1 - height),
        width,
        height
      }
    }

    const requestedOrder = Array.isArray(value.order) ? value.order.filter(isWorkspaceWindowKey) : []
    const order = [...new Set(requestedOrder)]
    for (const { key } of WINDOW_DEFINITIONS) if (!order.includes(key)) order.push(key)
    const activeWindow = isWorkspaceWindowKey(value.activeWindow) ? value.activeWindow : 'overview'
    return { version: 1, activeWindow, order, windows }
  } catch {
    return fallback
  }
}

const persistWorkspaceLayout = (document: Document, layout: WorkspaceLayout): void => {
  try {
    const serialized = JSON.stringify(layout)
    if (serialized.length > MAX_LAYOUT_CHARS) return
    document.defaultView?.localStorage.setItem(LAYOUT_STORAGE_KEY, serialized)
  } catch {
    // Storage can be disabled by the host browser's privacy settings.
  }
}

const createWindowIcon = (document: Document, iconName: (typeof WINDOW_DEFINITIONS)[number]['icon']): SVGSVGElement => {
  const paths: Record<(typeof WINDOW_DEFINITIONS)[number]['icon'], string> = {
    overview: 'M3 12h4l3-8 4 16 3-8h4',
    controls: 'M4 7h6m4 0h6M4 17h3m4 0h9M10 4v6m1 4v6',
    systems: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    integrity: 'M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6zm-3 9 2 2 4-4',
    production: 'M4 5h16v14H4zM8 9h8M8 13h5M8 16h3',
    missions: 'M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z',
    navigation: 'M12 3l8 17-8-4-8 4zM12 3v13',
    exploration: 'M12 3l1.8 6.2L20 12l-6.2 2.8L12 21l-1.8-6.2L4 12l6.2-2.8zM19 3v4m-2-2h4',
    telemetry:
      'M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z',
    communications: 'M4 5h16v11h-9l-5 4zM7 9h10M7 12h7',
    logistics: 'M3 7h11v10H3zM14 10h4l3 3v4h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    market: 'M3 5h18v14H3zM3 9h18M8 5v4m8-4v4M7 13h3m4 0h3m-10 3h4m4 0h2',
    organization: 'M4 20v-2a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v2M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7-5h4m-2-2v4m-2 9h4m-2-2v4',
    activity: 'M3 12h4l2-7 4 14 2-7h6'
  }
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  icon.setAttribute('viewBox', '0 0 24 24')
  icon.setAttribute('aria-hidden', 'true')
  icon.setAttribute('focusable', 'false')
  icon.classList.add('mmoomm-browser-ui__rail-icon')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', paths[iconName])
  icon.appendChild(path)
  return icon
}

export interface WorkspaceWindowManagerOptions {
  document: Document
  locale: MmoommBrowserUiLocale
  root: HTMLElement
  railItems: HTMLElement
  stage: HTMLElement
  contentElements: Record<WorkspaceWindowKey, HTMLElement>
  availableWindows: Record<WorkspaceWindowKey, boolean>
  onWindowActivated?: (key: WorkspaceWindowKey) => void
}

export interface WorkspaceWindowManager {
  setWindowAvailable(key: WorkspaceWindowKey, available: boolean): void
  focusWindow(key: WorkspaceWindowKey): boolean
  dispose(): void
}

interface WindowRegion {
  element: HTMLElement
}

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const createRegion = (document: Document, name: string, parent: HTMLElement, className: string): WindowRegion => {
  const element = createElement(document, 'div', className)
  element.setAttribute('data-mmoomm-region', name)
  parent.appendChild(element)
  return { element }
}

export const createWorkspaceWindowManager = (options: WorkspaceWindowManagerOptions): WorkspaceWindowManager => {
  const { document, locale, root, railItems, stage, contentElements } = options
  const layout = readWorkspaceLayout(document)
  const listenerCleanups: Array<() => void> = []
  let disposed = false
  let pointerCleanup: (() => void) | null = null

  const finishPointerInteraction = (): void => {
    pointerCleanup?.()
    pointerCleanup = null
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    finishPointerInteraction()
    for (const cleanup of listenerCleanups.splice(0).reverse()) {
      try {
        cleanup()
      } catch {
        // Window cleanup must continue after a detached host event target.
      }
    }
  }

  const listen = (_region: WindowRegion, target: EventTarget, eventName: string, listener: EventListener): void => {
    target.addEventListener(eventName, listener)
    listenerCleanups.push(() => target.removeEventListener(eventName, listener))
  }

  try {
    const windowElements = {} as Record<
      WorkspaceWindowKey,
      {
        frame: HTMLElement
        header: HTMLElement
        title: HTMLHeadingElement
        body: HTMLElement
        railButton: HTMLButtonElement
        resizeHandle: HTMLButtonElement
      }
    >
    const railRegion = createRegion(document, 'rail', railItems, 'mmoomm-browser-ui__rail-region')

    const addChromeButton = (
      region: WindowRegion,
      parent: HTMLElement,
      label: string,
      glyph: string,
      actionName: string,
      action: () => void
    ): HTMLButtonElement => {
      const button = createElement(document, 'button', 'mmoomm-browser-ui__window-control')
      button.type = 'button'
      button.setAttribute('aria-label', label)
      button.setAttribute('data-mmoomm-window-action', actionName)
      button.textContent = glyph
      parent.appendChild(button)
      listen(region, button, 'click', action)
      return button
    }

    for (const definition of WINDOW_DEFINITIONS) {
      const { key } = definition
      const title = workspaceWindowTitle(key, locale)
      const railButton = createElement(document, 'button', 'mmoomm-browser-ui__rail-button')
      railButton.type = 'button'
      railButton.setAttribute('aria-label', title)
      railButton.setAttribute('aria-pressed', String(layout.windows[key].open))
      railButton.setAttribute('data-mmoomm-window-toggle', key)
      railButton.title = title
      railButton.appendChild(createWindowIcon(document, definition.icon))
      const hiddenLabel = createElement(document, 'span', 'mmoomm-browser-ui__visually-hidden')
      hiddenLabel.textContent = title
      railButton.appendChild(hiddenLabel)
      railRegion.element.appendChild(railButton)
      listen(railRegion, railButton, 'click', () => toggleWindow(key))

      const frame = createElement(document, 'section', 'mmoomm-browser-ui__window')
      frame.setAttribute('data-mmoomm-window', key)
      frame.setAttribute('aria-label', title)
      const header = createElement(document, 'header', 'mmoomm-browser-ui__window-header')
      header.setAttribute('data-mmoomm-drag-handle', '')
      const titleElement = createElement(document, 'h2', 'mmoomm-browser-ui__window-title')
      titleElement.textContent = title
      titleElement.tabIndex = 0
      titleElement.setAttribute('data-mmoomm-window-move', key)
      titleElement.setAttribute(
        'aria-keyshortcuts',
        'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight Alt+Shift+ArrowUp Alt+Shift+ArrowDown Alt+Shift+ArrowLeft Alt+Shift+ArrowRight'
      )
      const moveHint = createElement(document, 'span', 'mmoomm-browser-ui__visually-hidden')
      moveHint.id = 'mmoomm-window-keyboard-hint-' + key
      moveHint.textContent = localizeUiText('keyboardMoveHint', locale)
      titleElement.setAttribute('aria-describedby', moveHint.id)
      const controls = createElement(document, 'div', 'mmoomm-browser-ui__window-controls')
      header.append(titleElement, moveHint, controls)
      const chromeRegion = createRegion(document, 'window-' + key, controls, 'mmoomm-browser-ui__window-controls-region')
      addChromeButton(chromeRegion, chromeRegion.element, localizeUiText('minimizeWindow', locale) + ': ' + title, '−', 'minimize', () => {
        layout.windows[key].minimized = !layout.windows[key].minimized
        applyWorkspaceLayout(true)
      })
      addChromeButton(chromeRegion, chromeRegion.element, localizeUiText('maximizeWindow', locale) + ': ' + title, '□', 'maximize', () => {
        layout.windows[key].maximized = !layout.windows[key].maximized
        applyWorkspaceLayout(true)
      })
      addChromeButton(chromeRegion, chromeRegion.element, localizeUiText('closeWindow', locale) + ': ' + title, '×', 'close', () =>
        closeWindow(key)
      )

      const body = createElement(document, 'div', 'mmoomm-browser-ui__window-body')
      body.appendChild(contentElements[key])
      frame.append(header, body)
      const resizeHandle = createElement(document, 'button', 'mmoomm-browser-ui__window-resize')
      resizeHandle.type = 'button'
      resizeHandle.setAttribute('aria-label', localizeUiText('resizeWindow', locale) + ': ' + title)
      resizeHandle.setAttribute('aria-describedby', 'mmoomm-window-resize-hint-' + key)
      resizeHandle.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight')
      resizeHandle.setAttribute('data-mmoomm-window-resize', key)
      const resizeGlyph = createElement(document, 'span', 'mmoomm-browser-ui__resize-glyph')
      resizeGlyph.setAttribute('aria-hidden', 'true')
      resizeHandle.appendChild(resizeGlyph)
      frame.appendChild(resizeHandle)
      const resizeHint = createElement(document, 'span', 'mmoomm-browser-ui__visually-hidden')
      resizeHint.id = 'mmoomm-window-resize-hint-' + key
      resizeHint.textContent = localizeUiText('resizeKeyboardHint', locale)
      frame.appendChild(resizeHint)
      stage.appendChild(frame)
      windowElements[key] = { frame, header, title: titleElement, body, railButton, resizeHandle }
    }

    const availableWindows = options.availableWindows

    const applyWorkspaceLayout = (persist = false): void => {
      for (const key of layout.order) {
        const elements = windowElements[key]
        const state = layout.windows[key]
        const title = workspaceWindowTitle(key, locale)
        const visible = state.open && availableWindows[key]
        elements.frame.hidden = !visible
        elements.frame.setAttribute('aria-hidden', String(!visible))
        elements.frame.setAttribute('data-active', String(layout.activeWindow === key))
        elements.frame.setAttribute('data-minimized', String(state.minimized))
        elements.frame.style.left = state.x * 100 + '%'
        elements.frame.style.top = state.y * 100 + '%'
        elements.frame.style.width = state.width * 100 + '%'
        elements.frame.style.height = state.height * 100 + '%'
        elements.frame.style.zIndex = String(layout.order.indexOf(key) + 1)
        elements.frame.classList.toggle('mmoomm-browser-ui__window--maximized', state.maximized)
        elements.body.hidden = state.minimized
        elements.resizeHandle.hidden = state.maximized || !visible
        elements.railButton.setAttribute('aria-pressed', String(state.open))
        if (layout.activeWindow === key && state.open && availableWindows[key]) elements.railButton.setAttribute('aria-current', 'page')
        else elements.railButton.removeAttribute('aria-current')
        elements.railButton.disabled = !availableWindows[key]
        const railAction = !state.open ? 'openWindow' : root.dataset.layoutMode === 'single' ? 'selectWindow' : 'closeWindow'
        elements.railButton.title = localizeUiText(railAction, locale) + ': ' + title
        const minimizeButton = elements.frame.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="minimize"]')
        const maximizeButton = elements.frame.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="maximize"]')
        if (minimizeButton) {
          minimizeButton.setAttribute(
            'aria-label',
            localizeUiText(state.minimized ? 'restoreWindow' : 'minimizeWindow', locale) + ': ' + title
          )
          minimizeButton.textContent = state.minimized ? '+' : '−'
        }
        if (maximizeButton) {
          maximizeButton.setAttribute(
            'aria-label',
            localizeUiText(state.maximized ? 'restoreSize' : 'maximizeWindow', locale) + ': ' + title
          )
          maximizeButton.textContent = state.maximized ? '▣' : '□'
        }
      }
      if (persist) persistWorkspaceLayout(document, layout)
    }

    const activateWindow = (key: WorkspaceWindowKey, persist = true): void => {
      const activeChanged = layout.activeWindow !== key
      const changed = activeChanged || layout.order[layout.order.length - 1] !== key
      layout.activeWindow = key
      const currentIndex = layout.order.indexOf(key)
      if (currentIndex >= 0) layout.order.push(...layout.order.splice(currentIndex, 1))
      applyWorkspaceLayout(persist || changed)
      if (activeChanged) options.onWindowActivated?.(key)
    }

    const openWindow = (key: WorkspaceWindowKey): void => {
      layout.windows[key].open = true
      layout.windows[key].minimized = false
      activateWindow(key)
    }

    const closeWindow = (key: WorkspaceWindowKey): void => {
      const restoreRailFocus = windowElements[key].frame.contains(document.activeElement)
      const previousActiveWindow = layout.activeWindow
      layout.windows[key].open = false
      if (layout.activeWindow === key) {
        const next = layout.order.find((candidate) => candidate !== key && layout.windows[candidate].open && availableWindows[candidate])
        if (next) layout.activeWindow = next
      }
      applyWorkspaceLayout(true)
      if (layout.activeWindow !== previousActiveWindow) options.onWindowActivated?.(layout.activeWindow)
      if (restoreRailFocus) windowElements[key].railButton.focus({ preventScroll: true })
    }

    const toggleWindow = (key: WorkspaceWindowKey): void => {
      if (root.dataset.layoutMode === 'single') {
        openWindow(key)
        return
      }
      if (layout.windows[key].open) closeWindow(key)
      else openWindow(key)
    }

    const activateFirstAvailableWindow = (): void => {
      if (availableWindows[layout.activeWindow] && layout.windows[layout.activeWindow].open) return
      const next = layout.order.find((key) => availableWindows[key] && layout.windows[key].open)
      if (next) layout.activeWindow = next
      else if (!availableWindows[layout.activeWindow]) {
        const available = layout.order.find((key) => availableWindows[key])
        if (available) layout.activeWindow = available
      }
    }

    const setWindowAvailable = (key: WorkspaceWindowKey, available: boolean): void => {
      if (disposed) return
      if (availableWindows[key] === available) return
      availableWindows[key] = available
      activateFirstAvailableWindow()
      applyWorkspaceLayout()
    }

    const focusWindow = (key: WorkspaceWindowKey): boolean => {
      if (disposed || !availableWindows[key]) return false
      openWindow(key)
      return true
    }

    const moveWindow = (key: WorkspaceWindowKey, dx: number, dy: number): void => {
      const state = layout.windows[key]
      state.x = clamp(state.x + dx, 0, 1 - state.width)
      state.y = clamp(state.y + dy, 0, 1 - state.height)
      activateWindow(key)
    }

    const resizeWindow = (key: WorkspaceWindowKey, dw: number, dh: number): void => {
      const state = layout.windows[key]
      state.width = clamp(state.width + dw, 0.2, 0.92)
      state.height = clamp(state.height + dh, 0.18, 0.92)
      state.x = clamp(state.x, 0, 1 - state.width)
      state.y = clamp(state.y, 0, 1 - state.height)
      activateWindow(key)
    }

    const updateLayoutMode = (): void => {
      const width = document.defaultView?.innerWidth ?? stage.clientWidth
      const nextMode = width <= 672 ? 'single' : width <= 1024 ? 'docked' : 'floating'
      const changed = root.dataset.layoutMode !== nextMode
      root.setAttribute('data-layout-mode', nextMode)
      if (changed) {
        activateFirstAvailableWindow()
        applyWorkspaceLayout()
      }
    }

    const onWindowTitleKeyDown = (key: WorkspaceWindowKey, event: KeyboardEvent): void => {
      if (!event.altKey || root.dataset.layoutMode !== 'floating') return
      const movement: Record<string, [number, number]> = {
        ArrowLeft: [-0.035, 0],
        ArrowRight: [0.035, 0],
        ArrowUp: [0, -0.035],
        ArrowDown: [0, 0.035]
      }
      const delta = movement[event.key]
      if (!delta) return
      event.preventDefault()
      event.stopPropagation()
      if (event.shiftKey) {
        resizeWindow(key, delta[0], delta[1])
        return
      }
      moveWindow(key, delta[0], delta[1])
    }

    const beginWindowDrag = (key: WorkspaceWindowKey, event: PointerEvent): void => {
      if (event.button !== 0 || root.dataset.layoutMode !== 'floating') return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('button, input, select, textarea, a')) return
      const stageRect = stage.getBoundingClientRect()
      if (stageRect.width <= 0 || stageRect.height <= 0) return
      finishPointerInteraction()
      activateWindow(key)
      event.preventDefault()
      const captureTarget = event.currentTarget
      if (captureTarget instanceof HTMLElement && typeof captureTarget.setPointerCapture === 'function') {
        try {
          captureTarget.setPointerCapture(event.pointerId)
        } catch {
          // The pointer may have been cancelled before capture became available.
        }
      }
      const startX = event.clientX
      const startY = event.clientY
      const initial = { x: layout.windows[key].x, y: layout.windows[key].y }
      const onMove = (moveEvent: PointerEvent): void => {
        if (moveEvent.pointerId !== event.pointerId) return
        const state = layout.windows[key]
        state.x = clamp(initial.x + (moveEvent.clientX - startX) / stageRect.width, 0, 1 - state.width)
        state.y = clamp(initial.y + (moveEvent.clientY - startY) / stageRect.height, 0, 1 - state.height)
        windowElements[key].frame.style.left = state.x * 100 + '%'
        windowElements[key].frame.style.top = state.y * 100 + '%'
      }
      const onEnd = (endEvent: PointerEvent): void => {
        if (endEvent.pointerId !== event.pointerId) return
        finishPointerInteraction()
        persistWorkspaceLayout(document, layout)
      }
      const view = document.defaultView
      view?.addEventListener('pointermove', onMove)
      view?.addEventListener('pointerup', onEnd)
      view?.addEventListener('pointercancel', onEnd)
      pointerCleanup = () => {
        view?.removeEventListener('pointermove', onMove)
        view?.removeEventListener('pointerup', onEnd)
        view?.removeEventListener('pointercancel', onEnd)
      }
    }

    const beginWindowResize = (key: WorkspaceWindowKey, event: PointerEvent): void => {
      if (event.button !== 0 || root.dataset.layoutMode !== 'floating' || layout.windows[key].maximized) return
      const stageRect = stage.getBoundingClientRect()
      const frameRect = windowElements[key].frame.getBoundingClientRect()
      if (stageRect.width <= 0 || stageRect.height <= 0) return
      finishPointerInteraction()
      activateWindow(key)
      event.preventDefault()
      event.stopPropagation()
      const captureTarget = event.currentTarget
      if (captureTarget instanceof HTMLElement && typeof captureTarget.setPointerCapture === 'function') {
        try {
          captureTarget.setPointerCapture(event.pointerId)
        } catch {
          // The pointer may have been cancelled before capture became available.
        }
      }
      const startX = event.clientX
      const startY = event.clientY
      const initialWidth = frameRect.width > 0 ? frameRect.width / stageRect.width : layout.windows[key].width
      const initialHeight = frameRect.height > 0 ? frameRect.height / stageRect.height : layout.windows[key].height
      const onMove = (moveEvent: PointerEvent): void => {
        if (moveEvent.pointerId !== event.pointerId) return
        const state = layout.windows[key]
        state.width = clamp(initialWidth + (moveEvent.clientX - startX) / stageRect.width, 0.2, 0.92)
        state.height = clamp(initialHeight + (moveEvent.clientY - startY) / stageRect.height, 0.18, 0.92)
        state.x = clamp(state.x, 0, 1 - state.width)
        state.y = clamp(state.y, 0, 1 - state.height)
        windowElements[key].frame.style.width = state.width * 100 + '%'
        windowElements[key].frame.style.height = state.height * 100 + '%'
        windowElements[key].frame.style.left = state.x * 100 + '%'
        windowElements[key].frame.style.top = state.y * 100 + '%'
      }
      const onEnd = (endEvent: PointerEvent): void => {
        if (endEvent.pointerId !== event.pointerId) return
        finishPointerInteraction()
        persistWorkspaceLayout(document, layout)
      }
      const view = document.defaultView
      view?.addEventListener('pointermove', onMove)
      view?.addEventListener('pointerup', onEnd)
      view?.addEventListener('pointercancel', onEnd)
      pointerCleanup = () => {
        view?.removeEventListener('pointermove', onMove)
        view?.removeEventListener('pointerup', onEnd)
        view?.removeEventListener('pointercancel', onEnd)
      }
    }

    const railButtons = WINDOW_DEFINITIONS.map(({ key }) => windowElements[key].railButton)
    listen(railRegion, railRegion.element, 'keydown', ((event: KeyboardEvent) => {
      const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']
      if (!keys.includes(event.key)) return
      const enabledButtons = railButtons.filter((button) => !button.disabled)
      const current = enabledButtons.indexOf(document.activeElement as HTMLButtonElement)
      if (current < 0 || enabledButtons.length === 0) return
      const nextIndex =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
          ? enabledButtons.length - 1
          : (current + (event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1) + enabledButtons.length) % enabledButtons.length
      event.preventDefault()
      enabledButtons[nextIndex]?.focus()
    }) as EventListener)

    for (const { key } of WINDOW_DEFINITIONS) {
      const elements = windowElements[key]
      listen(railRegion, elements.title, 'keydown', ((event: KeyboardEvent) => onWindowTitleKeyDown(key, event)) as EventListener)
      listen(railRegion, elements.header, 'pointerdown', ((event: PointerEvent) => beginWindowDrag(key, event)) as EventListener)
      listen(railRegion, elements.frame, 'pointerdown', (() => activateWindow(key)) as EventListener)
      listen(railRegion, elements.frame, 'focusin', (() => activateWindow(key, false)) as EventListener)
      listen(railRegion, elements.resizeHandle, 'pointerdown', ((event: PointerEvent) => beginWindowResize(key, event)) as EventListener)
      listen(railRegion, elements.resizeHandle, 'keydown', ((event: KeyboardEvent) => {
        const delta =
          event.key === 'ArrowRight' || event.key === 'ArrowDown'
            ? 0.035
            : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
            ? -0.035
            : 0
        if (!delta || root.dataset.layoutMode !== 'floating') return
        event.preventDefault()
        event.stopPropagation()
        resizeWindow(
          key,
          event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? delta : 0,
          event.key === 'ArrowUp' || event.key === 'ArrowDown' ? delta : 0
        )
      }) as EventListener)
    }

    const viewport = document.defaultView
    const onViewportResize = (): void => {
      updateLayoutMode()
    }
    if (viewport) listen(railRegion, viewport, 'resize', onViewportResize as EventListener)
    listen(railRegion, root, 'pointerdown', ((event: PointerEvent) => {
      const target = event.target
      const frame = target instanceof HTMLElement ? target.closest<HTMLElement>('[data-mmoomm-window]') : null
      const key = frame?.getAttribute('data-mmoomm-window')
      if (isWorkspaceWindowKey(key)) activateWindow(key)
    }) as EventListener)

    updateLayoutMode()
    applyWorkspaceLayout()

    return { setWindowAvailable, focusWindow, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
