import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMmoommRemoteFactoryPanel, type MmoommRuntimeCommandClient, type RemoteFactoryCommand } from '../remoteFactoryPanel.js'

const siteId = '019b0000-0000-7000-8000-000000000001'
const factoryId = '019b0000-0000-7000-8000-000000000002'
const site = {
  siteId,
  name: { en: 'Mars Orbital Works', ru: 'Орбитальная верфь Марса' },
  worldName: { en: 'Sol', ru: 'Солнце' },
  available: true,
  recipe: {
    inputs: [{ name: { en: 'Ore', ru: 'Руда' }, unitsPerCycle: 2 }],
    output: { name: { en: 'Alloy', ru: 'Сплав' }, unitsPerCycle: 1 },
    productionCyclesPerHour: 60
  }
}
const factory = {
  factoryId,
  siteId,
  siteName: site.name,
  worldName: site.worldName,
  status: 'paused',
  revision: 3,
  powerUnits: 5,
  fuelUnits: 4,
  queuedCycles: 4,
  outputBufferUnits: 2,
  outputResourceName: { en: 'Alloy', ru: 'Сплав' },
  resources: [{ resourceId: 'ORE', name: { en: 'Ore', ru: 'Руда' }, units: 8, maxSupplyUnits: 500 }],
  maxSupplyPowerUnits: 200,
  maxSupplyFuelUnits: 100
}
const shipInventory = [
  { itemCode: 'ORE', name: { en: 'Ore', ru: 'Руда' }, quantity: 8 },
  { itemCode: 'POWER_CELL', name: { en: 'Power cell', ru: 'Энергоячейка' }, quantity: 4 },
  { itemCode: 'FUEL', name: { en: 'Fuel', ru: 'Топливо' }, quantity: 3 }
]
const snapshot = (factories: readonly unknown[] = []) => ({ kind: 'snapshot', sites: [site], factories, shipInventory })

describe('MMOOMM remote factory panel', () => {
  let container: HTMLElement
  let client: MmoommRuntimeCommandClient
  let execute: ReturnType<typeof vi.fn>
  let panel: ReturnType<typeof createMmoommRemoteFactoryPanel>
  let commandCounter: number

  beforeEach(async () => {
    container = document.createElement('div')
    document.body.append(container)
    commandCounter = 20
    execute = vi.fn(async (_command: RemoteFactoryCommand) => snapshot())
    client = {
      execute,
      createOperationId: () => `019b0000-0000-7000-8000-${String(commandCounter++).padStart(12, '0')}`
    }
    panel = createMmoommRemoteFactoryPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(container.textContent).toContain('Mars Orbital Works'))
    await vi.waitFor(() =>
      expect(container.querySelector('.mmoomm-browser-ui__remote-factories > p')?.textContent).toBe('Factory data is up to date.')
    )
  })

  afterEach(() => {
    panel.dispose()
    container.remove()
  })

  it('shows public sites and installs through the generic host command with a UUIDv7 key', async () => {
    const next = snapshot([factory])
    execute.mockResolvedValueOnce(next)
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-site button')?.click()
    await vi.waitFor(() => expect(execute).toHaveBeenCalledTimes(2))
    const command = execute.mock.calls[1]?.[0] as RemoteFactoryCommand
    expect(command).toMatchObject({
      contractVersion: 1,
      scope: 'runtime',
      commandName: 'mmoomm.remote-factory.initialize',
      payload: { siteId }
    })
    expect(command.operationId).toMatch(/^[0-9a-f-]{36}$/iu)
    expect(command.operationId.split('-')[2]?.[0]).toBe('7')
    await vi.waitFor(() => expect(container.textContent).toContain('Alloy'))
    expect(container.querySelector('.mmoomm-browser-ui__remote-factory-site p')?.textContent).toBe('Sol · Orbital operation')
    expect(container.textContent).not.toContain(factoryId)
    expect(container.textContent).not.toContain(siteId)
    expect(container.textContent).not.toContain('ORE')
    expect(
      [...container.querySelectorAll<HTMLInputElement>('.mmoomm-browser-ui__remote-factory-supply input')].map((input) => input.max)
    ).toEqual(['8', '4', '3'])
  })

  it('supports queue, start, pause, resume, recovery, restart and collection actions', async () => {
    execute.mockImplementation(async () => snapshot([factory]))
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-site button')?.click()
    await vi.waitFor(() => expect(container.querySelectorAll('.mmoomm-browser-ui__remote-factory-card button').length).toBeGreaterThan(4))
    const cycles = container.querySelector<HTMLInputElement>('[data-factory-cycles]')
    if (cycles) cycles.value = '6'
    const performAction = async (label: string): Promise<void> => {
      if (label === 'Resume') {
        const supplyInputs = container.querySelectorAll<HTMLInputElement>('.mmoomm-browser-ui__remote-factory-supply input')
        if (supplyInputs[0]) supplyInputs[0].value = '5'
        if (supplyInputs[1]) supplyInputs[1].value = '3'
        if (supplyInputs[2]) supplyInputs[2].value = '2'
      }
      const priorCalls = execute.mock.calls.length
      const card = container.querySelector('.mmoomm-browser-ui__remote-factory-card')
      const button = [...(card?.querySelectorAll('button') ?? [])].find((candidate) => candidate.textContent === label)
      if (button) {
        button.disabled = false
        button.click()
        await vi.waitFor(() => expect(execute.mock.calls.length).toBeGreaterThan(priorCalls))
        await vi.waitFor(() =>
          expect(container.querySelector('.mmoomm-browser-ui__remote-factories > p')?.textContent).toBe('Factory operation completed.')
        )
      }
    }
    await performAction('Queue cycles')
    for (const label of ['Start', 'Pause', 'Resume', 'Recover', 'Restart', 'Collect output']) await performAction(label)
    const operations = execute.mock.calls
      .map(([command]) => command as RemoteFactoryCommand)
      .filter((command) => command.commandName === 'mmoomm.remote-factory.operate')
    expect(operations.map((command) => command.payload.type)).toEqual(
      expect.arrayContaining(['enqueue', 'start', 'pause', 'resume', 'recover', 'restart', 'collect'])
    )
    expect(operations.every((command) => command.operationId.split('-')[2]?.[0] === '7')).toBe(true)
    expect(operations.find((command) => command.payload.type === 'enqueue')?.payload).toMatchObject({ factoryId, cycles: 6 })
    expect(operations.find((command) => command.payload.type === 'enqueue')?.payload.expectedRevision).toBe(3)
    expect(operations.find((command) => command.payload.type === 'resume')?.payload).toMatchObject({
      expectedRevision: 3,
      supply: { resources: { ORE: 5 }, powerUnits: 3, fuelUnits: 2 }
    })
    expect(operations.every((command) => command.payload.expectedRevision === 3)).toBe(true)
    for (const operation of operations.filter((command) => ['recover', 'restart'].includes(String(command.payload.type)))) {
      expect(operation.payload.supply).toEqual({ resources: {}, powerUnits: 0, fuelUnits: 0 })
    }
  })

  it('renders Russian copy, rejects malformed responses and disposes its PCUI DOM', async () => {
    const ruContainer = document.createElement('div')
    document.body.append(ruContainer)
    const badClient = {
      ...client,
      execute: vi.fn(async () => ({ kind: 'snapshot', sites: [{ ...site, siteId: 'not-an-id' }], factories: [] }))
    }
    const ruPanel = createMmoommRemoteFactoryPanel({ container: ruContainer, client: badClient, locale: 'ru' })
    await vi.waitFor(() => expect(ruContainer.textContent).toContain('Данные фабрик недоступны'))
    ruPanel.dispose()
    expect(ruContainer.querySelector('[data-mmoomm-remote-factories]')).toBeNull()
    ruContainer.remove()
  })

  it('does not report an explicitly rejected operation as complete after a fresh snapshot', async () => {
    execute.mockResolvedValueOnce({ status: 'failed', code: 'FACTORY_REVISION_CONFLICT' })
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-site button')?.click()

    await vi.waitFor(() =>
      expect(container.querySelector('.mmoomm-browser-ui__remote-factories > p')?.textContent).toBe(
        'The server rejected the factory operation. Refresh before continuing.'
      )
    )
    expect(execute).toHaveBeenCalledTimes(2)
    expect(container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-site button')?.disabled).toBe(true)
    expect(container.textContent).not.toContain('Factory operation completed.')
  })

  it('requires a fresh snapshot after an unconfirmed operation before enabling mutations again', async () => {
    execute.mockImplementation(async (command: RemoteFactoryCommand) => {
      if (command.commandName === 'mmoomm.remote-factory.snapshot' || command.commandName === 'mmoomm.remote-factory.initialize')
        return snapshot([factory])
      throw new Error('transport failure')
    })
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-site button')?.click()
    await vi.waitFor(() => expect(container.querySelector('.mmoomm-browser-ui__remote-factory-card')).not.toBeNull())
    const start = [...container.querySelectorAll<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-card button')].find(
      (button) => button.textContent === 'Start'
    )
    start?.click()
    await vi.waitFor(() => expect(container.textContent).toContain('could not be confirmed'))
    expect(
      [...container.querySelectorAll<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-card button')].some(
        (button) => !button.disabled
      )
    ).toBe(false)
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__remote-factories-toolbar button')?.click()
    await vi.waitFor(() =>
      expect(container.querySelector('.mmoomm-browser-ui__remote-factories > p')?.textContent).toBe('Factory data is up to date.')
    )
    expect(
      [...container.querySelectorAll<HTMLButtonElement>('.mmoomm-browser-ui__remote-factory-card button')].some(
        (button) => !button.disabled
      )
    ).toBe(true)
  })
})
