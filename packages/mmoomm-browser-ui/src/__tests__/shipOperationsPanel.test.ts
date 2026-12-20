import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMmoommShipOperationsPanel, type MmoommShipOperationsPanelClient } from '../shipOperationsPanel.js'

const ids = {
  ship: '019b0000-0000-7000-8000-000000000001',
  station: '019b0000-0000-7000-8000-000000000002',
  preset: '019b0000-0000-7000-8000-000000000003'
} as const

const snapshot = {
  shipId: ids.ship,
  shipName: { en: 'Scout', ru: 'Разведчик' },
  model: {
    modelCode: 'scout',
    name: { en: 'Scout', ru: 'Разведчик' },
    cargoMassCapacityGrams: 100_000,
    cargoVolumeCapacityMilliliters: 200_000,
    powerCapacity: 20,
    slots: [{ code: 'high-1', kind: 'high', name: { en: 'High slot', ru: 'Верхний слот' }, maxPowerDraw: 10 }]
  },
  items: [
    {
      itemCode: 'ORE',
      name: { en: 'Raw ore', ru: 'Руда' },
      category: 'ore' as const,
      unitCode: 'Kg',
      massGrams: 1000,
      volumeMilliliters: 400,
      isStackable: true,
      compatibleSlotKinds: [],
      allowedShipModelCodes: [],
      powerDraw: 0,
      cargoMassBonusGrams: 0,
      cargoVolumeBonusMilliliters: 0
    },
    {
      itemCode: 'MINING_LASER',
      name: { en: 'Mining laser', ru: 'Буровой лазер' },
      category: 'equipment' as const,
      unitCode: 'Unit',
      massGrams: 25_000,
      volumeMilliliters: 30_000,
      isStackable: false,
      compatibleSlotKinds: ['high'],
      allowedShipModelCodes: ['scout'],
      powerDraw: 5,
      cargoMassBonusGrams: 0,
      cargoVolumeBonusMilliliters: 0
    }
  ],
  cargo: [
    { itemCode: 'ORE', quantity: 2 },
    { itemCode: 'MINING_LASER', quantity: 1 }
  ],
  fitting: [{ slotCode: 'high-1', slotName: { en: 'High slot', ru: 'Верхний слот' }, itemCode: null, itemName: null }],
  presets: [{ presetId: ids.preset, name: 'Mining' }],
  capacity: { massGrams: 27_000, massCapacityGrams: 100_000, volumeMilliliters: 30_800, volumeCapacityMilliliters: 200_000 },
  power: { used: 0, capacity: 20 },
  nearbyStations: [
    { stationId: ids.station, name: { en: 'Sol Station', ru: 'Станция Солнца' }, inventory: [{ itemCode: 'ORE', quantity: 8 }] }
  ]
}

const calculation = {
  massGrams: 27_000,
  massCapacityGrams: 100_000,
  volumeMilliliters: 30_800,
  volumeCapacityMilliliters: 200_000,
  powerUsed: 0,
  powerCapacity: 20
}
type CommandName =
  | 'mmoomm.ship.operations.snapshot'
  | 'mmoomm.ship.inventory.transfer'
  | 'mmoomm.ship.fitting.preview'
  | 'mmoomm.ship.fitting.apply'
  | 'mmoomm.ship.fitting.preset.save'
  | 'mmoomm.ship.fitting.preset.apply'

describe('MMOOMM ship operations panel', () => {
  let container: HTMLElement
  let client: MmoommShipOperationsPanelClient
  let execute: ReturnType<typeof vi.fn>
  let panel: ReturnType<typeof createMmoommShipOperationsPanel>

  beforeEach(async () => {
    container = document.createElement('div')
    document.body.append(container)
    let counter = 10
    execute = vi.fn(async (command: { commandName: CommandName; operationId: string }) => {
      const kind = {
        'mmoomm.ship.operations.snapshot': 'snapshot',
        'mmoomm.ship.inventory.transfer': 'transfer',
        'mmoomm.ship.fitting.apply': 'fit-applied',
        'mmoomm.ship.fitting.preset.save': 'preset-saved',
        'mmoomm.ship.fitting.preset.apply': 'preset-applied'
      } as const
      return {
        contractVersion: 1,
        operationId: command.operationId,
        status: 'completed',
        result:
          command.commandName === 'mmoomm.ship.fitting.preview'
            ? { kind: 'fit-preview', valid: true, calculation }
            : { kind: kind[command.commandName], snapshot }
      }
    })
    client = {
      execute,
      createOperationId: () => `019b0000-0000-7000-8000-${String(counter++).padStart(12, '0')}`
    }
    panel = createMmoommShipOperationsPanel({ container, client, shipId: ids.ship, locale: 'en' })
    await vi.waitFor(() => expect(container.querySelector('[data-mmoomm-ship-operations]')).not.toBeNull())
    await vi.waitFor(() => expect(container.textContent).toContain('Scout'))
  })

  afterEach(() => {
    panel.dispose()
    container.remove()
  })

  it('localizes display names and keeps raw IDs and item codes out of visible text', () => {
    expect(container.textContent).toContain('Raw ore')
    expect(container.textContent).toContain('Sol Station')
    expect(container.textContent).not.toContain(ids.ship)
    expect(container.textContent).not.toContain(ids.station)
    expect(container.textContent).not.toContain('MINING_LASER')
  })

  it('renders the panel copy in Russian', async () => {
    const russianContainer = document.createElement('div')
    document.body.append(russianContainer)
    const russianPanel = createMmoommShipOperationsPanel({ container: russianContainer, client, shipId: ids.ship, locale: 'ru' })
    await vi.waitFor(() => expect(russianContainer.textContent).toContain('Буровой лазер'))

    expect(russianContainer.textContent).toContain('Буровой лазер')
    expect(russianContainer.textContent).not.toContain('MINING_LASER')
    russianPanel.dispose()
    russianContainer.remove()
  })

  it('submits cargo transfer through the semantic form submit path', async () => {
    const transferForm = container.querySelector('form')
    expect(transferForm).not.toBeNull()
    transferForm?.requestSubmit()

    await vi.waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({
          commandName: 'mmoomm.ship.inventory.transfer',
          payload: { shipId: ids.ship, stationId: ids.station, direction: 'to_ship', itemCode: 'ORE', quantity: 1 }
        })
      )
    )
  })

  it('applies an unsaved fitting draft using the server-authoritative command', async () => {
    const selects = container.querySelectorAll('select')
    const slotSelect = selects[3]
    expect(slotSelect).toBeDefined()
    if (!slotSelect) return
    slotSelect.value = 'MINING_LASER'
    const fittingForm = container.querySelectorAll('form')[1]
    fittingForm?.requestSubmit()

    await vi.waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({
          commandName: 'mmoomm.ship.fitting.apply',
          payload: { shipId: ids.ship, assignments: [{ slotCode: 'high-1', itemCode: 'MINING_LASER' }] }
        })
      )
    )
  })

  it('preserves an intentionally cleared fitting slot after preview rerenders the panel', async () => {
    const equippedSnapshot = {
      ...snapshot,
      fitting: [
        {
          slotCode: 'high-1',
          slotName: { en: 'High slot', ru: 'Верхний слот' },
          itemCode: 'MINING_LASER',
          itemName: { en: 'Mining laser', ru: 'Буровой лазер' }
        }
      ]
    }
    let counter = 50
    const equippedClient: MmoommShipOperationsPanelClient = {
      execute: vi.fn(async (command) => ({
        contractVersion: 1,
        operationId: command.operationId,
        status: 'completed',
        result:
          command.commandName === 'mmoomm.ship.fitting.preview'
            ? { kind: 'fit-preview', valid: true, calculation }
            : { kind: 'snapshot', snapshot: equippedSnapshot }
      })),
      createOperationId: () => `019b0000-0000-7000-8000-${String(counter++).padStart(12, '0')}`
    }
    const equippedContainer = document.createElement('div')
    document.body.append(equippedContainer)
    const equippedPanel = createMmoommShipOperationsPanel({
      container: equippedContainer,
      client: equippedClient,
      shipId: ids.ship,
      locale: 'en'
    })

    try {
      await vi.waitFor(() => expect(equippedContainer.querySelectorAll('select')[3]?.value).toBe('MINING_LASER'))
      const slotSelect = equippedContainer.querySelectorAll<HTMLSelectElement>('select')[3]
      if (!slotSelect) throw new Error('The fitting slot control was not rendered.')
      slotSelect.value = ''
      slotSelect.dispatchEvent(new Event('change', { bubbles: true }))
      const preview = equippedContainer.querySelectorAll('form')[1]?.querySelector<HTMLButtonElement>('button[type="button"]')
      preview?.click()

      await vi.waitFor(() =>
        expect(equippedClient.execute).toHaveBeenCalledWith(
          expect.objectContaining({
            commandName: 'mmoomm.ship.fitting.preview',
            payload: { shipId: ids.ship, assignments: [{ slotCode: 'high-1', itemCode: null }] }
          })
        )
      )
      await vi.waitFor(() => expect(equippedContainer.querySelectorAll<HTMLSelectElement>('select')[3]?.value).toBe(''))
    } finally {
      equippedPanel.dispose()
      equippedContainer.remove()
    }
  })

  it('saves and applies a named preset using separate server commands', async () => {
    const presetForm = container.querySelectorAll('form')[2]
    const nameInput = presetForm?.querySelector('input')
    expect(nameInput).not.toBeNull()
    if (!presetForm || !nameInput) return
    nameInput.value = 'Mining fit'
    presetForm.requestSubmit()

    await vi.waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({
          commandName: 'mmoomm.ship.fitting.preset.save',
          payload: { shipId: ids.ship, name: 'Mining fit', assignments: [{ slotCode: 'high-1', itemCode: null }] }
        })
      )
    )
    await vi.waitFor(() => expect(container.querySelector('[role="status"]')?.textContent).toBe('Fitting preset saved.'))

    const presetSelect = presetForm.querySelector('select')
    expect(presetSelect).not.toBeNull()
    if (!presetSelect) return
    const applyPreset = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Apply preset')
    expect(applyPreset).toBeDefined()
    await vi.waitFor(() => expect(applyPreset?.disabled).toBe(false))
    presetSelect.value = ids.preset
    applyPreset?.click()
    await vi.waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({
          commandName: 'mmoomm.ship.fitting.preset.apply',
          payload: { shipId: ids.ship, presetId: ids.preset }
        })
      )
    )
  })

  it('disposes its PCUI controls and generated DOM', () => {
    panel.dispose()

    expect(container.querySelector('[data-mmoomm-ship-operations]')).toBeNull()
  })
})
