import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommLogisticsPanel,
  type MmoommLogisticsCommand,
  type MmoommLogisticsPanelClient,
  type MmoommLogisticsPanelHandle,
  type MmoommLogisticsSnapshot,
  type MmoommLogisticsShipmentStatus
} from '../logisticsPanel.js'

const destinationId = '019b0000-0000-7000-8000-000000000101'
const reservedShipmentId = '019b0000-0000-7000-8000-000000000201'
const transitShipmentId = '019b0000-0000-7000-8000-000000000202'
const deliveredShipmentId = '019b0000-0000-7000-8000-000000000203'
const cancelledShipmentId = '019b0000-0000-7000-8000-000000000204'
const itemId = 'copper-ore'
const unitId = 'metric-ton'
const destinationCode = 'NORTH-PORT-009'

const makeShipment = (status: MmoommLogisticsShipmentStatus, shipmentId = reservedShipmentId) => ({
  shipmentId,
  status,
  sourceName: { en: 'Source Depot', ru: 'Исходный склад' },
  destinationName: { en: 'Northport', ru: 'Северный порт' },
  cargo: [
    {
      itemId,
      unitId,
      name: { en: 'Copper ore', ru: 'Медная руда' },
      unitName: { en: 'tonnes', ru: 'тонны' },
      quantity: 1
    }
  ],
  capacityUnits: 2
})

const makeSnapshot = (overrides: Partial<MmoommLogisticsSnapshot> = {}): MmoommLogisticsSnapshot => ({
  kind: 'snapshot',
  revision: 0,
  reconnectRequired: false,
  carrier: {
    name: { en: 'Hauler', ru: 'Транспортник' },
    capacityUnits: 20
  },
  source: { name: { en: 'Source Depot', ru: 'Исходный склад' } },
  destinations: [
    {
      locationId: destinationId,
      code: destinationCode,
      name: { en: 'Northport', ru: 'Северный порт' }
    }
  ],
  inventory: [
    {
      itemId,
      unitId,
      name: { en: 'Copper ore', ru: 'Медная руда' },
      unitName: { en: 'tonnes', ru: 'тонны' },
      quantity: 10,
      capacityUnitsPerUnit: 2
    }
  ],
  shipments: [],
  ...overrides
})

const envelope = (command: MmoommLogisticsCommand, result: unknown) => ({
  contractVersion: 1,
  operationId: command.operationId,
  status: 'completed',
  result
})

const mountedPanels: Array<{ container: HTMLElement; handle: MmoommLogisticsPanelHandle }> = []

const mountPanel = async (locale: 'en' | 'ru', initialResult: unknown = makeSnapshot()) => {
  const container = document.createElement('div')
  document.body.append(container)
  let currentResult = initialResult
  let operationCounter = 1
  const execute = vi.fn<MmoommLogisticsPanelClient['execute']>()
  execute.mockImplementation(async (command) =>
    envelope(command, command.commandName === 'mmoomm.logistics.snapshot' ? currentResult : { accepted: true })
  )
  const client: MmoommLogisticsPanelClient = {
    execute,
    createOperationId: () => '019b0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0')
  }
  const handle = createMmoommLogisticsPanel({ container, client, locale })
  mountedPanels.push({ container, handle })
  return {
    container,
    execute,
    handle,
    currentResult: () => currentResult,
    setCurrentResult: (value: unknown) => {
      currentResult = value
    }
  }
}

const actionButton = (container: HTMLElement, action: string): HTMLButtonElement | null =>
  container.querySelector<HTMLButtonElement>('[data-logistics-action="' + action + '"]')

const waitForReady = async (container: HTMLElement, locale: 'en' | 'ru' = 'en'): Promise<void> => {
  const expected = locale === 'ru' ? 'Данные логистики актуальны.' : 'Logistics data is up to date.'
  await vi.waitFor(() => expect(container.querySelector('[role="status"]')?.textContent).toBe(expected))
}

afterEach(() => {
  for (const { handle, container } of mountedPanels.splice(0)) {
    handle.dispose()
    container.remove()
  }
})

describe('MMOOMM logistics panel', () => {
  it('announces loading and renders accessible localized empty states', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const pending: { command?: MmoommLogisticsCommand; resolve?: (value: unknown) => void } = {}
    let operationCounter = 1
    const execute = vi.fn<MmoommLogisticsPanelClient['execute']>((command) => {
      pending.command = command
      return new Promise((resolve) => {
        pending.resolve = resolve
      })
    })
    const client: MmoommLogisticsPanelClient = {
      execute,
      createOperationId: () => '019b0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0')
    }
    const handle = createMmoommLogisticsPanel({ container, client, locale: 'en' })
    mountedPanels.push({ container, handle })

    expect(container.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe('Product logistics')
    expect(container.querySelector('[role="status"]')?.textContent).toBe('Loading logistics…')
    expect(actionButton(container, 'refresh')?.disabled).toBe(true)
    const command = pending.command
    const resolve = pending.resolve
    if (!command || !resolve) throw new Error('The snapshot request did not start.')
    resolve(envelope(command, makeSnapshot({ destinations: [], inventory: [], shipments: [] })))

    await waitForReady(container)
    expect(container.textContent).toContain('No destinations are available.')
    expect(container.textContent).toContain('No cargo is available at the source.')
    expect(container.textContent).toContain('No shipments have been created yet.')
    expect(container.querySelector('fieldset legend')?.textContent).toBe('Cargo')
    expect(container.querySelector('select')?.getAttribute('aria-label')).toBe('Destination')
    expect(actionButton(container, 'reserve')?.disabled).toBe(true)
  })

  it('localizes names and keeps location, cargo, shipment, and operation IDs out of visible text', async () => {
    const shipment = makeShipment('reserved')
    const english = await mountPanel('en', makeSnapshot({ shipments: [shipment] }))
    await waitForReady(english.container)

    const destinationSelect = english.container.querySelector<HTMLSelectElement>('select')
    expect(destinationSelect?.options[1]?.value).toBe(destinationId)
    expect(english.container.textContent).toContain('Product logistics')
    expect(english.container.textContent).toContain('Hauler')
    expect(english.container.textContent).toContain('Northport')
    expect(english.container.textContent).toContain('Copper ore')
    expect(english.container.textContent).toContain('Shipment history')

    const russian = await mountPanel('ru', makeSnapshot({ shipments: [shipment] }))
    await vi.waitFor(() => expect(russian.container.querySelector('[role="status"]')?.textContent).toBe('Данные логистики актуальны.'))
    expect(russian.container.textContent).toContain('Логистика поставок')
    expect(russian.container.textContent).toContain('Транспортник')
    expect(russian.container.textContent).toContain('Северный порт')
    expect(russian.container.textContent).toContain('Медная руда')
    expect(russian.container.textContent).toContain('История поставок')

    for (const container of [english.container, russian.container]) {
      const visibleText = container.textContent ?? ''
      for (const privateValue of [destinationId, destinationCode, itemId, unitId, reservedShipmentId]) {
        expect(visibleText).not.toContain(privateValue)
      }
      expect(visibleText).not.toContain('[object Object]')
      expect(visibleText).not.toContain('019b0000-0000-7000-8000-000000000001')
    }

    const snapshotCommand = english.execute.mock.calls[0]?.[0]
    expect(snapshotCommand).toMatchObject({
      contractVersion: 1,
      scope: 'runtime',
      commandName: 'mmoomm.logistics.snapshot',
      payload: {}
    })
    expect(snapshotCommand?.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
  })

  it('rejects malformed or unbounded host snapshots and prevents invalid cargo quantities', async () => {
    const privateDebugId = '019b0000-0000-7000-8000-000000000999'
    const malformed = { ...makeSnapshot(), debug: { privateDebugId } }
    const invalidSnapshotPanel = await mountPanel('en', malformed)
    await vi.waitFor(() =>
      expect(invalidSnapshotPanel.container.querySelector('[role="alert"]')?.textContent).toBe(
        'Logistics data is unavailable. Refresh and try again.'
      )
    )
    expect(invalidSnapshotPanel.container.textContent).not.toContain(privateDebugId)

    const panel = await mountPanel('en')
    await waitForReady(panel.container)
    const destination = panel.container.querySelector<HTMLSelectElement>('select')
    const checkbox = panel.container.querySelector<HTMLInputElement>('input[type="checkbox"]')
    const quantity = panel.container.querySelector<HTMLInputElement>('input[type="number"]')
    if (!destination || !checkbox || !quantity) throw new Error('Reservation controls were not rendered.')
    destination.value = destinationId
    destination.dispatchEvent(new Event('change', { bubbles: true }))
    checkbox.checked = true
    checkbox.dispatchEvent(new Event('change', { bubbles: true }))
    quantity.value = '11'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))

    expect(panel.container.textContent).toContain('Enter a whole quantity within the available stock.')
    expect(actionButton(panel.container, 'reserve')?.disabled).toBe(true)
    expect(panel.execute.mock.calls.filter(([command]) => command.commandName === 'mmoomm.logistics.update')).toHaveLength(0)
  })

  it('blocks shipment changes and explains when a reconnect is required', async () => {
    const panel = await mountPanel('ru', makeSnapshot({ reconnectRequired: true }))
    await vi.waitFor(() =>
      expect(panel.container.querySelector('[role="status"]')?.textContent).toBe(
        'Переподключитесь перед резервированием или изменением поставок.'
      )
    )
    expect(panel.container.textContent).toContain('Переподключитесь перед резервированием или изменением поставок.')
    expect(panel.container.querySelector('select')?.disabled).toBe(true)
    expect(actionButton(panel.container, 'reserve')?.disabled).toBe(true)
    expect(panel.execute.mock.calls.filter(([command]) => command.commandName === 'mmoomm.logistics.update')).toHaveLength(0)
  })

  it.each([
    ['en', 'This shipment is still in transit. Refresh before trying again.'],
    ['ru', 'Поставка ещё в пути. Обновите данные перед новой попыткой.']
  ] as const)('handles an early delivery refusal as a known result (%s)', async (locale, message) => {
    const panel = await mountPanel(locale, makeSnapshot({ shipments: [makeShipment('in_transit', transitShipmentId)] }))
    await waitForReady(panel.container, locale)
    panel.execute.mockRejectedValueOnce(
      Object.assign(new Error('Shipment transit is not complete.'), {
        status: 409,
        code: 'RUNTIME_LOGISTICS_TRANSIT_NOT_COMPLETE'
      })
    )

    actionButton(panel.container, 'deliver')?.click()
    await vi.waitFor(() => expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe(message))
    expect(actionButton(panel.container, 'retry-update')?.hidden).toBe(true)
    expect(actionButton(panel.container, 'refresh')?.disabled).toBe(false)
    expect(actionButton(panel.container, 'deliver')?.disabled).toBe(true)

    actionButton(panel.container, 'refresh')?.click()
    await waitForReady(panel.container, locale)
    expect(actionButton(panel.container, 'retry-update')?.hidden).toBe(true)
    expect(actionButton(panel.container, 'deliver')?.disabled).toBe(false)
  })

  it('retries an uncertain reservation with the same operation ID and exact command payload', async () => {
    const panel = await mountPanel('en')
    await waitForReady(panel.container)
    const destination = panel.container.querySelector<HTMLSelectElement>('select')
    const checkbox = panel.container.querySelector<HTMLInputElement>('input[type="checkbox"]')
    const quantity = panel.container.querySelector<HTMLInputElement>('input[type="number"]')
    if (!destination || !checkbox || !quantity) throw new Error('Reservation controls were not rendered.')
    destination.value = destinationId
    destination.dispatchEvent(new Event('change', { bubbles: true }))
    checkbox.checked = true
    checkbox.dispatchEvent(new Event('change', { bubbles: true }))
    quantity.value = '3'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))

    const updateCommands: MmoommLogisticsCommand[] = []
    panel.execute.mockImplementation(async (command) => {
      if (command.commandName === 'mmoomm.logistics.snapshot') {
        return envelope(command, panel.currentResult())
      }
      updateCommands.push(command)
      if (updateCommands.length === 1) throw new Error('connection lost')
      panel.setCurrentResult(makeSnapshot({ revision: 1, shipments: [makeShipment('reserved')] }))
      return envelope(command, { accepted: true })
    })

    actionButton(panel.container, 'reserve')?.click()
    await vi.waitFor(() =>
      expect(panel.container.querySelector('[role="alert"]')?.textContent).toBe(
        'The shipment update could not be confirmed. Retry the same operation safely.'
      )
    )
    expect(actionButton(panel.container, 'retry-update')?.hidden).toBe(false)
    actionButton(panel.container, 'retry-update')?.click()
    await waitForReady(panel.container)
    expect(updateCommands).toHaveLength(2)
    expect(updateCommands[1]).toBe(updateCommands[0])
    expect(updateCommands[0]).toMatchObject({
      commandName: 'mmoomm.logistics.update',
      scope: 'runtime',
      payload: {
        expectedRevision: 0,
        change: {
          type: 'reserve',
          destinationLocationId: destinationId,
          cargo: [{ itemId, unitId, quantity: 3 }]
        }
      }
    })
    expect(updateCommands[0]?.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
  })

  it('shows and submits only shipment actions allowed by each status', async () => {
    const shipments = [
      makeShipment('reserved', reservedShipmentId),
      makeShipment('in_transit', transitShipmentId),
      makeShipment('delivered', deliveredShipmentId),
      makeShipment('cancelled', cancelledShipmentId)
    ]
    const panel = await mountPanel('en', makeSnapshot({ shipments }))
    await waitForReady(panel.container)
    const cards = Array.from(panel.container.querySelectorAll<HTMLElement>('.mmoomm-browser-ui__logistics-shipment'))
    const actionsFor = (index: number): string[] =>
      Array.from(cards[index]?.querySelectorAll<HTMLButtonElement>('[data-logistics-action]') ?? [])
        .map((button) => button.dataset.logisticsAction ?? '')
        .sort()

    expect(actionsFor(0)).toEqual(['cancel', 'dispatch'])
    expect(actionsFor(1)).toEqual(['cancel', 'deliver'])
    expect(actionsFor(2)).toEqual([])
    expect(actionsFor(3)).toEqual([])

    const updates: MmoommLogisticsCommand[] = []
    panel.execute.mockImplementation(async (command) => {
      if (command.commandName === 'mmoomm.logistics.snapshot') {
        return envelope(command, panel.currentResult())
      }
      updates.push(command)
      return envelope(command, { accepted: true })
    })

    const commandsToSend = [
      { cardIndex: 0, action: 'dispatch', shipmentId: reservedShipmentId },
      { cardIndex: 0, action: 'cancel', shipmentId: reservedShipmentId },
      { cardIndex: 1, action: 'deliver', shipmentId: transitShipmentId },
      { cardIndex: 1, action: 'cancel', shipmentId: transitShipmentId }
    ]
    for (const [index, entry] of commandsToSend.entries()) {
      const currentCard = panel.container.querySelectorAll<HTMLElement>('.mmoomm-browser-ui__logistics-shipment')[entry.cardIndex]
      currentCard?.querySelector<HTMLButtonElement>('[data-logistics-action="' + entry.action + '"]')?.click()
      await vi.waitFor(() => expect(updates).toHaveLength(index + 1))
      await waitForReady(panel.container)
    }

    expect(updates.map((command) => (command.commandName === 'mmoomm.logistics.update' ? command.payload.change : null))).toEqual([
      { type: 'dispatch', shipmentId: reservedShipmentId },
      { type: 'cancel', shipmentId: reservedShipmentId },
      { type: 'deliver', shipmentId: transitShipmentId },
      { type: 'cancel', shipmentId: transitShipmentId }
    ])
    for (const command of updates) {
      expect(command.commandName).toBe('mmoomm.logistics.update')
      expect(command.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
    }
  })

  it('coalesces live refresh requests while a snapshot is already loading', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let operationCounter = 1
    let snapshotRequests = 0
    const pending: { command?: MmoommLogisticsCommand; resolve?: (value: unknown) => void } = {}
    const execute = vi.fn<MmoommLogisticsPanelClient['execute']>((command) => {
      if (command.commandName !== 'mmoomm.logistics.snapshot') {
        return Promise.resolve(envelope(command, { accepted: true }))
      }
      snapshotRequests += 1
      if (snapshotRequests === 1) {
        pending.command = command
        return new Promise((resolve) => {
          pending.resolve = resolve
        })
      }
      return Promise.resolve(envelope(command, makeSnapshot({ revision: 2, shipments: [makeShipment('in_transit', transitShipmentId)] })))
    })
    const handle = createMmoommLogisticsPanel({
      container,
      client: {
        execute,
        createOperationId: () => '019b0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0')
      },
      locale: 'en'
    })
    mountedPanels.push({ container, handle })

    handle.refresh()
    handle.refresh()
    expect(execute).toHaveBeenCalledTimes(1)

    const initialCommand = pending.command
    const resolveInitial = pending.resolve
    if (!initialCommand || !resolveInitial) throw new Error('The initial snapshot request did not start.')
    resolveInitial(envelope(initialCommand, makeSnapshot({ revision: 1 })))
    await vi.waitFor(() => expect(container.textContent).toContain('In transit'))

    expect(snapshotRequests).toBe(2)
  })

  it('disposes controls and prevents later host calls', async () => {
    const panel = await mountPanel('en')
    await waitForReady(panel.container)
    const callsBeforeDispose = panel.execute.mock.calls.length
    const refresh = actionButton(panel.container, 'refresh')
    panel.handle.dispose()
    panel.handle.dispose()
    refresh?.click()
    expect(panel.container.querySelector('[data-mmoomm-logistics]')).toBeNull()
    expect(panel.execute).toHaveBeenCalledTimes(callsBeforeDispose)
  })
})
