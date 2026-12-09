import { afterEach, describe, expect, it } from 'vitest'
import { cleanupBrowserUi, createContainer, createController, findButton, mount, text, createSnapshot } from './browserUiTestFixtures.js'

afterEach(cleanupBrowserUi)

describe('MMOOMM browser UI artifact', () => {
  it('separates localized action labels from visible keyboard shortcuts', () => {
    const en = createContainer()
    mount({ container: en, controller: createController().controller, locale: 'en' })
    const styles = document.querySelector<HTMLStyleElement>('[data-mmoomm-browser-ui-style]')?.textContent ?? ''
    expect(styles).toContain('.mmoomm-browser-ui .pcui-button .mmoomm-browser-ui__shortcut')
    const shortcutStyles = styles.match(/\.mmoomm-browser-ui \.pcui-button \.mmoomm-browser-ui__shortcut \{([^}]+)\}/)?.[1] ?? ''
    expect(shortcutStyles).toContain('display: inline-block')
    expect(shortcutStyles).toContain('margin-inline-start: 0.5em')
    expect(shortcutStyles).toContain('max-inline-size: 100%')
    expect(shortcutStyles).toContain('overflow-wrap: anywhere')

    const englishAction = findButton(en, 'Fire mining laser')
    const englishShortcut = englishAction.querySelector<HTMLElement>('.mmoomm-browser-ui__shortcut')
    expect(englishAction.getAttribute('aria-label')).toBe('Fire mining laser')
    expect(englishAction.getAttribute('aria-keyshortcuts')).toBe('f')
    expect(englishShortcut?.textContent).toBe('f')
    expect(englishShortcut?.getAttribute('aria-hidden')).toBe('true')

    const ru = createContainer()
    mount({ container: ru, controller: createController().controller, locale: 'ru' })
    const russianAction = findButton(ru, 'Огонь добычного лазера')
    const russianShortcut = russianAction.querySelector<HTMLElement>('.mmoomm-browser-ui__shortcut')
    expect(russianAction.getAttribute('aria-label')).toBe('Огонь добычного лазера')
    expect(russianAction.getAttribute('aria-keyshortcuts')).toBe('f')
    expect(russianShortcut?.textContent).toBe('f')
    expect(russianShortcut?.getAttribute('aria-hidden')).toBe('true')
  })

  it('hides keyboard shortcuts while localized actions are disabled', () => {
    const snapshot = createSnapshot()
    const miningAction = snapshot.actions.find((action) => action.id === 'fire-mining')
    if (!miningAction) throw new Error('Mining action fixture is missing')
    miningAction.disabled = true
    miningAction.label = text('playcanvasCanvas.mining.needTarget', 'Select an asteroid', 'Выберите астероид')

    const en = createContainer()
    mount({ container: en, controller: createController(snapshot).controller, locale: 'en' })
    const englishAction = findButton(en, 'Select an asteroid')
    expect(englishAction.disabled).toBe(true)
    expect(englishAction.getAttribute('aria-keyshortcuts')).toBeNull()
    expect(englishAction.querySelector('.mmoomm-browser-ui__shortcut')).toBeNull()

    const ru = createContainer()
    mount({ container: ru, controller: createController(snapshot).controller, locale: 'ru' })
    const russianAction = findButton(ru, 'Выберите астероид')
    expect(russianAction.disabled).toBe(true)
    expect(russianAction.getAttribute('aria-keyshortcuts')).toBeNull()
    expect(russianAction.querySelector('.mmoomm-browser-ui__shortcut')).toBeNull()
  })

  it('dispatches action, panel, alert, and dialog field inputs from PCUI controls', () => {
    const fixture = createController()
    const container = createContainer()
    mount({ container, controller: fixture.controller, locale: 'en' })

    findButton(container, 'Variant two').click()
    findButton(container, 'Sell ore').click()
    findButton(container, 'Dismiss alert').click()
    findButton(container, 'Economy').click()

    const sellQuantity = container.querySelector<HTMLInputElement>('input[aria-label="Sell quantity"]')
    const buyQuantity = container.querySelector<HTMLInputElement>('input[aria-label="Buy quantity"]')
    expect(sellQuantity).not.toBeNull()
    expect(buyQuantity).not.toBeNull()
    if (!sellQuantity || !buyQuantity) throw new Error('Both market quantity inputs must be rendered.')
    sellQuantity.value = '1.5'
    sellQuantity.dispatchEvent(new Event('input', { bubbles: true }))
    buyQuantity.value = '3.5'
    buyQuantity.dispatchEvent(new Event('input', { bubbles: true }))
    findButton(container, 'Buy').click()

    expect(fixture.inputs).toContainEqual({ type: 'select', panelId: 'visual-variants-id-that-must-not-be-rendered', value: 'variant-two' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'open-economy-id-that-must-not-be-rendered' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'open-economy' })
    expect(fixture.inputs).toContainEqual({ type: 'dismiss-alert', alertId: 'alert-id-that-must-not-be-rendered' })
    expect(fixture.inputs).toContainEqual({ type: 'change-field', fieldId: 'sell-quantity', value: '1.5' })
    expect(fixture.inputs).toContainEqual({ type: 'change-field', fieldId: 'buy-quantity', value: '3.5' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'buy-action-id-that-must-not-be-rendered' })

    const russian = createContainer()
    mount({ container: russian, controller: createController().controller, locale: 'ru' })
    findButton(russian, 'Экономика').click()
    expect(russian.querySelector('input[aria-label="Количество для продажи"]')).not.toBeNull()
    expect(russian.querySelector('input[aria-label="Количество для покупки"]')).not.toBeNull()
  })

  it('activates PCUI buttons with Enter and keeps the dialog close action keyboard accessible', () => {
    const initialSnapshot = createSnapshot()
    initialSnapshot.dialogs = []
    const fixture = createController(initialSnapshot)
    const container = createContainer()
    mount({ container, controller: fixture.controller, locale: 'en' })

    const economyButton = findButton(container, 'Economy')
    fixture.publish(createSnapshot())
    expect(findButton(container, 'Economy')).toBe(economyButton)

    economyButton.focus()
    const openWithEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    economyButton.dispatchEvent(openWithEnter)
    expect(openWithEnter.defaultPrevented).toBe(true)

    const dialog = container.querySelector<HTMLElement>('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(document.activeElement).toBe(container.querySelector('input[aria-label="Sell quantity"]'))
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'open-economy-id-that-must-not-be-rendered' })

    const closeButton = findButton(container, 'Close')
    closeButton.focus()
    const closeWithEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    closeButton.dispatchEvent(closeWithEnter)
    expect(closeWithEnter.defaultPrevented).toBe(true)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('routes gameplay shortcuts only from the game surface and isolates dialog input', () => {
    const fixture = createController()
    const container = createContainer()
    const canvas = document.createElement('canvas')
    canvas.tabIndex = 0
    container.appendChild(canvas)
    mount({ container, controller: fixture.controller })

    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true }))
    expect(fixture.inputs).toContainEqual({ type: 'keyboard', key: 'f' })

    findButton(container, 'Economy').click()
    const quantity = container.querySelector<HTMLInputElement>('input[aria-label="Sell quantity"]')
    if (!quantity) throw new Error('Quantity input was not rendered.')
    quantity.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true }))
    expect(fixture.inputs.filter((input) => input.type === 'keyboard')).toEqual([{ type: 'keyboard', key: 'f' }])

    container.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})
