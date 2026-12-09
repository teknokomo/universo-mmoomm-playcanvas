import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MmoommStructurePlacementRuntimeCommand, MmoommStructurePlacementSnapshot } from '@teknokomo/mmoomm-contracts'
import { createMmoommStructurePlacementPanel, type MmoommStructurePlacementPanelClient } from '../structurePlacementPanel.js'

const operationIds = [
  '019f0000-0000-7000-8000-000000000201',
  '019f0000-0000-7000-8000-000000000202',
  '019f0000-0000-7000-8000-000000000203',
  '019f0000-0000-7000-8000-000000000204',
  '019f0000-0000-7000-8000-000000000205',
  '019f0000-0000-7000-8000-000000000206',
  '019f0000-0000-7000-8000-000000000207',
  '019f0000-0000-7000-8000-000000000208'
]

const createSnapshot = (): MmoommStructurePlacementSnapshot => ({
  revision: 0,
  serverNowMs: 1_000,
  worldName: { en: 'Sol', ru: 'Солнце' },
  blueprints: [
    {
      blueprintCode: 'orbital-factory',
      name: { en: 'Orbital factory', ru: 'Орбитальная фабрика' },
      description: { en: 'A small remote factory.', ru: 'Небольшая удалённая фабрика.' },
      availableAtCurrentPosition: true,
      costs: [
        {
          itemName: { en: 'Alloy', ru: 'Сплав' },
          requiredQuantity: 2,
          availableQuantity: 5
        }
      ]
    }
  ],
  placements: []
})

describe('MMOOMM structure placement panel', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('submits a blueprint intent without sending client coordinates and refreshes the placement list', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let snapshot = createSnapshot()
    let operationIndex = 0
    const commands: MmoommStructurePlacementRuntimeCommand[] = []
    const client: MmoommStructurePlacementPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[2]!,
      execute: vi.fn(async (command) => {
        commands.push(command)
        if (command.commandName === 'mmoomm.structure-placement.snapshot') {
          return { result: { kind: 'snapshot', ...snapshot } }
        }
        snapshot = {
          ...snapshot,
          revision: 1,
          blueprints: snapshot.blueprints.map((blueprint) => ({
            ...blueprint,
            costs: blueprint.costs.map((cost) => ({ ...cost, availableQuantity: 3 }))
          })),
          placements: [
            {
              placementId: operationIds[2]!,
              blueprintCode: 'orbital-factory',
              zoneCode: 'orbital-field',
              position: { x: 10_000, y: 0, z: -20_000 },
              collisionRadiusMm: 1_000,
              name: { en: 'Orbital factory', ru: 'Орбитальная фабрика' },
              placedAtMs: 1_001
            }
          ]
        }
        return {
          contractVersion: 1,
          operationId: command.operationId,
          status: 'completed',
          result: { kind: 'placed', revision: 1, replayed: false }
        }
      })
    }
    const onSnapshot = vi.fn<(value: MmoommStructurePlacementSnapshot) => void>()
    const panel = createMmoommStructurePlacementPanel({ container, client, locale: 'en', onSnapshot })

    await vi.waitFor(() => expect(container.textContent).toContain('Orbital factory'))
    await vi.waitFor(() => expect(onSnapshot).toHaveBeenCalledWith(expect.objectContaining(createSnapshot())))
    expect(container.textContent).not.toContain('orbital-factory')
    const placeButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Place at current ship position')
    )
    placeButton?.click()

    await vi.waitFor(() => expect(container.textContent).toContain('Structure placed.'))
    expect(onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining(snapshot))
    expect(commands).toContainEqual(
      expect.objectContaining({
        commandName: 'mmoomm.structure-placement.place',
        payload: { blueprintCode: 'orbital-factory' },
        operationId: operationIds[1],
        scope: 'runtime'
      })
    )
    const placementCommand = commands.find((command) => command.commandName === 'mmoomm.structure-placement.place')
    expect(placementCommand?.payload).not.toHaveProperty('position')
    panel.dispose()
  })

  it('localizes an empty world in Russian and hides internal blueprint codes', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const client: MmoommStructurePlacementPanelClient = {
      createOperationId: () => operationIds[0],
      execute: vi.fn(async () => ({
        result: {
          kind: 'snapshot',
          ...createSnapshot(),
          blueprints: [],
          worldName: { en: 'Sol', ru: 'Солнце' }
        }
      }))
    }
    const panel = createMmoommStructurePlacementPanel({ container, client, locale: 'ru' })

    await vi.waitFor(() => expect(container.textContent).toContain('Здесь нет доступных проектов сооружений.'))
    expect(container.textContent).toContain('Солнце')
    expect(container.textContent).not.toContain('orbital-factory')
    panel.dispose()
  })

  it('coalesces refresh requests received while a snapshot is loading', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let resolveInitialSnapshot: ((value: unknown) => void) | null = null
    const initialSnapshot = new Promise<unknown>((resolve) => {
      resolveInitialSnapshot = resolve
    })
    let operationIndex = 0
    const client: MmoommStructurePlacementPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[4]!,
      execute: vi
        .fn()
        .mockImplementationOnce(() => initialSnapshot)
        .mockResolvedValue({ result: { kind: 'snapshot', ...createSnapshot() } })
    }
    const onSnapshot = vi.fn<(value: MmoommStructurePlacementSnapshot) => void>()
    const panel = createMmoommStructurePlacementPanel({ container, client, locale: 'en', onSnapshot })

    panel.refresh()
    panel.refresh()
    expect(client.execute).toHaveBeenCalledTimes(1)

    resolveInitialSnapshot?.({ result: { kind: 'snapshot', ...createSnapshot() } })
    await vi.waitFor(() => expect(client.execute).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(onSnapshot).toHaveBeenCalledTimes(2))
    panel.dispose()
  })

  it('keeps stale placement actions disabled after a failed refresh and enables them after recovery', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let requestCount = 0
    const client: MmoommStructurePlacementPanelClient = {
      createOperationId: () => operationIds[requestCount++] ?? operationIds[7]!,
      execute: vi.fn(async () => {
        if (requestCount === 2) throw new Error('NETWORK_UNAVAILABLE')
        return { result: { kind: 'snapshot', ...createSnapshot() } }
      })
    }
    const panel = createMmoommStructurePlacementPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(container.textContent).toContain('Orbital factory'))

    panel.refresh()
    await vi.waitFor(() => expect(container.textContent).toContain('Structure placement is unavailable. Refresh and try again.'))
    const placeButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Place at current ship position')
    )
    const refreshButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Refresh')
    )
    expect(placeButton?.disabled).toBe(true)
    expect(refreshButton?.disabled).toBe(false)

    panel.refresh()
    await vi.waitFor(() => expect(requestCount).toBe(3))
    await vi.waitFor(() => {
      const recoveredButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
        button.textContent?.includes('Place at current ship position')
      )
      expect(recoveredButton?.disabled).toBe(false)
    })
    panel.dispose()
  })

  it('does not report placement success for an unknown command result', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const snapshot = createSnapshot()
    let operationIndex = 0
    const client: MmoommStructurePlacementPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[7]!,
      execute: vi.fn(async (command) => {
        if (command.commandName === 'mmoomm.structure-placement.snapshot') {
          return { contractVersion: 1, operationId: command.operationId, status: 'completed', result: { kind: 'snapshot', ...snapshot } }
        }
        return { contractVersion: 1, operationId: command.operationId, status: 'completed', result: { kind: 'unknown' } }
      })
    }
    const panel = createMmoommStructurePlacementPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(container.textContent).toContain('Orbital factory'))
    const placeButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Place at current ship position')
    )
    placeButton?.click()

    await vi.waitFor(() => expect(container.textContent).toContain('The placement could not be confirmed. Refresh before trying again.'))
    expect(container.textContent).not.toContain('Structure placed.')
    expect(client.execute).toHaveBeenCalledTimes(3)
    panel.dispose()
  })

  it('refreshes after a rejected placement and keeps the localized reason visible', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let operationIndex = 0
    const client: MmoommStructurePlacementPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[7]!,
      execute: vi.fn(async (command) => {
        if (command.commandName === 'mmoomm.structure-placement.snapshot') {
          return { result: { kind: 'snapshot', ...createSnapshot() } }
        }
        return { status: 'failed', code: 'PLACEMENT_COLLISION' }
      })
    }
    const panel = createMmoommStructurePlacementPanel({ container, client, locale: 'en' })
    await vi.waitFor(() => expect(container.textContent).toContain('Orbital factory'))
    const placeButton = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Place at current ship position')
    )
    placeButton?.click()

    await vi.waitFor(() => expect(container.textContent).toContain('There is not enough clear space at the current position.'))
    expect(client.execute).toHaveBeenCalledTimes(3)
    panel.dispose()
  })
})
