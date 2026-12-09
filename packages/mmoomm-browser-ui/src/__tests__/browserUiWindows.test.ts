import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanupBrowserUi, createContainer, createController, findButton, handles, mount } from './browserUiTestFixtures.js'
import type { MmoommBrowserActivityClient } from '../activityContract.js'

afterEach(cleanupBrowserUi)

describe('MMOOMM browser UI artifact', () => {
  it('opens, closes, minimizes, restores, and maximizes individual workspace windows', () => {
    const container = createContainer()
    mount({ container, controller: createController().controller })
    const controlsWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="controls"]')
    if (!controlsWindow) throw new Error('The controls window was not rendered.')
    const railToggle = findButton(container, 'Game controls')

    controlsWindow.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="close"]')?.click()
    expect(controlsWindow.hidden).toBe(true)
    expect(railToggle.getAttribute('aria-pressed')).toBe('false')

    railToggle.click()
    expect(controlsWindow.hidden).toBe(false)
    expect(railToggle.getAttribute('aria-pressed')).toBe('true')

    const minimize = controlsWindow.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="minimize"]')
    if (!minimize) throw new Error('The controls window has no minimize control.')
    minimize.click()
    expect(controlsWindow.querySelector('.mmoomm-browser-ui__window-body')?.hidden).toBe(true)
    expect(minimize.getAttribute('aria-label')).toContain('Restore window')
    minimize.click()
    expect(controlsWindow.querySelector('.mmoomm-browser-ui__window-body')?.hidden).toBe(false)

    controlsWindow.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="maximize"]')?.click()
    expect(controlsWindow.classList.contains('mmoomm-browser-ui__window--maximized')).toBe(true)
    controlsWindow.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="maximize"]')?.click()
    expect(controlsWindow.classList.contains('mmoomm-browser-ui__window--maximized')).toBe(false)
  })

  it('supports keyboard rail navigation and switches the active window in single-pane mode', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
    window.dispatchEvent(new Event('resize'))
    const container = createContainer()
    mount({ container, controller: createController().controller })
    expect(container.querySelector('.mmoomm-browser-ui')?.getAttribute('data-layout-mode')).toBe('single')

    const missionButton = findButton(container, 'Mission status')
    missionButton.focus()
    missionButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    expect(document.activeElement).toBe(findButton(container, 'Game controls'))

    findButton(container, 'Telemetry').click()
    expect(container.querySelector('[data-mmoomm-window="overview"]')?.getAttribute('data-active')).toBe('false')
    expect(container.querySelector('[data-mmoomm-window="telemetry"]')?.getAttribute('data-active')).toBe('true')
    expect(container.querySelector('[data-mmoomm-window="telemetry"]')?.hasAttribute('hidden')).toBe(false)
  })

  it('opens the PCUI activity window and refreshes its feed when activated', async () => {
    const client: MmoommBrowserActivityClient = {
      listPage: vi.fn().mockResolvedValue({ items: [], nextCursor: null })
    }
    const container = createContainer()
    mount({ container, controller: createController().controller, locale: 'en', activityClient: client })

    await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
    findButton(container, 'Activity and notifications').click()
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0))

    const activityWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="activity"]')
    expect(activityWindow?.hidden).toBe(false)
    expect(activityWindow?.textContent).toContain('Activity is up to date.')
    expect(client.listPage).toHaveBeenCalledTimes(2)
  })

  it('moves and resizes windows with the keyboard and persists a bounded versioned layout', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 })
    window.dispatchEvent(new Event('resize'))
    const container = createContainer()
    mount({ container, controller: createController().controller })
    const overview = container.querySelector<HTMLElement>('[data-mmoomm-window="overview"]')
    const title = container.querySelector<HTMLElement>('[data-mmoomm-window-move="overview"]')
    const resize = container.querySelector<HTMLButtonElement>('[data-mmoomm-window-resize="overview"]')
    if (!overview || !title || !resize) throw new Error('Window move and resize controls were not rendered.')

    const initialLeft = overview.style.left
    title.focus()
    title.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }))
    expect(overview.style.left).not.toBe(initialLeft)
    const initialWidth = overview.style.width
    resize.focus()
    resize.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    expect(overview.style.width).not.toBe(initialWidth)

    const communications = container.querySelector<HTMLElement>('[data-mmoomm-window="communications"]')
    communications?.querySelector<HTMLButtonElement>('[data-mmoomm-window-action="close"]')?.click()
    const serialized = window.localStorage.getItem('mmoomm-browser-ui-layout-v1')
    expect(serialized).not.toBeNull()
    if (!serialized) throw new Error('Workspace layout was not persisted.')
    expect(serialized.length).toBeLessThanOrEqual(2048)
    const saved = JSON.parse(serialized) as {
      version: number
      windows: Record<string, { open: boolean; x: number; width: number }>
    }
    expect(saved.version).toBe(1)
    expect(saved.windows.overview?.x).toBeGreaterThan(0.02)
    expect(saved.windows.overview?.width).toBeGreaterThan(0.29)
    expect(saved.windows.communications?.open).toBe(false)
    expect(serialized).not.toContain('connection-id-that-must-not-be-rendered')
    expect(serialized).not.toContain('economy-dialog-id-that-must-not-be-rendered')

    const restored = createContainer()
    mount({ container: restored, controller: createController().controller })
    expect(restored.querySelector<HTMLElement>('[data-mmoomm-window="overview"]')?.style.left).toBe(overview.style.left)
    expect(restored.querySelector<HTMLElement>('[data-mmoomm-window="communications"]')?.hidden).toBe(true)
  })

  it('ignores unsupported and oversized persisted layouts', () => {
    window.localStorage.setItem('mmoomm-browser-ui-layout-v1', JSON.stringify({ version: 2, windows: {} }))
    const unsupported = createContainer()
    mount({ container: unsupported, controller: createController().controller })
    expect(unsupported.querySelector<HTMLElement>('[data-mmoomm-window="overview"]')?.style.left).toBe('2%')

    for (const handle of handles.splice(0)) handle.dispose()
    document.body.replaceChildren()
    window.localStorage.setItem('mmoomm-browser-ui-layout-v1', 'x'.repeat(2049))
    const oversized = createContainer()
    mount({ container: oversized, controller: createController().controller })
    expect(oversized.querySelector<HTMLElement>('[data-mmoomm-window="overview"]')?.style.left).toBe('2%')
  })
})
