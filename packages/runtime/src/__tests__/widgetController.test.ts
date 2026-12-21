import { describe, expect, it, vi } from 'vitest'
import { MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION } from '@teknokomo/mmoomm-contracts'
import type { PlayCanvasWidgetApiRequest } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { acknowledgeMmoommControlLeaseHostEvent } from '../adapter/widgetControlLease.js'
import { createMmoommWidgetController } from '../adapter/widgetController.js'
import { formatAmount, formatOperationTimestamp } from '../adapter/widgetControllerText.js'

const operationId = '00000000-0000-7000-8000-000000000002'
const idempotencyKey = '00000000-0000-7000-8000-000000000001'
const leaseShipId = '00000000-0000-7000-8000-000000000003'
const leaseControllerId = '00000000-0000-7000-8000-000000000004'
const leaseOperationId = '00000000-0000-7000-8000-000000000005'
const leaseCancellationOperationId = '00000000-0000-7000-8000-000000000007'
const missionListOperationId = '00000000-0000-7000-8000-000000000020'
const economyBuyOperationId = '00000000-0000-7000-8000-000000000021'

const createUuidV7Sequence = (initial: readonly string[] = []) => {
  const ids = [...initial]
  let sequence = 10
  return () => ids.shift() ?? `00000000-0000-7000-8000-${String(sequence++).padStart(12, '0')}`
}

const controlCommandResponse = (
  body: { operationId: string; commandName: string },
  overrides: { shipId?: string; controllerId?: string | null; fencingToken?: number; leaseExpiresAtMs?: number | null } = {}
) => ({
  contractVersion: 1,
  operationId: body.operationId,
  status: 'completed',
  result: {
    shipId: overrides.shipId ?? leaseShipId,
    controllerId: overrides.controllerId ?? (body.commandName === 'mmoomm.control.revoke' ? null : leaseControllerId),
    fencingToken: overrides.fencingToken ?? 1,
    leaseExpiresAtMs: overrides.leaseExpiresAtMs ?? (body.commandName === 'mmoomm.control.revoke' ? null : Date.now() + 15_000)
  }
})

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
  mining?: { updateFromState: ReturnType<typeof vi.fn>; onTargetStateChange: ReturnType<typeof vi.fn> },
  config: { canControlScene?: boolean; createUuidV7?: () => string; autoAcknowledgeControlLease?: boolean } = {}
) => {
  const invalidateQueryFamily = vi.fn(async () => undefined)
  const createUuidV7 = vi.fn(config.createUuidV7 ?? (() => idempotencyKey))
  const controller = createMmoommWidgetController({
    runtimeAccessMode: 'member',
    applicationId: 'application-1',
    widgetId: 'widget-1',
    currentWorkspaceId: 'workspace-1',
    canControlScene: config.canControlScene ?? false,
    sceneObjects: [],
    hostCapabilities: {
      data: {
        request: (input, signal) => {
          const body =
            typeof input.body === 'object' && input.body !== null
              ? (input.body as { operationId?: unknown; commandName?: unknown; payload?: unknown })
              : null
          if (
            config.autoAcknowledgeControlLease !== false &&
            (body?.commandName === 'mmoomm.control.acquire' || body?.commandName === 'mmoomm.control.renew')
          ) {
            return request(input, signal).then((response) => {
              const result =
                typeof response === 'object' && response !== null && 'result' in response ? (response as { result?: unknown }).result : null
              const responseMetadata =
                typeof response === 'object' && response !== null
                  ? (response as { contractVersion?: unknown; operationId?: unknown; status?: unknown })
                  : null
              const payload =
                typeof body?.payload === 'object' && body.payload !== null ? (body.payload as { controllerId?: unknown }) : null
              if (
                typeof body?.operationId === 'string' &&
                responseMetadata?.contractVersion === 1 &&
                responseMetadata.operationId === body.operationId &&
                responseMetadata.status === 'completed' &&
                typeof result === 'object' &&
                result !== null &&
                'shipId' in result &&
                'fencingToken' in result &&
                'controllerId' in result &&
                result.controllerId === payload?.controllerId
              ) {
                acknowledgeMmoommControlLeaseHostEvent({
                  operationId: body.operationId,
                  shipId: (result as { shipId: unknown }).shipId,
                  fencingToken: (result as { fencingToken: unknown }).fencingToken
                })
              }
              return response
            })
          }
          return request(input, signal)
        },
        invalidateQueryFamily
      },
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
  it('localizes the compact asteroid-selection action before a target is chosen', () => {
    const { controller } = createController(vi.fn(async () => ({})))

    try {
      expect(controller.getSnapshot().actions.find((action) => action.id === 'fire-mining')).toMatchObject({
        disabled: true,
        label: {
          key: 'playcanvasCanvas.mining.needTarget',
          defaultValue: 'Select an asteroid',
          localized: { en: 'Select an asteroid', ru: 'Выберите астероид' }
        }
      })
    } finally {
      controller.dispose()
    }
  })

  it('bootstraps control after realtime connects and unlocks movement only after local ship assignment', async () => {
    const createUuidV7 = createUuidV7Sequence([leaseControllerId, leaseOperationId])
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      return controlCommandResponse(body)
    })
    const { controller } = createController(request, undefined, { canControlScene: true, createUuidV7 })

    try {
      const takeControl = () => controller.getSnapshot().actions.find((action) => action.id === 'acquire-control')
      expect(takeControl()?.disabled).toBe(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      expect(request).not.toHaveBeenCalled()

      controller.setRealtimeStatus('connected')
      expect(takeControl()?.disabled).toBe(false)
      expect(controller.getControlCredential()).toBeNull()

      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
      await vi.waitFor(() =>
        expect(controller.getSnapshot().actions.find((action) => action.id === 'release-control')?.disabled).toBe(false)
      )
      expect(controller.getControlCredential()).toBeNull()

      controller.setLocalShipAssigned(true)
      await vi.waitFor(() => expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 }))

      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          path: '/mmoomm/commands',
          query: { workspaceId: 'workspace-1', widgetId: 'widget-1' },
          body: {
            contractVersion: 1,
            operationId: leaseOperationId,
            scope: 'runtime',
            commandName: 'mmoomm.control.acquire',
            payload: { controllerId: leaseControllerId }
          },
          idempotencyKey: leaseOperationId
        }),
        undefined
      )
      expect(controller.getSnapshot().hud.items.find((item) => item.id === 'control-lease')?.message).toMatchObject({
        localized: { en: 'Ship control is active', ru: 'Управление кораблём активно' }
      })

      controller.dispatch({ type: 'activate', actionId: 'release-control' })
      await vi.waitFor(() => expect(controller.getControlCredential()).toBeNull())
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
      expect((request.mock.calls[1]?.[0].body as { commandName: string; payload: Record<string, unknown> }).commandName).toBe(
        'mmoomm.control.revoke'
      )
      await vi.waitFor(() => expect(controller.getSnapshot().actions.find((action) => action.id === 'release-control')).toBeUndefined())
    } finally {
      controller.dispose()
    }
  })

  it('clears a server-revoked lease without sending a stale release command', async () => {
    const createUuidV7 = createUuidV7Sequence([leaseControllerId, leaseOperationId])
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      return controlCommandResponse(body)
    })
    const { controller } = createController(request, undefined, { canControlScene: true, createUuidV7 })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 }))

      controller.clearControlLeaseAfterServerRevocation()
      controller.setLocalShipAssigned(false)

      expect(controller.getControlCredential()).toBeNull()
      expect(request).toHaveBeenCalledTimes(1)
      expect(controller.getSnapshot().hud.items.find((item) => item.id === 'control-lease')?.message).toMatchObject({
        localized: {
          en: 'Waiting for your ship…',
          ru: 'Ожидаем ваш корабль…'
        }
      })

      controller.setLocalShipAssigned(true)
      expect(controller.getSnapshot().actions.find((action) => action.id === 'acquire-control')?.disabled).toBe(false)
    } finally {
      controller.dispose()
    }
  })

  it('starts a new acquire immediately after server revocation even when the previous renew is still pending', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T12:00:00.000Z'))
    const secondLeaseControllerId = '00000000-0000-7000-8000-000000000008'
    const renewOperationId = '00000000-0000-7000-8000-000000000009'
    const secondLeaseOperationId = '00000000-0000-7000-8000-000000000010'
    const createUuidV7 = createUuidV7Sequence([
      leaseControllerId,
      leaseOperationId,
      renewOperationId,
      secondLeaseControllerId,
      secondLeaseOperationId
    ])
    let resolveRenew: ((value: unknown) => void) | null = null
    const request = vi.fn((input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string; payload?: { controllerId?: string } }
      if (body.commandName === 'mmoomm.control.renew') {
        return new Promise<unknown>((resolve) => {
          resolveRenew = resolve
        })
      }
      return Promise.resolve(
        controlCommandResponse(body, {
          controllerId: body.payload?.controllerId ?? leaseControllerId
        })
      )
    })
    const { controller } = createController(request, undefined, { canControlScene: true, createUuidV7 })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 }))

      await vi.advanceTimersByTimeAsync(10_000)
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
      expect((request.mock.calls[1]?.[0].body as { commandName: string }).commandName).toBe('mmoomm.control.renew')

      controller.clearControlLeaseAfterServerRevocation()
      controller.setLocalShipAssigned(false)
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })

      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(3))
      expect(request.mock.calls[2]?.[0]).toMatchObject({
        body: {
          operationId: secondLeaseOperationId,
          commandName: 'mmoomm.control.acquire',
          payload: { controllerId: secondLeaseControllerId }
        }
      })

      resolveRenew?.(controlCommandResponse({ operationId: renewOperationId, commandName: 'mmoomm.control.renew' }))
      await vi.waitFor(() => expect(controller.getControlCredential()).toEqual({ controllerId: secondLeaseControllerId, fencingToken: 1 }))
    } finally {
      controller.dispose()
      vi.useRealTimers()
    }
  })

  it('keeps movement locked until the live room confirms the matching lease', async () => {
    const createUuidV7 = createUuidV7Sequence([leaseControllerId, leaseOperationId])
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      return controlCommandResponse(body)
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7,
      autoAcknowledgeControlLease: false
    })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
      await vi.waitFor(() => expect(controller.getSnapshot().actions.find((action) => action.id === 'release-control')).toBeDefined())
      expect(controller.getControlCredential()).toBeNull()

      acknowledgeMmoommControlLeaseHostEvent({
        operationId: leaseOperationId,
        shipId: '00000000-0000-7000-8000-000000000099',
        fencingToken: 1
      })
      expect(controller.getControlCredential()).toBeNull()

      acknowledgeMmoommControlLeaseHostEvent({
        operationId: leaseOperationId,
        shipId: leaseShipId,
        fencingToken: 1
      })
      await vi.waitFor(() => expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 }))
    } finally {
      controller.dispose()
    }
  })

  it('renews an acquired lease before expiry and returns its exact movement credential', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T12:00:00.000Z'))
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      return controlCommandResponse(body)
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7: createUuidV7Sequence([leaseControllerId])
    })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.advanceTimersByTimeAsync(0)
      expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 })

      await vi.advanceTimersByTimeAsync(10_000)
      expect(request).toHaveBeenCalledTimes(2)
      expect((request.mock.calls[1]?.[0].body as { commandName: string }).commandName).toBe('mmoomm.control.renew')
      expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 })
    } finally {
      controller.dispose()
      await vi.advanceTimersByTimeAsync(0)
      vi.useRealTimers()
    }
  })

  it('keeps movement locked when the command response does not match the requested lease', async () => {
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      return controlCommandResponse(body, { controllerId: '00000000-0000-7000-8000-000000000099' })
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7: createUuidV7Sequence([leaseControllerId, leaseOperationId])
    })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
      await vi.waitFor(() =>
        expect(controller.getSnapshot().hud.items.find((item) => item.id === 'control-lease')?.message.localized?.en).toBe(
          'Could not acquire ship control. Try again.'
        )
      )

      expect(controller.getControlCredential()).toBeNull()
      expect(JSON.stringify(controller.getSnapshot())).not.toContain('00000000-0000-7000-8000-000000000099')
      expect(controller.getSnapshot().actions.find((action) => action.id === 'move-to-target')?.disabled).toBe(true)
    } finally {
      controller.dispose()
    }
  })

  it('expires failed renewals and refuses control while realtime authorization is unavailable', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T12:00:00.000Z'))
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      if (body.commandName === 'mmoomm.control.renew') throw new Error('private server detail')
      return controlCommandResponse(body)
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7: createUuidV7Sequence([leaseControllerId])
    })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.advanceTimersByTimeAsync(0)
      expect(controller.getControlCredential()).not.toBeNull()

      await vi.advanceTimersByTimeAsync(15_000)
      expect(controller.getControlCredential()).toBeNull()
      expect(controller.getSnapshot().hud.items.find((item) => item.id === 'control-lease')?.message).toMatchObject({
        localized: {
          en: 'Ship control expired. Take control again to continue.',
          ru: 'Срок управления кораблём истёк. Возьмите управление снова.'
        }
      })

      controller.setRealtimeStatus('unauthorized')
      const requestCount = request.mock.calls.length
      expect(controller.getSnapshot().actions.find((action) => action.id === 'acquire-control')?.disabled).toBe(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      expect(request).toHaveBeenCalledTimes(requestCount)
    } finally {
      controller.dispose()
      await vi.advanceTimersByTimeAsync(0)
      vi.useRealTimers()
    }
  })

  it('queues best-effort revoke after an acquire response races with disposal', async () => {
    let resolveAcquire!: (value: unknown) => void
    const acquireResult = new Promise<unknown>((resolve) => {
      resolveAcquire = resolve
    })
    const createUuidV7 = createUuidV7Sequence([leaseControllerId, leaseOperationId])
    const request = vi.fn((input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      if (body.commandName === 'mmoomm.control.acquire') return acquireResult
      return Promise.resolve(controlCommandResponse(body))
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7,
      autoAcknowledgeControlLease: false
    })

    controller.setRealtimeStatus('connected')
    controller.setLocalShipAssigned(true)
    controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    controller.dispose()
    resolveAcquire(controlCommandResponse({ operationId: leaseOperationId, commandName: 'mmoomm.control.acquire' }))

    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
    const revoke = request.mock.calls[1]?.[0]
    expect(revoke?.query).toEqual({ workspaceId: 'workspace-1', widgetId: 'widget-1' })
    expect((revoke?.body as { commandName: string; payload: Record<string, unknown> }).commandName).toBe('mmoomm.control.revoke')
    expect((revoke?.body as { payload: Record<string, unknown> }).payload).toMatchObject({
      shipId: leaseShipId,
      controllerId: leaseControllerId,
      fencingToken: 1
    })
  })

  it('cancels a pending room acknowledgement when the owner releases control', async () => {
    const createUuidV7 = createUuidV7Sequence([leaseControllerId, leaseCancellationOperationId])
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      const body = input.body as { operationId: string; commandName: string }
      return controlCommandResponse(body)
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7,
      autoAcknowledgeControlLease: false
    })

    try {
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(controller.getSnapshot().actions.find((action) => action.id === 'release-control')).toBeDefined())

      controller.dispatch({ type: 'activate', actionId: 'release-control' })
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
      expect((request.mock.calls[1]?.[0].body as { commandName: string }).commandName).toBe('mmoomm.control.revoke')
      expect(controller.getControlCredential()).toBeNull()
    } finally {
      controller.dispose()
    }
  })

  it('releases an active lease when the page becomes hidden', async () => {
    let visibilityListener: (() => void) | undefined
    const documentStub = {
      visibilityState: 'visible',
      documentElement: { lang: 'en' },
      addEventListener: vi.fn((_type: string, listener: () => void) => {
        visibilityListener = listener
      }),
      removeEventListener: vi.fn()
    }
    vi.stubGlobal('document', documentStub)
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path !== '/mmoomm/commands') return economySummary
      return controlCommandResponse(input.body as { operationId: string; commandName: string })
    })
    const { controller } = createController(request, undefined, {
      canControlScene: true,
      createUuidV7: createUuidV7Sequence([missionListOperationId, leaseControllerId, leaseOperationId])
    })

    try {
      controller.start()
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(controller.getControlCredential()).not.toBeNull())

      documentStub.visibilityState = 'hidden'
      visibilityListener?.()
      await vi.waitFor(() => {
        const commands = request.mock.calls.filter(([input]) => {
          if (input.path !== '/mmoomm/commands') return false
          const commandName = (input.body as { commandName?: unknown } | undefined)?.commandName
          return typeof commandName === 'string' && commandName.startsWith('mmoomm.control.')
        })
        expect(commands).toHaveLength(2)
        expect((commands[1]?.[0].body as { commandName: string }).commandName).toBe('mmoomm.control.revoke')
      })
      expect(controller.getControlCredential()).toBeNull()
    } finally {
      controller.dispose()
      vi.unstubAllGlobals()
    }
  })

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
      const miningCalls = () => request.mock.calls.filter(([input]) => input.path === '/economy/mining/state')
      await vi.waitFor(() => expect(miningCalls()).toHaveLength(1))
      onVisibilityChange?.()
      await vi.waitFor(() => expect(miningCalls()).toHaveLength(2))

      const resolvedMiningCalls = miningCalls()
      expect(resolvedMiningCalls[0]?.[1]?.aborted).toBe(true)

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

  it('normalizes named keyboard shortcuts after an explicit control lease is acquired', async () => {
    const moveToTarget = vi.fn()
    const stop = vi.fn()
    const leaseControllerId = '00000000-0000-7000-8000-000000000003'
    const leaseShipId = '00000000-0000-7000-8000-000000000004'
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path !== '/mmoomm/commands') return {}
      const body = input.body as { commandName: string; operationId: string }
      const response = {
        contractVersion: 1,
        operationId: body.operationId,
        status: 'completed',
        result: {
          shipId: leaseShipId,
          controllerId: body.commandName === 'mmoomm.control.revoke' ? null : leaseControllerId,
          fencingToken: 1,
          leaseExpiresAtMs: body.commandName === 'mmoomm.control.revoke' ? null : Date.now() + 15_000
        }
      }
      if (body.commandName === 'mmoomm.control.acquire') {
        acknowledgeMmoommControlLeaseHostEvent({ operationId: body.operationId, shipId: leaseShipId, fencingToken: 1 })
      }
      return response
    })
    const ids = [leaseControllerId, operationId]
    const controller = createMmoommWidgetController({
      runtimeAccessMode: 'member',
      applicationId: 'application-1',
      widgetId: 'widget-1',
      canControlScene: true,
      sceneObjects: [
        { id: 'ship', role: 'mesh', position: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
        { id: 'station', role: 'mesh', position: { x: 10, y: 0, z: -5 }, scale: { x: 2, y: 2, z: 2 } }
      ],
      targetObjectId: 'station',
      hostCapabilities: {
        data: { request, invalidateQueryFamily: vi.fn(async () => undefined) },
        createUuidV7: () => ids.shift() ?? idempotencyKey
      },
      moveToTarget,
      stop,
      cameraControl: vi.fn(),
      cameraDrag: vi.fn(),
      pickAt: () => null
    })
    controller.setRealtimeStatus('connected')
    controller.setLocalShipAssigned(true)

    try {
      controller.dispatch({ type: 'keyboard', key: 'Enter' })
      controller.dispatch({ type: 'keyboard', key: 'Escape' })
      expect(moveToTarget).not.toHaveBeenCalled()
      expect(stop).not.toHaveBeenCalled()
      controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
      await vi.waitFor(() => expect(controller.getControlCredential()).toEqual({ controllerId: leaseControllerId, fencingToken: 1 }))
      controller.dispatch({ type: 'keyboard', key: 'Enter' })
      expect(moveToTarget).toHaveBeenCalledWith({ x: 10, y: 0, z: -5 }, 'station')
      controller.dispatch({ type: 'keyboard', key: 'Escape' })
      expect(stop).toHaveBeenCalledTimes(1)
      controller.dispatch({ type: 'activate', actionId: 'release-control' })
      await vi.waitFor(() => expect(controller.getSnapshot().actions.find((action) => action.id === 'release-control')).toBeUndefined())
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
    const { controller, createUuidV7, invalidateQueryFamily } = createController(request, undefined, {
      createUuidV7: createUuidV7Sequence([missionListOperationId, economyBuyOperationId])
    })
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
      const market = dialog?.sections.find((section) => section.id === 'market')
      expect(market?.fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'sell-quantity',
            label: expect.objectContaining({
              key: 'dashboard.widget.economy.sellQuantityLabel',
              localized: { en: 'Sell quantity', ru: 'Количество для продажи' }
            })
          }),
          expect.objectContaining({
            id: 'buy-quantity',
            label: expect.objectContaining({
              key: 'dashboard.widget.economy.buyQuantityLabel',
              localized: { en: 'Buy quantity', ru: 'Количество для покупки' }
            })
          })
        ])
      )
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

      controller.dispatch({ type: 'change-field', fieldId: 'sell-quantity', value: '1' })
      controller.dispatch({ type: 'change-field', fieldId: 'buy-quantity', value: '2' })
      const updatedFields = controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'market')?.fields
      expect(updatedFields?.find((field) => field.id === 'sell-quantity')?.value).toBe('1')
      expect(updatedFields?.find((field) => field.id === 'buy-quantity')?.value).toBe('2')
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
          idempotencyKey: economyBuyOperationId
        }),
        expect.any(AbortSignal)
      )
      expect(createUuidV7).toHaveBeenCalledTimes(2)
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

  it.each([
    { usedKgAfterSale: 50, capacityAlertRemains: true },
    { usedKgAfterSale: 49, capacityAlertRemains: false }
  ])(
    'clears a capacity alert only after a trade frees cargo space ($usedKgAfterSale kg remain)',
    async ({ usedKgAfterSale, capacityAlertRemains }) => {
      const fullCargo = [{ nomenclatureCode: 'ORE', nomenclatureName: 'Ore', quantity: 50, unit: 'Kg', massKg: 50 }]
      const cargoAfterSale = [
        { nomenclatureCode: 'ORE', nomenclatureName: 'Ore', quantity: usedKgAfterSale, unit: 'Kg', massKg: usedKgAfterSale }
      ]
      const fullSummary = { ...economySummary, cargo: fullCargo, capacity: { usedKg: 50, maxKg: 50 } }
      const summaryAfterSale = { ...fullSummary, cargo: cargoAfterSale, capacity: { usedKg: usedKgAfterSale, maxKg: 50 } }
      let traded = false
      const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
        if (input.path === '/economy/summary') return traded ? summaryAfterSale : fullSummary
        if (input.path === '/economy/mining/state') {
          return {
            asteroids: [
              {
                code: 'AST-1',
                name: 'Test asteroid',
                resourceCode: 'ORE',
                position: { x: 0, y: 0, z: 0 },
                scale: 1,
                totalQuantityKg: 100,
                remainingQuantityKg: 100,
                status: 'Active',
                visualVariant: 1
              }
            ],
            constants: {
              miningRadiusMeters: 20,
              miningCooldownMs: 300,
              chunkMassMinKg: 1,
              chunkMassMaxKg: 5,
              chunkVisualLifetimeMs: 1000,
              statePollMs: 10_000
            }
          }
        }
        if (input.path === '/mmoomm/commands') return controlCommandResponse(input.body as { operationId: string; commandName: string })
        if (input.path === '/economy/mining/fire') {
          throw Object.assign(new Error('Cargo hold is full.'), { code: 'ECONOMY_CAPACITY_EXCEEDED' })
        }
        if (input.path === '/economy/sell') {
          traded = true
          return { operationId, walletBalance: 103, cargo: cargoAfterSale }
        }
        return {}
      })
      const mining = {
        pickAsteroidAt: vi.fn(() => ({ code: 'AST-1', point: { x: 0, y: 0, z: 0 } })),
        playMiningFireEffect: vi.fn(),
        updateFromState: vi.fn(),
        setTarget: vi.fn(),
        onTargetStateChange: vi.fn(() => () => undefined),
        update: vi.fn(),
        dispose: vi.fn()
      }
      const { controller } = createController(request, mining, {
        canControlScene: true,
        createUuidV7: createUuidV7Sequence([missionListOperationId, leaseControllerId, leaseOperationId])
      })
      controller.start()
      controller.setRealtimeStatus('connected')
      controller.setLocalShipAssigned(true)

      try {
        controller.dispatch({ type: 'canvas', gesture: 'click', clientX: 10, clientY: 10 })
        expect(mining.pickAsteroidAt).toHaveBeenCalled()
        expect(mining.setTarget).toHaveBeenCalledWith('AST-1', null)
        controller.dispatch({ type: 'activate', actionId: 'acquire-control' })
        await vi.waitFor(() => expect(controller.getControlCredential()).not.toBeNull())
        expect(controller.getSnapshot().actions.find((action) => action.id === 'fire-mining')?.disabled).toBe(false)
        controller.dispatch({ type: 'activate', actionId: 'fire-mining' })
        await vi.waitFor(() => expect(request.mock.calls.some(([input]) => input.path === '/economy/mining/fire')).toBe(true))
        await vi.waitFor(() => expect(controller.getSnapshot().alerts.some((alert) => alert.id === 'mining-error')).toBe(true))

        controller.dispatch({ type: 'activate', actionId: 'open-economy' })
        await waitForEconomyDialog(controller)
        controller.dispatch({ type: 'change-field', fieldId: 'sell-quantity', value: '1' })
        controller.dispatch({ type: 'activate', actionId: 'economy-trade-sell' })
        await vi.waitFor(() =>
          expect(
            controller.getSnapshot().dialogs[0]?.sections.find((section) => section.id === 'trade-feedback')?.rows?.[0]?.value
          ).toMatchObject({ key: 'dashboard.widget.economy.tradeSuccess' })
        )

        expect(controller.getSnapshot().alerts.some((alert) => alert.id === 'mining-error')).toBe(capacityAlertRemains)
      } finally {
        controller.dispose()
      }
    }
  )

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

  it('initializes an empty production factory idempotently and reloads its returned scope', async () => {
    const productionIds = {
      operationId: '00000000-0000-7000-8000-000000000020',
      reserveOperationId: '00000000-0000-7000-8000-000000000021',
      jobId: '00000000-0000-7000-8000-000000000022',
      secondReserveOperationId: '00000000-0000-7000-8000-000000000023',
      secondJobId: '00000000-0000-7000-8000-000000000024',
      rejectedReserveOperationId: '00000000-0000-7000-8000-000000000025',
      rejectedJobId: '00000000-0000-7000-8000-000000000026',
      ownerUserId: 'owner-user-1',
      productionStateId: 'production-state-1',
      facilityId: 'production-facility-1',
      worldId: 'sol-world-1'
    }
    let initialized = false
    let initializeAttempts = 0
    let reservationCount = 0
    let rejectReserveForResources = false
    let productionState: Record<string, unknown> = {
      ownerUserId: productionIds.ownerUserId,
      facilityId: productionIds.facilityId,
      worldId: productionIds.worldId,
      revision: 0,
      recipes: [
        {
          recipeId: 'starter-recipe',
          ownerUserId: productionIds.ownerUserId,
          facilityId: productionIds.facilityId,
          worldId: productionIds.worldId,
          durationMsPerBatch: 60_000,
          inputs: [],
          outputs: [{ itemId: 'plate', unitId: 'piece', quantity: 1 }]
        },
        {
          recipeId: 'alternate-recipe',
          ownerUserId: productionIds.ownerUserId,
          facilityId: productionIds.facilityId,
          worldId: productionIds.worldId,
          durationMsPerBatch: 120_000,
          inputs: [],
          outputs: [{ itemId: 'frame', unitId: 'piece', quantity: 1 }]
        }
      ],
      inventory: [],
      jobs: [],
      operations: []
    }
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path === '/datasources/records/union') {
        const body = input.body as { datasource?: { targets?: readonly { objectCollectionCodename?: string }[] } }
        const collection = body.datasource?.targets?.[0]?.objectCollectionCodename
        if (!initialized) return { rows: [] }
        if (collection === 'ProductionFacility') {
          return {
            rows: [
              {
                __runtimeSourceRowId: productionIds.facilityId,
                OwnerUserId: productionIds.ownerUserId,
                WorldId: productionIds.worldId
              }
            ]
          }
        }
        if (collection === 'ProductionState') {
          return {
            rows: [
              {
                __runtimeSourceRowId: productionIds.productionStateId,
                OwnerUserId: productionIds.ownerUserId,
                FacilityId: productionIds.facilityId,
                WorldId: productionIds.worldId,
                Revision: productionState.revision,
                StateJson: JSON.stringify(productionState)
              }
            ]
          }
        }
        if (collection === 'GameWorld') {
          return {
            rows: [
              {
                __runtimeSourceRowId: productionIds.worldId,
                NameEn: 'Sol',
                NameRu: 'Солнце'
              }
            ]
          }
        }
      }
      if (input.path === '/mmoomm/commands') {
        const command = input.body as { operationId: string; commandName: string; payload: Record<string, unknown> }
        if (command.commandName === 'mmoomm.production.initialize') {
          initializeAttempts += 1
          if (initializeAttempts === 1) throw new Error('Connection interrupted.')
          initialized = true
          return {
            contractVersion: 1,
            operationId: command.operationId,
            status: 'completed',
            result: {
              productionStateId: productionIds.productionStateId,
              facilityId: productionIds.facilityId,
              worldId: productionIds.worldId
            }
          }
        }
        if (command.commandName === 'mmoomm.production.reserve') {
          if (rejectReserveForResources) {
            throw Object.assign(new Error('Insufficient production resources.'), {
              status: 422,
              code: 'RUNTIME_PRODUCTION_INSUFFICIENT_INPUT'
            })
          }
          const plan = command.payload.plan as {
            steps: Array<{ stepId: string; recipeId: string; batches: number; dependsOnStepIds: string[] }>
          }
          reservationCount += 1
          const assumptionsVersion = 1
          productionState = {
            ...productionState,
            revision: reservationCount,
            jobs: [
              ...(Array.isArray(productionState.jobs) ? productionState.jobs : []),
              {
                jobId: command.payload.jobId,
                ownerUserId: productionIds.ownerUserId,
                facilityId: productionIds.facilityId,
                worldId: productionIds.worldId,
                status: 'reserved',
                assumptionsVersion,
                plan,
                reservedAtMs: 100,
                reservationExpiresAtMs: 100_000
              }
            ],
            operations: [
              ...(Array.isArray(productionState.operations) ? productionState.operations : []),
              {
                operationId: command.operationId,
                jobId: command.payload.jobId,
                revision: reservationCount,
                requestFingerprint: JSON.stringify({
                  type: 'reserve',
                  operationId: command.operationId,
                  jobId: command.payload.jobId,
                  assumptionsVersion
                })
              }
            ]
          }
          return {
            contractVersion: 1,
            operationId: command.operationId,
            status: 'completed',
            result: {
              productionStateId: command.payload.productionStateId,
              facilityId: command.payload.facilityId,
              worldId: command.payload.worldId,
              jobId: command.payload.jobId,
              status: 'reserved',
              revision: reservationCount
            }
          }
        }
      }
      if (input.path === '/economy/summary') return economySummary
      return {}
    })
    const { controller } = createController(request, undefined, {
      createUuidV7: createUuidV7Sequence([
        missionListOperationId,
        productionIds.operationId,
        productionIds.reserveOperationId,
        productionIds.jobId,
        productionIds.secondReserveOperationId,
        productionIds.secondJobId,
        productionIds.rejectedReserveOperationId,
        productionIds.rejectedJobId
      ])
    })
    controller.start()

    const productionDialog = () => controller.getSnapshot().dialogs.find((dialog) => dialog.id === 'production')
    const productionActions = () => productionDialog()?.sections.flatMap((section) => section.actions ?? []) ?? []
    try {
      await vi.waitFor(() => expect(productionActions().some((action) => action.id === 'production-initialize')).toBe(true))
      expect(productionActions().find((action) => action.id === 'production-initialize')?.label).toMatchObject({
        defaultValue: 'Initialize factory',
        localized: { en: 'Initialize factory', ru: 'Инициализировать площадку' }
      })

      controller.dispatch({ type: 'activate', actionId: 'production-initialize' })
      await vi.waitFor(() => expect(controller.getSnapshot().panels.some((panel) => panel.id === 'production-recipes')).toBe(true))

      const initializeCalls = request.mock.calls.filter(
        ([input]) =>
          input.path === '/mmoomm/commands' &&
          (input.body as { commandName?: unknown } | undefined)?.commandName === 'mmoomm.production.initialize'
      )
      expect(initializeCalls).toHaveLength(2)
      expect(initializeCalls[0]?.[0]).toMatchObject({
        method: 'POST',
        path: '/mmoomm/commands',
        query: { workspaceId: 'workspace-1', widgetId: 'widget-1' },
        body: {
          contractVersion: 1,
          operationId: productionIds.operationId,
          scope: 'runtime',
          commandName: 'mmoomm.production.initialize',
          payload: {}
        },
        idempotencyKey: productionIds.operationId
      })
      expect(initializeCalls[1]?.[0]).toEqual(initializeCalls[0]?.[0])
      expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-facilities')?.choices).toContainEqual(
        expect.objectContaining({ value: productionIds.productionStateId, pressed: true })
      )
      expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-recipes')?.choices).toHaveLength(2)

      controller.dispatch({ type: 'activate', actionId: 'production-add-step' })
      expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-plan-steps')?.choices).toHaveLength(2)
      controller.dispatch({ type: 'select', panelId: 'production-recipes', value: 'alternate-recipe' })
      controller.dispatch({ type: 'change-field', fieldId: 'production-batches:step-2', value: '3' })
      controller.dispatch({ type: 'select', panelId: 'production-dependency-candidates', value: 'step-1' })
      controller.dispatch({ type: 'activate', actionId: 'production-add-step' })
      expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-plan-steps')?.choices).toHaveLength(3)
      controller.dispatch({ type: 'activate', actionId: 'production-remove-step' })
      expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-plan-steps')?.choices).toHaveLength(2)

      controller.dispatch({ type: 'activate', actionId: 'production-reserve' })
      await vi.waitFor(() => {
        expect(
          request.mock.calls.some(
            ([input]) =>
              input.path === '/mmoomm/commands' && (input.body as { commandName?: string }).commandName === 'mmoomm.production.reserve'
          )
        ).toBe(true)
      })
      const reserveCall = request.mock.calls.find(
        ([input]) =>
          input.path === '/mmoomm/commands' && (input.body as { commandName?: string }).commandName === 'mmoomm.production.reserve'
      )?.[0]
      expect(reserveCall).toMatchObject({
        body: {
          contractVersion: 1,
          operationId: productionIds.reserveOperationId,
          commandName: 'mmoomm.production.reserve',
          payload: {
            productionStateId: productionIds.productionStateId,
            facilityId: productionIds.facilityId,
            worldId: productionIds.worldId,
            expectedRevision: 0,
            jobId: productionIds.jobId,
            plan: {
              steps: [
                { stepId: 'step-1', recipeId: 'starter-recipe', batches: 1, dependsOnStepIds: [] },
                { stepId: 'step-2', recipeId: 'alternate-recipe', batches: 3, dependsOnStepIds: ['step-1'] }
              ]
            }
          }
        },
        idempotencyKey: productionIds.reserveOperationId
      })
      await vi.waitFor(() => {
        expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-plan-edges')?.choices).toContainEqual(
          expect.objectContaining({ value: 'step-1|step-2' })
        )
      })
      await vi.waitFor(() => {
        const savedPlanStatus = productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-plan-persistence')?.value
        expect(savedPlanStatus).toMatchObject({
          localized: {
            en: expect.stringContaining('Saved with this production job'),
            ru: expect.stringContaining('План сохранён')
          }
        })
      })
      const assumptionsStatus = productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-assumptions-version')?.value
      expect(assumptionsStatus).toMatchObject({
        localized: {
          en: 'Production rules version {{version}}',
          ru: 'Версия правил производства {{version}}'
        },
        values: { version: 1 }
      })

      controller.dispatch({ type: 'select', panelId: 'production-plan-steps', value: 'step-1' })
      controller.dispatch({ type: 'select', panelId: 'production-dependency-candidates', value: 'step-2' })
      const dependencyError = productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-command-error')?.value
      expect(dependencyError).toMatchObject({
        localized: {
          en: expect.stringContaining('would create a cycle'),
          ru: expect.stringContaining('создаст цикл')
        }
      })

      controller.dispatch({ type: 'activate', actionId: 'production-reserve' })
      await vi.waitFor(() => {
        expect(
          request.mock.calls.filter(
            ([input]) =>
              input.path === '/mmoomm/commands' && (input.body as { commandName?: string }).commandName === 'mmoomm.production.reserve'
          )
        ).toHaveLength(2)
        const assumptionsStatus = productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-assumptions-version')?.value
        expect(assumptionsStatus).toMatchObject({
          values: { version: 1 }
        })
      })
      await vi.waitFor(() => {
        expect(productionActions().find((action) => action.id === 'production-reserve')?.disabled).toBe(false)
      })

      controller.dispatch({ type: 'select', panelId: 'production-plan-steps', value: 'step-2' })
      controller.dispatch({ type: 'select', panelId: 'production-dependency-candidates', value: 'step-1' })
      rejectReserveForResources = true
      controller.dispatch({ type: 'activate', actionId: 'production-reserve' })
      await vi.waitFor(() => {
        expect(
          request.mock.calls.filter(
            ([input]) =>
              input.path === '/mmoomm/commands' && (input.body as { commandName?: string }).commandName === 'mmoomm.production.reserve'
          )
        ).toHaveLength(3)
        const resourceError = productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-command-error')?.value
        expect(resourceError).toMatchObject({
          localized: {
            en: expect.stringContaining('not enough inventory'),
            ru: expect.stringContaining('Недостаточно ресурсов')
          }
        })
      })
      await vi.waitFor(() => {
        expect(productionActions().find((action) => action.id === 'production-reserve')?.disabled).toBe(false)
      })

      controller.dispatch({ type: 'select', panelId: 'production-facilities', value: productionIds.productionStateId })
      productionState = {
        ...productionState,
        jobs: (productionState.jobs as Array<Record<string, unknown>>).map((job) => ({
          ...job,
          plan: {
            steps: [{ stepId: 'step-9007199254740993', recipeId: 'starter-recipe', batches: 1, dependsOnStepIds: [] }]
          }
        }))
      }
      controller.dispatch({ type: 'activate', actionId: 'production-refresh' })
      await vi.waitFor(() =>
        expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-plan-steps')?.choices).toContainEqual(
          expect.objectContaining({ value: 'step-9007199254740993' })
        )
      )
      controller.dispatch({ type: 'activate', actionId: 'production-add-step' })
      const stepChoices = controller.getSnapshot().panels.find((panel) => panel.id === 'production-plan-steps')?.choices ?? []
      expect(stepChoices).toContainEqual(expect.objectContaining({ value: 'step-1' }))
      expect(stepChoices.map((choice) => choice.value)).toEqual(['step-9007199254740993', 'step-1'])
      const localDraftStatus = productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-plan-persistence')?.value
      expect(localDraftStatus).toMatchObject({
        localized: {
          en: expect.stringContaining('This draft is local'),
          ru: expect.stringContaining('Черновик хранится локально')
        }
      })

      productionState = {
        ...productionState,
        jobs: (productionState.jobs as Array<Record<string, unknown>>).map((job) => ({
          ...job,
          assumptionsVersion: MMOOMM_PRODUCTION_ASSUMPTIONS_VERSION + 1
        }))
      }
      controller.dispatch({ type: 'activate', actionId: 'production-refresh' })
      await vi.waitFor(() => {
        expect(controller.getSnapshot().panels.find((panel) => panel.id === 'production-jobs')).toBeUndefined()
        expect(productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-job')?.value).toMatchObject({
          localized: {
            en: 'No job selected.',
            ru: 'Задание не выбрано.'
          }
        })
        expect(productionDialog()?.sections[0]?.rows?.find((row) => row.id === 'production-status')?.value).toMatchObject({
          key: 'playcanvasCanvas.production.stateUnsupported'
        })
        expect(productionActions().find((action) => action.id === 'production-reserve')?.disabled).toBe(true)
        expect(productionActions().map((action) => action.id)).not.toContain('production-start')
        expect(productionActions().map((action) => action.id)).not.toContain('production-cancel')
        expect(productionActions().map((action) => action.id)).not.toContain('production-recover')
      })
    } finally {
      controller.dispose()
    }
  })

  it('gives localized production setup guidance without exposing a client-side factory action on schema failure', async () => {
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path === '/datasources/records/union') throw Object.assign(new Error('Missing production schema'), { status: 404 })
      if (input.path === '/economy/summary') return economySummary
      return {}
    })
    const { controller } = createController(request)
    controller.start()
    const productionStatus = () =>
      controller
        .getSnapshot()
        .dialogs.find((dialog) => dialog.id === 'production')
        ?.sections[0]?.rows?.find((row) => row.id === 'production-status')?.value

    try {
      await vi.waitFor(() => expect(productionStatus()).toMatchObject({ key: 'playcanvasCanvas.production.schemaMissing' }))
      expect(productionStatus()).toMatchObject({
        localized: {
          en: expect.stringContaining('production catalog, a default game world, and the starter recipe catalog'),
          ru: expect.stringContaining('каталог производства, игровой мир по умолчанию и стартовый каталог рецептов')
        }
      })
      expect(
        controller
          .getSnapshot()
          .dialogs.find((dialog) => dialog.id === 'production')
          ?.sections[0]?.actions?.some((action) => action.id === 'production-initialize')
      ).toBe(false)
    } finally {
      controller.dispose()
    }
  })
})
