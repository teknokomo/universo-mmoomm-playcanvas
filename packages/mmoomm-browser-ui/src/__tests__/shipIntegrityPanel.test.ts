import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommShipIntegrityPanel,
  type MmoommShipIntegrityPanelClient,
  type MmoommShipIntegrityRuntimeCommand,
  type MmoommShipIntegritySnapshot
} from '../shipIntegrityPanel.js'

const operationIds = [
  '019f0000-0000-7000-8000-000000000301',
  '019f0000-0000-7000-8000-000000000302',
  '019f0000-0000-7000-8000-000000000303',
  '019f0000-0000-7000-8000-000000000304'
]

const createSnapshot = (overrides: Partial<MmoommShipIntegritySnapshot> = {}): MmoommShipIntegritySnapshot => ({
  shipName: 'Wayfarer',
  systemName: { en: 'Sol', ru: 'Солнце' },
  revision: 7,
  serverNowMs: 1_000,
  integrity: 60,
  maxIntegrity: 100,
  defenseRating: 25,
  disabled: false,
  assetRetained: true,
  hazard: {
    name: { en: 'Dust storm', ru: 'Пылевая буря' },
    description: { en: 'A controlled test of hull protection.', ru: 'Контролируемая проверка защиты корпуса.' },
    damagePerActivation: 10,
    cooldownMs: 30_000,
    lastActivatedAtMs: null
  },
  repair: {
    available: true,
    name: { en: 'Hull service', ru: 'Ремонт корпуса' },
    description: { en: 'Restores integrity using cargo materials.', ru: 'Восстанавливает целостность за материалы из трюма.' },
    stationName: { en: 'Sol repair dock', ru: 'Ремонтный док Солнца' },
    maximumRestorableIntegrity: 5,
    materials: [
      { name: { en: 'Alloy', ru: 'Сплав' }, costPerIntegrity: 2, availableQuantity: 15 },
      { name: { en: 'Power cell', ru: 'Энергоячейка' }, costPerIntegrity: 3, availableQuantity: 15 }
    ]
  },
  history: [
    {
      kind: 'damage',
      occurredAtMs: 900,
      integrityBefore: 70,
      integrityAfter: 60,
      damageApplied: 10
    }
  ],
  ...overrides
})

const createContainer = (): HTMLDivElement => {
  const container = document.createElement('div')
  document.body.append(container)
  return container
}

const findAction = (container: HTMLElement, action: string): HTMLButtonElement => {
  const button = container.querySelector<HTMLButtonElement>(`[data-mmoomm-ship-integrity-action="${action}"]`)
  if (!button) throw new Error(`Missing ship integrity action: ${action}`)
  return button
}

describe('MMOOMM ship integrity panel', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('renders localized ship, system, hazard, repair and history text without internal identifiers', async () => {
    const container = createContainer()
    const client: MmoommShipIntegrityPanelClient = {
      createOperationId: () => operationIds[0]!,
      execute: vi.fn(async () => ({ result: { kind: 'snapshot', snapshot: createSnapshot() } }))
    }
    const panel = createMmoommShipIntegrityPanel({ container, client, locale: 'ru' })

    await vi.waitFor(() => expect(container.textContent).toContain('Целостность: 60 / 100'))
    expect(container.textContent).toContain('Корабль: Wayfarer')
    expect(container.textContent).toContain('Текущая система: Солнце')
    expect(container.textContent).toContain('Пылевая буря')
    expect(container.textContent).toContain('Ремонтный док Солнца')
    expect(container.textContent).toContain('Недавние изменения целостности')
    expect(container.textContent).not.toContain('ship-001')
    expect(container.textContent).not.toContain('REVISION_CONFLICT')
    panel.dispose()
  })

  it('enables repair only with the server station and sufficient cargo, then sends an intent and reloads', async () => {
    const container = createContainer()
    let snapshot = createSnapshot()
    let operationIndex = 0
    const commands: MmoommShipIntegrityRuntimeCommand[] = []
    const client: MmoommShipIntegrityPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[3]!,
      execute: vi.fn(async (command) => {
        commands.push(command)
        if (command.commandName === 'mmoomm.ship-integrity.snapshot') {
          return { result: { kind: 'snapshot', snapshot } }
        }
        snapshot = { ...snapshot, revision: 8, integrity: 65 }
        return { result: { kind: 'repaired', snapshot } }
      })
    }
    const panel = createMmoommShipIntegrityPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(findAction(container, 'repair').disabled).toBe(false))
    expect(container.textContent).toContain('Maximum repair with current cargo: 5 integrity points')

    findAction(container, 'repair').click()
    await vi.waitFor(() => expect(container.textContent).toContain('Repair completed. Ship status was refreshed.'))

    const repairCommand = commands.find((command) => command.commandName === 'mmoomm.ship-integrity.repair')
    expect(repairCommand?.payload).toEqual({ expectedRevision: 7, integrityPoints: 5 })
    expect(repairCommand?.payload).not.toHaveProperty('position')
    expect(repairCommand?.payload).not.toHaveProperty('x')
    expect(commands.filter((command) => command.commandName === 'mmoomm.ship-integrity.snapshot')).toHaveLength(2)
    panel.dispose()
  })

  it('keeps actions busy during a request and localizes revision conflicts after refreshing', async () => {
    const container = createContainer()
    let resolveHazard!: (value: unknown) => void
    const hazardResponse = new Promise<unknown>((resolve) => {
      resolveHazard = resolve
    })
    let operationIndex = 0
    let snapshotCalls = 0
    const commands: MmoommShipIntegrityRuntimeCommand[] = []
    const client: MmoommShipIntegrityPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[3]!,
      execute: vi.fn((command) => {
        commands.push(command)
        if (command.commandName === 'mmoomm.ship-integrity.snapshot') {
          snapshotCalls += 1
          return Promise.resolve({ result: { kind: 'snapshot', snapshot: createSnapshot({ revision: snapshotCalls + 6 }) } })
        }
        return hazardResponse
      })
    }
    const panel = createMmoommShipIntegrityPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(findAction(container, 'trigger-hazard').disabled).toBe(false))

    findAction(container, 'trigger-hazard').click()
    await vi.waitFor(() => expect(findAction(container, 'trigger-hazard').disabled).toBe(true))
    expect(findAction(container, 'repair').disabled).toBe(true)

    resolveHazard({ status: 'failed', error: { code: 'REVISION_CONFLICT' } })
    await vi.waitFor(() => expect(container.textContent).toContain('Ship data changed in another session. The latest status was loaded.'))
    expect(snapshotCalls).toBe(2)
    const hazardCommand = commands.find((command) => command.commandName === 'mmoomm.ship-integrity.trigger-hazard')
    expect(hazardCommand?.payload).toEqual({ expectedRevision: 7 })
    expect(hazardCommand?.payload).not.toHaveProperty('coordinates')
    panel.dispose()
  })

  it('keeps repair disabled when the server reports no station or insufficient cargo', async () => {
    const container = createContainer()
    const client: MmoommShipIntegrityPanelClient = {
      createOperationId: () => operationIds[0]!,
      execute: vi.fn(async () => ({
        result: {
          kind: 'snapshot',
          snapshot: createSnapshot({
            repair: {
              ...createSnapshot().repair,
              available: false,
              stationName: null,
              maximumRestorableIntegrity: 0,
              materials: createSnapshot().repair.materials.map((material) => ({ ...material, availableQuantity: 0 }))
            }
          })
        }
      }))
    }
    const panel = createMmoommShipIntegrityPanel({ container, client, locale: 'en' })

    await vi.waitFor(() => expect(findAction(container, 'repair').disabled).toBe(true))
    expect(container.textContent).toContain('No authorized repair station is available at the current location.')
    panel.dispose()
  })

  it('exposes an authoritative refresh hook for controller runtime events', async () => {
    const container = createContainer()
    const client: MmoommShipIntegrityPanelClient = {
      createOperationId: (() => {
        let index = 0
        return () => operationIds[index++] ?? operationIds[3]!
      })(),
      execute: vi.fn(async () => ({ result: { kind: 'snapshot', snapshot: createSnapshot() } }))
    }
    const panel = createMmoommShipIntegrityPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(client.execute).toHaveBeenCalledTimes(1))

    panel.refresh()
    await vi.waitFor(() => expect(client.execute).toHaveBeenCalledTimes(2))
    panel.dispose()
  })
})
