import { describe, expect, it, vi } from 'vitest'
import type { PlayCanvasWidgetApiRequest } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { createMmoommWidgetController } from '../adapter/widgetController.js'
import { formatAmount, formatOperationTimestamp } from '../adapter/widgetControllerText.js'

const operationId = '00000000-0000-7000-8000-000000000002'
const idempotencyKey = '00000000-0000-7000-8000-000000000001'

const economySummary = {
  wallet: { currency: 'CR', balance: 100 },
  cargo: [{ nomenclatureCode: 'ORE', nomenclatureName: 'Ore', quantity: 2, unit: 'Kg', massKg: 4 }],
  capacity: { usedKg: 4, maxKg: 50 },
  market: [
    { nomenclatureCode: 'ORE', nomenclatureName: 'Ore', side: 'sell' as const, price: 3, unit: 'Kg' },
    { nomenclatureCode: 'FUEL', nomenclatureName: 'Fuel', side: 'buy' as const, price: 5, unit: 'Liter' }
  ],
  operations: [],
  atStation: true,
  stationName: 'Home Station'
}

const createController = (
  request: (request: PlayCanvasWidgetApiRequest, signal?: AbortSignal) => Promise<unknown>,
  mining?: { updateFromState: ReturnType<typeof vi.fn>; onTargetStateChange: ReturnType<typeof vi.fn> }
) => {
  const invalidateQueryFamily = vi.fn(async () => undefined)
  const createUuidV7 = vi.fn(() => idempotencyKey)
  const controller = createMmoommWidgetController({
    runtimeAccessMode: 'member',
    applicationId: 'application-1',
    currentWorkspaceId: 'workspace-1',
    canControlScene: false,
    sceneObjects: [],
    hostCapabilities: {
      data: { request, invalidateQueryFamily },
      createUuidV7
    },
    mining: mining as never,
    moveToTarget: vi.fn(),
    stop: vi.fn(),
    cameraControl: vi.fn(),
    cameraDrag: vi.fn(),
    pickAt: () => null
  })

  return { controller, createUuidV7, invalidateQueryFamily }
}

const waitForEconomyDialog = async (controller: ReturnType<typeof createMmoommWidgetController>): Promise<void> => {
  await vi.waitFor(() => {
    expect(controller.getSnapshot().dialogs[0]?.sections.some((section) => section.id === 'wallet')).toBe(true)
  })
}

describe('MMOOMM product widget controller', () => {
  it('formats numeric and date values with the active application language', () => {
    vi.stubGlobal('document', { documentElement: { lang: 'ru' } })

    try {
      expect(formatAmount(12345.67)).toBe(new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(12345.67))
      const date = new Date('2026-12-04T10:00:00.000Z')
      expect(formatOperationTimestamp(date.toISOString())).toBe(
        new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('aborts overlapping mining refreshes and ignores responses from superseded requests', async () => {
    const deferred = <T>() => {
      let resolve!: (value: T) => void
      const promise = new Promise<T>((complete) => {
        resolve = complete
      })
      return { promise, resolve }
    }
    const responses = [deferred<unknown>(), deferred<unknown>()]
    let miningRequestIndex = 0
    const request = vi.fn((input: PlayCanvasWidgetApiRequest) => {
      if (input.path === '/economy/mining/state') return responses[miningRequestIndex++]!.promise
      return Promise.resolve(economySummary)
    })
    const updateFromState = vi.fn()
    const mining = {
      updateFromState,
      onTargetStateChange: vi.fn(() => () => undefined)
    }
    let onVisibilityChange: (() => void) | undefined
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: vi.fn((_event: string, listener: () => void) => {
        onVisibilityChange = listener
      }),
      removeEventListener: vi.fn()
    })
    const { controller } = createController(request, mining)
    const state = {
      asteroids: [],
      constants: {
        miningRadiusMeters: 20,
        miningCooldownMs: 300,
        chunkMassMinKg: 1,
        chunkMassMaxKg: 5,
        chunkVisualLifetimeMs: 1000,
        statePollMs: 10_000
      }
    }

    try {
      controller.start()
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
      onVisibilityChange?.()
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(4))

      const miningCalls = request.mock.calls.filter(([input]) => input.path === '/economy/mining/state')
      expect(miningCalls).toHaveLength(2)
      expect(miningCalls[0]?.[1]?.aborted).toBe(true)

      responses[1]!.resolve(state)
      await vi.waitFor(() => expect(updateFromState).toHaveBeenCalledTimes(1))
      responses[0]!.resolve(state)
      await Promise.resolve()
      await Promise.resolve()

      expect(updateFromState).toHaveBeenCalledTimes(1)
    } finally {
      controller.dispose()
      vi.unstubAllGlobals()
    }
  })

  it('normalizes named keyboard shortcuts before activating movement actions', () => {
    const moveToTarget = vi.fn()
    const stop = vi.fn()
    const controller = createMmoommWidgetController({
      runtimeAccessMode: 'member',
      canControlScene: true,
      sceneObjects: [
        { id: 'ship', role: 'mesh', position: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
        { id: 'station', role: 'mesh', position: { x: 10, y: 0, z: -5 }, scale: { x: 2, y: 2, z: 2 } }
      ],
      targetObjectId: 'station',
      hostCapabilities: { createUuidV7: () => idempotencyKey },
      moveToTarget,
      stop,
      cameraControl: vi.fn(),
      cameraDrag: vi.fn(),
      pickAt: () => null
    })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'keyboard', key: 'Enter' })
      expect(moveToTarget).toHaveBeenCalledWith({ x: 10, y: 0, z: -5 }, 'station')

      controller.dispatch({ type: 'keyboard', key: 'Escape' })
      expect(stop).toHaveBeenCalledTimes(1)
    } finally {
      controller.dispose()
    }
  })

  it('projects economy, mining cargo, and localized dialog data and performs an idempotent market buy', async () => {
    let traded = false
    const summaryAfterTrade = {
      ...economySummary,
      wallet: { currency: 'CR', balance: 90 },
      cargo: [...economySummary.cargo, { nomenclatureCode: 'FUEL', nomenclatureName: 'Fuel', quantity: 2, unit: 'Liter', massKg: 2 }],
      capacity: { usedKg: 6, maxKg: 50 },
      operations: [{ id: operationId, type: 'Buy', quantity: 2, total: 10, occurredAt: '2026-12-04T10:00:00.000Z' }]
    }
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path === '/economy/summary') return traded ? summaryAfterTrade : economySummary
      if (input.path === '/economy/buy') {
        traded = true
        return { operationId, walletBalance: 90, cargo: summaryAfterTrade.cargo }
      }
      return {}
    })
    const { controller, createUuidV7, invalidateQueryFamily } = createController(request)
    controller.start()
    controller.dispatch({ type: 'activate', actionId: 'open-economy' })

    try {
      await waitForEconomyDialog(controller)
      const initial = controller.getSnapshot()
      const dialog = initial.dialogs[0]
      expect(dialog?.id).toBe('economy')
      expect(dialog?.closeLabel).toMatchObject({
        key: 'dashboard.widget.economy.close',
        localized: { en: 'Close', ru: 'Закрыть' }
      })
      expect(initial.participantLabel).toMatchObject({ defaultValue: 'Ships', localized: { en: 'Ships', ru: 'Корабли' } })
      expect(initial.hud.items.find((item) => item.id === 'cargo')?.message.localized?.ru).toBe('Груз: {{used}} / {{max}} кг')
      expect(initial.hud.items.find((item) => item.id === 'gameplay-hint')?.message.localized).toEqual({
        en: 'Your ship is blue; the amber ring is a station. Select a rock, then fire the mining laser. Fly to the station to trade.',
        ru: 'Ваш корабль синий, янтарное кольцо — станция. Выберите астероид и включите добычный лазер. Для торговли подлетите к станции.'
      })
      expect(dialog?.sections.find((section) => section.id === 'capacity')?.progress).toEqual({
        value: 4,
        max: 50,
        label: expect.objectContaining({ key: 'dashboard.widget.economy.capacity' })
      })
      expect(dialog?.sections.find((section) => section.id === 'market')?.actions).toContainEqual(
        expect.objectContaining({ id: 'economy-trade-buy', disabled: true })
      )

      controller.dispatch({ type: 'change-field', fieldId: 'buy-quantity', value: '2' })
      expect(controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'market')?.fields?.[1]?.value).toBe('2')
      controller.dispatch({ type: 'activate', actionId: 'economy-trade-buy' })

      await vi.waitFor(() => {
        expect(controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'operations')?.rows?.[0]?.id).toBe(
          operationId
        )
      })

      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          path: '/economy/buy',
          query: { workspaceId: 'workspace-1' },
          body: { nomenclatureCode: 'FUEL', quantity: 2 },
          idempotencyKey
        }),
        expect.any(AbortSignal)
      )
      expect(createUuidV7).toHaveBeenCalledTimes(1)
      expect(invalidateQueryFamily).toHaveBeenCalledWith(['economy-summary'])
      expect(
        controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'wallet')?.rows?.[0]?.value.defaultValue
      ).toContain('90')
      expect(
        controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'trade-feedback')?.rows?.[0]?.value
      ).toMatchObject({
        key: 'dashboard.widget.economy.tradeSuccess',
        localized: { en: 'Trade completed.', ru: 'Сделка выполнена.' }
      })
    } finally {
      controller.dispose()
    }
  })

  it('localizes market errors and omits the product participant label in Visual Lab', async () => {
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path === '/economy/summary') return economySummary
      if (input.path === '/economy/sell') throw Object.assign(new Error('Trade rejected'), { code: 'ECONOMY_INSUFFICIENT_CARGO' })
      return {}
    })
    const { controller } = createController(request)
    controller.start()

    try {
      await waitForEconomyDialog(controller)
      controller.dispatch({ type: 'change-field', fieldId: 'sell-quantity', value: '1' })
      controller.dispatch({ type: 'activate', actionId: 'economy-trade-sell' })

      await vi.waitFor(() => {
        expect(controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'trade-feedback')).toBeDefined()
      })
      expect(
        controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'trade-feedback')?.rows?.[0]?.value
      ).toMatchObject({
        key: 'runtime.economyErrors.ECONOMY_INSUFFICIENT_CARGO',
        localized: {
          en: 'Not enough cargo in the hold for this sale.',
          ru: 'В грузовом отсеке недостаточно товара для продажи.'
        }
      })
    } finally {
      controller.dispose()
    }

    const visualLabController = createMmoommWidgetController({
      runtimeAccessMode: 'public',
      canControlScene: false,
      sceneObjects: [],
      hostCapabilities: { createUuidV7: () => idempotencyKey },
      moveToTarget: vi.fn(),
      stop: vi.fn(),
      cameraControl: vi.fn(),
      cameraDrag: vi.fn(),
      pickAt: () => null,
      visualLabScene: {
        projectRole: 'visual-linkup-lab',
        variantCount: 1,
        objectTypes: ['ship'],
        variants: [
          {
            index: 1,
            slug: 'ship',
            title: 'Ship',
            family: 'softWhiteLinkup',
            fogDensity: 0,
            coreOpacity: 0.6,
            glowOpacity: 0.3,
            shellScale: 1.2
          }
        ],
        objects: [
          {
            id: 'ship',
            name: 'Ship',
            variant: 'ship',
            family: 'softWhiteLinkup',
            objectType: 'ship',
            primitive: 'box',
            position: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            coreOpacity: 0.6,
            glowColor: { r: 0.3, g: 0.6, b: 1 },
            glowOpacity: 0.3,
            shellScale: 1.2
          }
        ]
      }
    })
    expect(visualLabController.getSnapshot().participantLabel).toBeUndefined()
    expect(visualLabController.getSnapshot().dialogs).toEqual([])
    expect(visualLabController.getSnapshot().panels[0]?.choices[0]?.pressed).toBe(true)
    visualLabController.dispose()
  })
})
