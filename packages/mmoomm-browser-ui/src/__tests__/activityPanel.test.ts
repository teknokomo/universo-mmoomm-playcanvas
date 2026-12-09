import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMmoommActivityPanel } from '../activityPanel.js'
import type { MmoommBrowserActivityClient, MmoommBrowserActivityPage } from '../activityContract.js'

const flushUi = async (): Promise<void> => {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
}

const activityItem = {
  type: 'missionAccepted',
  occurredAtMs: 1_796_487_600_123,
  navigationHint: 'missions'
} as const

describe('MMOOMM activity panel', () => {
  afterEach(() => document.body.replaceChildren())

  it('renders localized safe activity and sends only allowlisted navigation hints', async () => {
    const page: MmoommBrowserActivityPage = { items: [activityItem], nextCursor: null }
    const client: MmoommBrowserActivityClient = { listPage: vi.fn().mockResolvedValue(page) }
    const onNavigate = vi.fn()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommActivityPanel({ container, client, locale: 'ru', onNavigate })
    await flushUi()

    expect(container.textContent).toContain('Активность и уведомления')
    expect(container.textContent).toContain('Миссия принята')
    expect(container.textContent).not.toContain('019b0000-0000-7000-8000-000000000003')
    container.querySelector<HTMLButtonElement>('[data-activity-navigate="missions"]')?.click()
    expect(onNavigate).toHaveBeenCalledWith('missions')

    handle.dispose()
    expect(container.querySelector('[data-mmoomm-activity]')).toBeNull()
  })

  it('filters activity, appends cursor pages and exposes refresh for event-driven notification updates', async () => {
    const client: MmoommBrowserActivityClient = {
      listPage: vi
        .fn()
        .mockResolvedValueOnce({ items: [activityItem], nextCursor: 'Y3Vyc29y' })
        .mockResolvedValueOnce({ items: [activityItem], nextCursor: 'Y3Vyc29y' })
        .mockResolvedValueOnce({
          items: [{ type: 'structurePlaced', occurredAtMs: 1_796_487_601_123, navigationHint: 'structures' }],
          nextCursor: null
        })
        .mockResolvedValueOnce({
          items: [{ type: 'missionAccepted', occurredAtMs: 1_796_487_602_123, navigationHint: 'missions' }],
          nextCursor: null
        })
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommActivityPanel({ container, client, locale: 'en' })
    await flushUi()

    const filter = container.querySelector<HTMLSelectElement>('[data-activity-filter]')
    if (!filter) throw new Error('Activity filter was not rendered')
    filter.value = 'missions'
    filter.dispatchEvent(new Event('change'))
    await flushUi()
    expect(client.listPage).toHaveBeenNthCalledWith(2, expect.objectContaining({ filter: 'missions' }))

    const nextButton = container.querySelector<HTMLButtonElement>('[data-activity-action="next"]')
    nextButton?.click()
    await flushUi()
    expect(client.listPage).toHaveBeenNthCalledWith(3, expect.objectContaining({ cursor: 'Y3Vyc29y' }))

    await handle.refresh()
    expect(container.textContent).toContain('New activity is available.')
    expect(container.textContent).not.toContain('Y3Vyc29y')
    handle.dispose()
  })
})
