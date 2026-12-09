import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayCanvasWidgetController } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import type { MmoommStructurePlacementSnapshot } from '@teknokomo/mmoomm-contracts'
import type { MmoommLogisticsCommand, MmoommLogisticsPanelClient, MmoommLogisticsSnapshot } from '../logisticsPanel.js'
import { createMmoommBrowserUi } from '../createMmoommBrowserUi.js'
import type { MmoommStructurePlacementPanelClient } from '../structurePlacementPanel.js'
import { cleanupBrowserUi, createContainer, createController, findButton, mount, text, createSnapshot } from './browserUiTestFixtures.js'

afterEach(cleanupBrowserUi)

describe('MMOOMM browser UI artifact', () => {
  it('updates from controller subscriptions and disposes controls, listeners, styles, and subscription', () => {
    const fixture = createController()
    const container = createContainer()
    const { handle } = mount({ container, controller: fixture.controller })
    expect(fixture.subscriberCount()).toBe(1)
    const oldAction = findButton(container, 'Economy')

    const updated = createSnapshot()
    updated.status = { ...updated.status, message: text('connected-again', 'Connected again', 'Снова подключено') }
    fixture.publish(updated)
    expect(container.textContent).toContain('Connected again')
    expect(findButton(container, 'Economy')).toBe(oldAction)

    const countBeforeDispose = fixture.inputs.length
    handle.dispose()
    expect(fixture.subscriberCount()).toBe(0)
    expect(container.childElementCount).toBe(0)
    expect(document.querySelector('[data-mmoomm-browser-ui-style]')).toBeNull()
    oldAction.click()
    fixture.publish(createSnapshot())
    expect(fixture.inputs).toHaveLength(countBeforeDispose)
  })

  it('refreshes world structures on placement events and realtime recovery, then unsubscribes', async () => {
    const fixture = createController()
    const eventListeners = new Map<string, () => void>()
    const controller = Object.assign(fixture.controller, {
      subscribeMmoommRuntimeEvent: (type: 'mmoomm_ship_integrity_updated' | 'mmoomm_structure_placement_updated', listener: () => void) => {
        eventListeners.set(type, listener)
        return () => eventListeners.delete(type)
      }
    })
    const placementSnapshot: MmoommStructurePlacementSnapshot = {
      revision: 1,
      serverNowMs: 2_000,
      worldName: { en: 'Sol', ru: 'Солнце' },
      blueprints: [],
      placements: []
    }
    const placementClient: MmoommStructurePlacementPanelClient = {
      createOperationId: () => '019f0000-0000-7000-8000-000000000221',
      execute: vi.fn(async () => ({ result: { kind: 'snapshot', ...placementSnapshot } }))
    }
    const container = createContainer()
    const { handle } = mount({ container, controller, structurePlacementClient: placementClient })

    await vi.waitFor(() => expect(placementClient.execute).toHaveBeenCalledTimes(1))
    eventListeners.get('mmoomm_structure_placement_updated')?.()
    await vi.waitFor(() => expect(placementClient.execute).toHaveBeenCalledTimes(2))

    const reconnecting = createSnapshot()
    reconnecting.status = { ...reconnecting.status, id: 'reconnecting' }
    fixture.publish(reconnecting)
    const restored = createSnapshot()
    restored.status = { ...restored.status, id: 'restored' }
    fixture.publish(restored)
    await vi.waitFor(() => expect(placementClient.execute).toHaveBeenCalledTimes(3))

    handle.dispose()
    expect(eventListeners.has('mmoomm_structure_placement_updated')).toBe(false)
  })

  it('refreshes each open logistics panel on shipment events and unsubscribes on dispose', async () => {
    const fixture = createController()
    const eventListeners = new Set<() => void>()
    const controller = Object.assign(fixture.controller, {
      subscribeMmoommRuntimeEvent: (_type: 'mmoomm_logistics_shipment_updated', listener: () => void) => {
        eventListeners.add(listener)
        return () => {
          eventListeners.delete(listener)
        }
      }
    })
    const snapshot: MmoommLogisticsSnapshot = {
      kind: 'snapshot',
      revision: 1,
      reconnectRequired: false,
      carrier: { name: { en: 'Hauler', ru: 'Транспортник' }, capacityUnits: 10 },
      source: { name: { en: 'Depot', ru: 'Склад' } },
      destinations: [],
      inventory: [],
      shipments: []
    }
    const createClient = () => {
      let operationCounter = 1
      const execute = vi.fn<MmoommLogisticsPanelClient['execute']>(async (command: MmoommLogisticsCommand) => ({
        contractVersion: 1,
        operationId: command.operationId,
        status: 'completed',
        result: command.commandName === 'mmoomm.logistics.snapshot' ? snapshot : { accepted: true }
      }))
      return {
        execute,
        client: {
          execute,
          createOperationId: () => '019f0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0')
        } satisfies MmoommLogisticsPanelClient
      }
    }
    const first = createClient()
    const second = createClient()
    const firstContainer = createContainer()
    const secondContainer = createContainer()
    const firstMount = mount({ container: firstContainer, controller, logisticsClient: first.client })
    const secondMount = mount({ container: secondContainer, controller, logisticsClient: second.client })

    await vi.waitFor(() => {
      expect(first.execute).toHaveBeenCalledTimes(1)
      expect(second.execute).toHaveBeenCalledTimes(1)
    })
    expect(eventListeners.size).toBe(2)

    for (const listener of [...eventListeners]) listener()
    await vi.waitFor(() => {
      expect(first.execute).toHaveBeenCalledTimes(2)
      expect(second.execute).toHaveBeenCalledTimes(2)
    })

    firstMount.handle.dispose()
    expect(eventListeners.size).toBe(1)
    for (const listener of [...eventListeners]) listener()
    await vi.waitFor(() => expect(second.execute).toHaveBeenCalledTimes(3))
    expect(first.execute).toHaveBeenCalledTimes(2)

    secondMount.handle.dispose()
    expect(eventListeners.size).toBe(0)
  })

  it('renders localized fallback states for missing and malformed controllers and recovers from malformed snapshots', () => {
    const missing = createContainer()
    mount({ container: missing, locale: 'ru' })
    expect(missing.textContent).toContain('Игровой интерфейс недоступен')
    expect(missing.querySelector('.mmoomm-browser-ui__workspace')?.hasAttribute('hidden')).toBe(true)

    const invalidController = createContainer()
    mount({ container: invalidController, controller: {} as PlayCanvasWidgetController, locale: 'en' })
    expect(invalidController.textContent).toContain('The game interface is unavailable')

    const fixture = createController()
    const recoverable = createContainer()
    mount({ container: recoverable, controller: fixture.controller })
    fixture.publish({ actions: 'not-an-array' })
    expect(recoverable.textContent).toContain('The game interface is unavailable')
    fixture.publish(createSnapshot())
    expect(recoverable.textContent).toContain('Realtime connected')
    expect(recoverable.querySelectorAll('button').length).toBeGreaterThan(0)
  })

  it('rejects a missing DOM container instead of creating detached controls', () => {
    expect(() => createMmoommBrowserUi({ container: null as unknown as HTMLElement })).toThrow(TypeError)
  })
})
