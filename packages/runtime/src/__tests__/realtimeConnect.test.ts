import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectMmoommRealtime } from '../realtime/connect.js'
import type { MmoommRealtimeConnectionOptions } from '../realtime/connect.js'

const { clientConstructorMock, joinOrCreateMock } = vi.hoisted(() => ({
  clientConstructorMock: vi.fn(),
  joinOrCreateMock: vi.fn()
}))

vi.mock('@colyseus/sdk', () => ({
  Client: class {
    constructor(...args: unknown[]) {
      clientConstructorMock(...args)
    }

    joinOrCreate(...args: unknown[]) {
      return joinOrCreateMock(...args)
    }
  }
}))

type Ship = {
  shipId: string
  position: { x: number; y: number; z: number }
  velocity?: { x: number; y: number; z: number }
  heading?: { x: number; y: number; z: number }
  lastProcessedInputSeq?: number
}

type RoomState = { ships: Map<string, Ship> }

type RoomCallbacks = {
  localShipAssigned?: (payload: unknown) => void
  stateChange?: (state: RoomState) => void
  drop?: () => void
  reconnect?: () => void
  leave?: (code?: number) => void
}

const createRoom = () => {
  const callbacks: RoomCallbacks = {}
  const state: RoomState = {
    ships: new Map([
      [
        'ship-1',
        {
          shipId: 'ship-1',
          position: { x: 12, y: 2, z: -3 },
          velocity: { x: 1, y: 0, z: 0 },
          heading: { x: 1, y: 0, z: 0 },
          lastProcessedInputSeq: 0
        }
      ]
    ])
  }
  const room = {
    state,
    reconnection: {} as Record<string, unknown>,
    send: vi.fn(),
    leave: vi.fn().mockResolvedValue(undefined),
    onMessage: vi.fn((_type: string, callback: (payload: unknown) => void) => {
      callbacks.localShipAssigned = callback
    }),
    onStateChange: vi.fn((callback: (nextState: RoomState) => void) => {
      callbacks.stateChange = callback
    }),
    onDrop: vi.fn((callback: () => void) => {
      callbacks.drop = callback
    }),
    onReconnect: vi.fn((callback: () => void) => {
      callbacks.reconnect = callback
    }),
    onLeave: vi.fn((callback: (code?: number) => void) => {
      callbacks.leave = callback
    })
  }
  return { room, callbacks }
}

const createOptions = (overrides: Partial<MmoommRealtimeConnectionOptions> = {}) => {
  const canvas = { dataset: {} } as unknown as HTMLCanvasElement
  const statuses: string[] = []
  const assigned: boolean[] = []
  const summaries: Array<{ total: number; remote: number }> = []
  const options: MmoommRealtimeConnectionOptions = {
    applicationId: 'app-1',
    apiBaseUrl: '/api/v1',
    runtimeAccessMode: 'member',
    moduleCodename: null,
    canvas,
    canControlScene: true,
    controlledObjectId: 'controlled',
    entities: new Map(),
    isDisposed: () => false,
    resolveFlightControl: () => null,
    resolveRemoteShips: () => null,
    localShipIdRef: { current: null },
    intentSeqRef: { current: 0 },
    predictionQueueRef: { current: [] },
    authoritativeUpdateCountRef: { current: 0 },
    onRealtimeStatus: (status) => statuses.push(status),
    onParticipantSummary: (summary) => summaries.push(summary),
    onLocalShipAssigned: (value) => assigned.push(value),
    ...overrides
  }
  return { options, canvas, statuses, assigned, summaries }
}

const createDeferred = <T>() => {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

const flushMicrotasks = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
}

describe('connectMmoommRealtime', () => {
  beforeEach(() => {
    clientConstructorMock.mockReset()
    joinOrCreateMock.mockReset()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ csrfToken: 'csrf-test-token' }) }))
    vi.stubGlobal('window', {
      location: { origin: 'https://platform.test' },
      setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
      clearTimeout: (...args: Parameters<typeof clearTimeout>) => clearTimeout(...args)
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('authorizes the room, applies authoritative state, and reports reconnect recovery', async () => {
    const { room, callbacks } = createRoom()
    joinOrCreateMock.mockResolvedValue(room)
    const { options, canvas, statuses, summaries } = createOptions({
      widgetId: 'widget-1',
      currentWorkspaceId: 'workspace-1',
      objectCollectionId: 'collection-1',
      moduleCodename: 'mmoomm-flight'
    })

    const connection = connectMmoommRealtime(options)
    await connection.ready
    callbacks.localShipAssigned?.({ shipId: 'ship-1' })

    expect(fetch).toHaveBeenCalledWith('https://platform.test/api/v1/auth/csrf', { credentials: 'include' })
    expect(clientConstructorMock).toHaveBeenCalledWith('wss://platform.test', {
      headers: { 'X-CSRF-Token': 'csrf-test-token' }
    })
    expect(joinOrCreateMock).toHaveBeenCalledWith('fixed_tick_scene', {
      accessMode: 'member',
      applicationId: 'app-1',
      widgetId: 'widget-1',
      workspaceId: 'workspace-1',
      objectCollectionId: 'collection-1',
      moduleCodename: 'mmoomm-flight'
    })
    expect(room.reconnection).toMatchObject({ enabled: true, minUptime: 0, maxRetries: 10, minDelay: 250, maxDelay: 2000 })
    expect(connection.getRoom()).toBe(room)
    expect(room.send).toHaveBeenCalledWith('identify_local_ship', {})
    expect(canvas.dataset).toMatchObject({
      realtimeStatus: 'connected',
      authoritativeShipX: '12.00',
      authoritativeShipY: '2.00',
      authoritativeShipZ: '-3.00'
    })
    expect(summaries.at(-1)).toEqual({ total: 1, remote: 0 })

    vi.useFakeTimers()
    callbacks.drop?.()
    callbacks.reconnect?.()
    expect(statuses.slice(-2)).toEqual(['reconnecting', 'restored'])
    expect(canvas.dataset.reconnectRestored).toBe('true')
    expect(room.send).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1200)
    expect(statuses.at(-1)).toBe('connected')

    connection.dispose()
    expect(room.leave).toHaveBeenCalledExactlyOnceWith(true)
    expect(connection.getRoom()).toBeNull()
  })

  it('leaves a room that resolves after the connection has been disposed', async () => {
    const deferredRoom = createDeferred<ReturnType<typeof createRoom>['room']>()
    const { room, callbacks } = createRoom()
    joinOrCreateMock.mockReturnValue(deferredRoom.promise)
    const { options } = createOptions()
    const connection = connectMmoommRealtime(options)

    await vi.waitFor(() => expect(joinOrCreateMock).toHaveBeenCalledOnce())
    connection.dispose()
    await connection.ready
    deferredRoom.resolve(room)
    await flushMicrotasks()

    expect(room.leave).toHaveBeenCalledExactlyOnceWith(true)
    expect(room.onMessage).not.toHaveBeenCalled()
    expect(room.onStateChange).not.toHaveBeenCalled()
    expect(callbacks.localShipAssigned).toBeUndefined()
    expect(connection.getRoom()).toBeNull()
  })

  it('ignores a successful CSRF response that arrives after disposal', async () => {
    const deferredResponse = createDeferred<{ ok: boolean; json: () => Promise<{ csrfToken: string }> }>()
    const fetchMock = vi.fn(() => deferredResponse.promise)
    vi.stubGlobal('fetch', fetchMock)
    const { options, statuses, assigned } = createOptions()
    const connection = connectMmoommRealtime(options)

    expect(fetchMock).toHaveBeenCalledOnce()
    connection.dispose()
    deferredResponse.resolve({ ok: true, json: async () => ({ csrfToken: 'late-token' }) })
    await flushMicrotasks()

    expect(clientConstructorMock).not.toHaveBeenCalled()
    expect(joinOrCreateMock).not.toHaveBeenCalled()
    expect(statuses).toEqual(['connecting'])
    expect(assigned).toEqual([false])
  })

  it('does not report a late CSRF failure after disposal', async () => {
    const deferredResponse = createDeferred<{ ok: boolean; status: number }>()
    const fetchMock = vi.fn(() => deferredResponse.promise)
    vi.stubGlobal('fetch', fetchMock)
    const { options, statuses, assigned } = createOptions()
    const connection = connectMmoommRealtime(options)

    expect(fetchMock).toHaveBeenCalledOnce()
    connection.dispose()
    deferredResponse.resolve({ ok: false, status: 403 })
    await flushMicrotasks()

    expect(clientConstructorMock).not.toHaveBeenCalled()
    expect(joinOrCreateMock).not.toHaveBeenCalled()
    expect(statuses).toEqual(['connecting'])
    expect(assigned).toEqual([false])
  })

  it('ignores registered room events after disposal', async () => {
    const { room, callbacks } = createRoom()
    joinOrCreateMock.mockResolvedValue(room)
    const { options, canvas, statuses, assigned } = createOptions()
    const connection = connectMmoommRealtime(options)
    await connection.ready
    const statusCount = statuses.length

    connection.dispose()
    callbacks.localShipAssigned?.({ shipId: 'late-ship' })
    callbacks.drop?.()
    callbacks.reconnect?.()
    callbacks.leave?.(1000)
    callbacks.stateChange?.({ ships: new Map() })

    expect(assigned).toEqual([false])
    expect(statuses).toHaveLength(statusCount)
    expect(canvas.dataset.reconnectRestored).toBeUndefined()
    expect(room.send).toHaveBeenCalledTimes(1)
    expect(room.leave).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('fails closed when the CSRF endpoint rejects authorization', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    const { options, statuses } = createOptions()
    const connection = connectMmoommRealtime(options)

    await connection.ready

    expect(statuses.at(-1)).toBe('unauthorized')
    expect(clientConstructorMock).not.toHaveBeenCalled()
    expect(joinOrCreateMock).not.toHaveBeenCalled()
    expect(connection.getRoom()).toBeNull()
  })
})
