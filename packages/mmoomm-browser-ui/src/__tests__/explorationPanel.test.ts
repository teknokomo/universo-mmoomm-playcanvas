import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommExplorationPanel,
  type MmoommExplorationClient,
  type MmoommExplorationDiscovery,
  type MmoommExplorationScanResult
} from '../explorationPanel.js'

const operationIds = [
  '018f0000-0000-7000-8000-000000000001',
  '018f0000-0000-7000-8000-000000000002',
  '018f0000-0000-7000-8000-000000000003'
]

const flushUi = async (): Promise<void> => {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
}

describe('MMOOMM exploration panel', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('reuses the scan operation ID after an uncertain failure and renders only localized journal data', async () => {
    const scan = vi
      .fn<MmoommExplorationClient['scan']>()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce({
        status: 'discovered',
        name: { en: 'Silent Relay', ru: 'Тихий ретранслятор' },
        rewardExperience: 12
      })
    const loadJournal = vi.fn<MmoommExplorationClient['loadJournal']>().mockResolvedValue([])
    const createOperationId = vi
      .fn<MmoommExplorationClient['createOperationId']>()
      .mockReturnValueOnce(operationIds[0])
      .mockReturnValueOnce(operationIds[1])
      .mockReturnValueOnce(operationIds[2])
    const client: MmoommExplorationClient = { scan, loadJournal, createOperationId }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommExplorationPanel({ container, client, locale: 'en' })

    await flushUi()
    const scanButton = container.querySelector<HTMLButtonElement>('.pcui-button')
    expect(scanButton).not.toBeNull()
    scanButton?.click()
    await flushUi()

    scanButton?.click()
    await flushUi()

    expect(scan).toHaveBeenNthCalledWith(1, operationIds[1])
    expect(scan).toHaveBeenNthCalledWith(2, operationIds[1])
    expect(container.textContent).toContain('Silent Relay')
    expect(container.textContent).toContain('12')
    expect(container.textContent).not.toContain(operationIds[1])
    expect(loadJournal).toHaveBeenCalledTimes(2)

    handle.dispose()
    expect(container.querySelector('[data-mmoomm-exploration]')).toBeNull()
  })

  it('renders Russian control and empty-journal states', async () => {
    const client: MmoommExplorationClient = {
      scan: vi.fn().mockResolvedValue({ status: 'control_required' }),
      loadJournal: vi.fn().mockResolvedValue([]),
      createOperationId: vi.fn().mockReturnValue(operationIds[0])
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommExplorationPanel({ container, client, locale: 'ru' })

    await flushUi()
    expect(container.textContent).toContain('Пока нет записанных находок.')
    container.querySelector<HTMLButtonElement>('.pcui-button')?.click()
    await flushUi()
    expect(container.textContent).toContain('Возьмите управление кораблём перед сканированием.')

    handle.dispose()
  })

  it('reloads the journal when a scan completes during the initial journal request', async () => {
    let resolveInitialJournal: ((entries: readonly MmoommExplorationDiscovery[]) => void) | undefined
    const discovery = {
      name: { en: 'New Discovery', ru: 'Новое открытие' },
      rewardExperience: 12,
      occurredAtMs: 1_796_487_600_123
    }
    const loadJournal = vi
      .fn<MmoommExplorationClient['loadJournal']>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitialJournal = resolve
          })
      )
      .mockResolvedValueOnce([discovery])
    const client: MmoommExplorationClient = {
      scan: vi.fn().mockResolvedValue({ status: 'discovered', name: discovery.name, rewardExperience: discovery.rewardExperience }),
      loadJournal,
      createOperationId: vi
        .fn()
        .mockReturnValueOnce(operationIds[0])
        .mockReturnValueOnce(operationIds[1])
        .mockReturnValueOnce(operationIds[2])
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommExplorationPanel({ container, client, locale: 'en' })
    const scanButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Scan')
    )
    scanButton?.click()

    await vi.waitFor(() => expect(client.scan).toHaveBeenCalledTimes(1))
    resolveInitialJournal?.([])
    await vi.waitFor(() => expect(loadJournal).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(container.textContent).toContain('New Discovery'))

    handle.dispose()
  })

  it('reloads the journal when the initial response settles just before a successful scan', async () => {
    let resolveInitialJournal: ((entries: readonly MmoommExplorationDiscovery[]) => void) | undefined
    let resolveScan: ((result: MmoommExplorationScanResult) => void) | undefined
    const discovery: MmoommExplorationDiscovery = {
      name: { en: 'Concurrent Discovery', ru: 'Находка при одновременном завершении' },
      rewardExperience: 18,
      occurredAtMs: 1_796_487_600_123
    }
    const loadJournal = vi
      .fn<MmoommExplorationClient['loadJournal']>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitialJournal = resolve
          })
      )
      .mockResolvedValueOnce([discovery])
    const client: MmoommExplorationClient = {
      scan: vi.fn(
        () =>
          new Promise((resolve) => {
            resolveScan = resolve
          })
      ),
      loadJournal,
      createOperationId: vi
        .fn()
        .mockReturnValueOnce(operationIds[0])
        .mockReturnValueOnce(operationIds[1])
        .mockReturnValueOnce(operationIds[2])
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommExplorationPanel({ container, client, locale: 'en' })
    const scanButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Scan')
    )
    scanButton?.click()

    await vi.waitFor(() => expect(client.scan).toHaveBeenCalledTimes(1))
    resolveInitialJournal?.([])
    resolveScan?.({ status: 'discovered', name: discovery.name, rewardExperience: discovery.rewardExperience })

    await vi.waitFor(() => expect(loadJournal).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(container.textContent).toContain('Concurrent Discovery'))
    handle.dispose()
  })
})
