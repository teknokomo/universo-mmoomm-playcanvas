import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMmoommNavigationPanel, type MmoommNavigationClient, type MmoommNavigationSnapshot } from '../navigationPanel.js'

const ids = [
  '018f0000-0000-7000-8000-000000000201',
  '018f0000-0000-7000-8000-000000000202',
  '018f0000-0000-7000-8000-000000000203',
  '018f0000-0000-7000-8000-000000000204',
  '018f0000-0000-7000-8000-000000000205'
]

const worldId = '018f0000-0000-7000-8000-000000000210'
const destinationWorldId = '018f0000-0000-7000-8000-000000000211'
const sourceGateId = '018f0000-0000-7000-8000-000000000212'
const destinationGateId = '018f0000-0000-7000-8000-000000000213'

const snapshot: MmoommNavigationSnapshot = {
  status: 'ready',
  shipName: { en: 'Scout', ru: 'Разведчик' },
  currentWorld: { id: worldId, code: 'SOL', name: { en: 'Sol', ru: 'Солнце' }, isCurrent: true },
  worlds: [
    { id: worldId, code: 'SOL', name: { en: 'Sol', ru: 'Солнце' }, isCurrent: true },
    { id: destinationWorldId, code: 'FRONTIER', name: { en: 'Frontier', ru: 'Пограничье' }, isCurrent: false }
  ],
  gates: [
    {
      id: sourceGateId,
      name: { en: 'Frontier Gate', ru: 'Врата Пограничья' },
      routeCode: 'SOL-FRONTIER',
      destinationGateId,
      destinationWorldId,
      destinationWorldName: { en: 'Frontier', ru: 'Пограничье' },
      distance: 12,
      interactionRange: 30,
      inRange: true
    }
  ],
  activeTransfer: null,
  hasPilotControl: true
}

const flushUi = async (): Promise<void> => {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
}

describe('MMOOMM navigation panel', () => {
  afterEach(() => document.body.replaceChildren())

  it('keeps the reserve operation ID after an uncertain result and completes travel without exposing IDs', async () => {
    const snapshotMock = vi.fn<MmoommNavigationClient['snapshot']>().mockResolvedValue(snapshot)
    const reserve = vi
      .fn<MmoommNavigationClient['reserve']>()
      .mockRejectedValueOnce(new Error('connection lost'))
      .mockResolvedValueOnce({ transferId: ids[1], shipId: ids[2], status: 'reserved' })
    const commit = vi.fn<MmoommNavigationClient['commit']>().mockResolvedValue({ transferId: ids[1], shipId: ids[2], status: 'committed' })
    const arrive = vi.fn<MmoommNavigationClient['arrive']>().mockResolvedValue({ transferId: ids[1], shipId: ids[2], status: 'arrived' })
    const createOperationId = vi
      .fn<MmoommNavigationClient['createOperationId']>()
      .mockReturnValueOnce(ids[0])
      .mockReturnValueOnce(ids[1])
      .mockReturnValueOnce(ids[2])
      .mockReturnValueOnce(ids[3])
      .mockReturnValueOnce(ids[4])
    const client: MmoommNavigationClient = {
      snapshot: snapshotMock,
      reserve,
      commit,
      recover: vi.fn(),
      arrive,
      cancel: vi.fn(),
      createOperationId
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommNavigationPanel({ container, client, locale: 'en' })
    await flushUi()

    container.querySelectorAll<HTMLButtonElement>('[role="listitem"] button')[0]?.click()
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__navigation-actions .pcui-button:not([hidden]):not(:disabled)')?.click()
    await flushUi()
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__navigation-actions .pcui-button:not([hidden]):not(:disabled)')?.click()
    await flushUi()

    expect(reserve).toHaveBeenNthCalledWith(1, { operationId: ids[1], sourceGateId, destinationGateId })
    expect(reserve).toHaveBeenNthCalledWith(2, { operationId: ids[1], sourceGateId, destinationGateId })
    expect(commit).toHaveBeenCalledWith({ operationId: ids[2], transferId: ids[1] })
    expect(arrive).toHaveBeenCalledWith({ operationId: ids[3], transferId: ids[1] })
    await vi.waitFor(() => expect(snapshotMock).toHaveBeenCalledTimes(2))
    expect(container.textContent).toContain('Arrived in the destination world.')
    const recoverButton = [...container.querySelectorAll<HTMLButtonElement>('.mmoomm-browser-ui__navigation-actions .pcui-button')].find(
      (button) => button.textContent === 'Continue or recover transfer'
    )
    expect(recoverButton?.hidden).toBe(true)
    expect(container.textContent).not.toContain(ids[1])
    handle.dispose()
  })

  it('keeps travel disabled until the ship has control and reaches the gate range', async () => {
    const outOfRange = { ...snapshot, hasPilotControl: false, gates: snapshot.gates.map((gate) => ({ ...gate, inRange: false })) }
    const client: MmoommNavigationClient = {
      snapshot: vi.fn().mockResolvedValue(outOfRange),
      reserve: vi.fn(),
      commit: vi.fn(),
      recover: vi.fn(),
      arrive: vi.fn(),
      cancel: vi.fn(),
      createOperationId: vi.fn().mockReturnValue(ids[0])
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const handle = createMmoommNavigationPanel({ container, client, locale: 'ru' })
    await flushUi()

    expect(container.textContent).toContain('Возьмите управление кораблём перед перелётом через врата.')
    expect(container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__navigation-actions .pcui-button')?.disabled).toBe(true)
    expect(client.reserve).not.toHaveBeenCalled()
    handle.dispose()
  })
})
