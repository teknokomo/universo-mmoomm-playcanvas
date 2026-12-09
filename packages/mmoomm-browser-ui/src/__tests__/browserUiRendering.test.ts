import { afterEach, describe, expect, it } from 'vitest'
import { descriptor } from '../descriptor.js'
import { cleanupBrowserUi, createContainer, createController, findButton, mount } from './browserUiTestFixtures.js'

afterEach(cleanupBrowserUi)

describe('MMOOMM browser UI artifact', () => {
  it('exports the release descriptor for the trusted browser route', () => {
    expect(descriptor).toEqual({
      artifactType: 'mmoomm-browser-ui',
      browserUiAbiVersion: 1,
      productId: 'universo-mmoomm',
      productVersion: '0.1.0',
      hostContractVersion: 3,
      moduleFormat: 'esm'
    })
  })

  it('lets an explicit host theme override system preference and keeps the UI responsive', () => {
    const container = createContainer()
    mount({ container, controller: createController().controller })
    const styles = document.querySelector<HTMLStyleElement>('[data-mmoomm-browser-ui-style]')?.textContent ?? ''
    const systemThemeRule = styles.indexOf('@media (prefers-color-scheme: light)')
    const explicitLightRule = styles.indexOf(":where([data-theme='light']) .mmoomm-browser-ui")
    const explicitDarkRule = styles.indexOf(":where([data-theme='dark']) .mmoomm-browser-ui")

    expect(systemThemeRule).toBeGreaterThanOrEqual(0)
    expect(explicitLightRule).toBeGreaterThan(systemThemeRule)
    expect(explicitDarkRule).toBeGreaterThan(systemThemeRule)
    expect(styles).toContain('--mmoomm-ui-control-surface: #f1f4f5')
    expect(styles).toContain('--mmoomm-ui-control-surface: #2c393c')
    expect(styles).toContain('overflow-wrap: anywhere')
    expect(styles).toContain('@media (max-width: 64rem)')
    expect(styles).toContain('@media (max-width: 42rem)')
    expect(styles).toContain('touch-action: none')
    expect(styles).toContain('pointer-events: none')
    expect(styles).toContain('pointer-events: auto')
    expect(styles).toContain(".mmoomm-browser-ui__window:not([hidden])[data-active='false']")
  })

  it('renders localized status, participants, HUD, panels, and alerts without exposing model IDs', () => {
    const controller = createController()
    const en = createContainer()
    mount({ container: en, controller: controller.controller, locale: 'en' })
    expect(en.textContent).toContain('Realtime connected')
    expect(en.textContent).toContain('Ships: 2')
    expect(en.textContent).toContain('Cargo: 4 / 10 kg')
    expect(en.textContent).toContain('Visual variants')
    expect(en.textContent).toContain('Cargo is nearly full')
    expect(findButton(en, 'Mission status')).not.toBeNull()
    expect(findButton(en, 'Ship systems')).not.toBeNull()
    expect(findButton(en, 'Telemetry')).not.toBeNull()
    expect(findButton(en, 'Communications')).not.toBeNull()
    expect(en.querySelector('[data-mmoomm-window="overview"]')?.hidden).toBe(false)
    expect(en.textContent).not.toContain('connection-id-that-must-not-be-rendered')
    expect(en.textContent).not.toContain('visual-variants-id-that-must-not-be-rendered')
    expect(en.textContent).not.toContain('[object Object]')
    expect(en.querySelector('[role="status"]')?.getAttribute('data-tone')).toBe('success')

    const ru = createContainer()
    mount({ container: ru, controller: createController().controller, locale: 'ru' })
    expect(ru.textContent).toContain('Подключено')
    expect(ru.textContent).toContain('Корабли: 2')
    expect(ru.textContent).toContain('Груз: 4 / 10 кг')
    expect(ru.textContent).toContain('Визуальные варианты')
    expect(ru.textContent).toContain('Трюм почти полон')
    expect(findButton(ru, 'Статус миссии')).not.toBeNull()
    expect(findButton(ru, 'Системы корабля')).not.toBeNull()
  })
})
