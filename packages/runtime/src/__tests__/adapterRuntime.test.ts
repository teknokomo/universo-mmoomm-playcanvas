import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayCanvasWidgetApiRequest } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE } from '@teknokomo/mmoomm-contracts/colyseus'
import { createMmoommPlayCanvasAdapter, createMmoommVisualLabAdapter } from '../adapter/runtime.js'
import type { MmoommPlayCanvasRuntimeOptions, MmoommRuntimeEvent, MmoommRuntimeEventPayload } from '../adapter/contract.js'
import type { MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts'

const { connectMmoommRealtimeMock } = vi.hoisted(() => ({ connectMmoommRealtimeMock: vi.fn() }))

vi.mock('../realtime/connect.js', () => ({ connectMmoommRealtime: connectMmoommRealtimeMock }))

vi.mock('playcanvas', () => {
  class Vec3 {
    constructor(public x = 0, public y = 0, public z = 0) {}

    clone(): Vec3 {
      return new Vec3(this.x, this.y, this.z)
    }

    sub(other: Vec3): Vec3 {
      this.x -= other.x
      this.y -= other.y
      this.z -= other.z
      return this
    }

    normalize(): Vec3 {
      const length = Math.hypot(this.x, this.y, this.z)
      if (length > 0) {
        this.x /= length
        this.y /= length
        this.z /= length
      }
      return this
    }
  }
  class Color {
    constructor(public r = 0, public g = 0, public b = 0) {}
  }
  class SphereGeometry {
    constructor(_options?: { radius?: number; latitudeBands?: number; longitudeBands?: number }) {}
  }
  class MeshInstance {
    constructor(_mesh: unknown, _material: unknown) {}
  }
  class Mesh {
    static fromGeometry(): unknown {
      return {}
    }
  }
  class Entity {
    readonly children: Entity[] = []
    readonly position = { x: 0, y: 0, z: 0 }
    camera?: {
      nearClip: number
      farClip: number
      screenToWorld: (_screenX: number, _screenY: number, depth: number) => Vec3
      worldToScreen: () => { x: number; y: number }
    }
    render?: { meshInstances: unknown[]; type?: string }
    script?: unknown
    enabled = true
    destroyed = false

    constructor(readonly name: string) {}

    addComponent(type: string, data?: { type?: string }): void {
      if (type === 'camera') {
        this.camera = {
          nearClip: 0.1,
          farClip: 100,
          screenToWorld: (_screenX: number, _screenY: number, depth: number) => new Vec3(depth, 0, 0),
          worldToScreen: () => ({ x: 0, y: 0 })
        }
      }
      if (type === 'render') this.render = { meshInstances: [], type: data?.type }
    }

    setEulerAngles(): void {}
    setLocalEulerAngles(): void {}
    addChild(entity: Entity): void {
      this.children.push(entity)
    }
    setPosition(x: number, y: number, z: number): void {
      Object.assign(this.position, { x, y, z })
    }
    setLocalPosition(x: number, y: number, z: number): void {
      this.setPosition(x, y, z)
    }
    setLocalScale(): void {}
    getPosition(): { x: number; y: number; z: number } {
      return this.position
    }
    lookAt(): void {}
    rotate(): void {}
    destroy(): void {
      this.destroyed = true
    }
  }
  class StandardMaterial {
    update(): void {}
    destroy(): void {}
  }
  return { BLEND_ADDITIVE: 1, BLEND_NORMAL: 0, Color, Entity, Mesh, MeshInstance, SphereGeometry, StandardMaterial, Vec3 }
})

const createCanvas = (): HTMLCanvasElement =>
  ({
    width: 640,
    height: 480,
    dataset: {},
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 480, right: 640, bottom: 480, x: 0, y: 0, toJSON: () => ({}) }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  } as unknown as HTMLCanvasElement)

const createApp = () => ({
  graphicsDevice: {},
  scene: { ambientLight: null, fog: { type: 'none', color: null, density: 0 } },
  root: {
    children: [] as unknown[],
    addChild(entity: unknown) {
      this.children.push(entity)
    }
  }
})

const baseRuntimeOptions: MmoommPlayCanvasRuntimeOptions = {
  apiBaseUrl: '/api/v1',
  canControlScene: false,
  moduleCodename: null,
  runtimeAccessMode: 'member',
  widgetCapabilities: { createUuidV7: () => '00000000-0000-7000-8000-000000000001' },
  sceneObjects: [
    { id: 'controlled', position: { x: 0, y: 0, z: 0 }, scale: { x: 4, y: 2, z: 2 } },
    { id: 'target', position: { x: 20, y: 0, z: 0 }, scale: { x: 3, y: 3, z: 3 }, selectable: true }
  ],
  controlledObjectId: 'controlled',
  targetObjectId: 'target'
}

const visualLabScene: MmoommVisualLabScene = {
  projectRole: 'visual-linkup-lab',
  variantCount: 1,
  objectTypes: ['ship'],
  variants: [
    {
      index: 1,
      slug: 'ship',
      title: 'Ship',
      family: 'ship',
      fogDensity: 0.014,
      coreOpacity: 0.6,
      glowOpacity: 0.3,
      shellScale: 1.2
    }
  ],
  sceneFog: { type: 'exp2', color: [0.04, 0.05, 0.08], density: 0.014 },
  objects: [
    {
      id: 'ship',
      name: 'Ship',
      variant: 'ship',
      family: 'ship',
      objectType: 'ship',
      primitive: 'box',
      position: { x: 0, y: 0, z: 0 },
      scale: { x: 2, y: 1, z: 3 },
      coreOpacity: 0.6,
      glowColor: { r: 0.3, g: 0.6, b: 1 },
      glowOpacity: 0.3,
      shellScale: 1.2
    }
  ]
}

beforeEach(() => {
  connectMmoommRealtimeMock.mockReset()
  connectMmoommRealtimeMock.mockImplementation((options: { canvas: HTMLCanvasElement; onRealtimeStatus?: (status: string) => void }) => {
    options.canvas.dataset.realtimeStatus = 'unavailable'
    options.onRealtimeStatus?.('unavailable')
    return { ready: Promise.resolve(), getRoom: () => null, dispose: vi.fn() }
  })
})

describe('product PlayCanvas host adapters', () => {
  it('mounts MMOOMM into the supplied host app and exposes a typed widget controller', async () => {
    const canvas = createCanvas()
    const adapter = createMmoommPlayCanvasAdapter(baseRuntimeOptions)
    const mount = adapter.mount({ app: createApp(), canvas, container: {} as HTMLDivElement })

    await mount.ready

    expect(adapter.contractVersion).toBe(3)
    expect(canvas.dataset.realtimeStatus).toBe('unavailable')
    expect(mount.entities.has('controlled')).toBe(true)
    const controlledEntity = mount.entities.get('controlled') as { children: Array<{ render?: { type?: string } }> }
    const stationEntity = mount.entities.get('target') as { children: Array<{ render?: { type?: string } }> }
    expect(controlledEntity.children.map((part) => part.render?.type).sort()).toEqual(['box', 'box', 'cone', 'sphere'])
    expect(stationEntity.children.map((part) => part.render?.type).sort()).toEqual(['box', 'box', 'sphere', 'torus'])
    expect(mount.hostBridge?.getParticipants()).toEqual({ total: 0, remote: 0 })
    expect(mount.widgetController?.getSnapshot().status.id).toBe('unavailable')
    expect(mount.widgetController?.getSnapshot().actions.some((action) => action.id === 'open-economy')).toBe(true)
    expect(mount.widgetController?.getSnapshot().dialogs[0]?.id).toBe('economy')
    expect(mount.widgetController?.getSnapshot().participantLabel?.localized?.ru).toBe('Корабли')

    mount.dispose?.()
    mount.dispose?.()

    expect((canvas as HTMLCanvasElement & { __playcanvasMoveToTarget?: unknown }).__playcanvasMoveToTarget).toBeUndefined()
  })

  it('hydrates world structures from a snapshot and preserves newer realtime placements during snapshot races', async () => {
    let onStructurePlacementUpdated: ((event: MmoommRuntimeEventPayload<'mmoomm_structure_placement_updated'>) => void) | undefined
    let onLogisticsShipmentUpdated: (() => void) | undefined
    connectMmoommRealtimeMock.mockImplementationOnce(
      (options: {
        onStructurePlacementUpdated?: (event: MmoommRuntimeEventPayload<'mmoomm_structure_placement_updated'>) => void
        onLogisticsShipmentUpdated?: () => void
      }) => {
        onStructurePlacementUpdated = options.onStructurePlacementUpdated
        onLogisticsShipmentUpdated = options.onLogisticsShipmentUpdated
        return { ready: Promise.resolve(), getRoom: () => null, dispose: vi.fn() }
      }
    )

    const app = createApp()
    const mount = createMmoommPlayCanvasAdapter(baseRuntimeOptions).mount({
      app,
      canvas: createCanvas(),
      container: {} as HTMLDivElement
    })
    await mount.ready

    let logisticsUpdateCount = 0
    const unsubscribeLogisticsUpdates = mount.widgetController?.subscribeMmoommRuntimeEvent('mmoomm_logistics_shipment_updated', () => {
      logisticsUpdateCount += 1
    })
    onLogisticsShipmentUpdated?.()
    expect(logisticsUpdateCount).toBe(1)
    unsubscribeLogisticsUpdates?.()
    onLogisticsShipmentUpdated?.()
    expect(logisticsUpdateCount).toBe(1)

    const newerPlacement = {
      placementId: '019b0000-0000-7000-8000-000000000101',
      blueprintCode: 'habitat',
      zoneCode: 'starter-zone',
      position: { x: 3_000, y: 0, z: 4_000 },
      collisionRadiusMm: 1_000,
      placedAtMs: 2_000
    }
    onStructurePlacementUpdated?.({
      operationId: '019b0000-0000-7000-8000-000000000101',
      revision: 2,
      placement: newerPlacement
    })

    const snapshotPlacement = {
      placementId: '019b0000-0000-7000-8000-000000000102',
      blueprintCode: 'habitat',
      zoneCode: 'starter-zone',
      position: { x: -3_000, y: 0, z: 4_000 },
      collisionRadiusMm: 1_000,
      name: { en: 'Habitat', ru: 'Жилой модуль' },
      placedAtMs: 1_000
    }
    const publishSnapshot = (revision: number, placements: (typeof snapshotPlacement)[]): void => {
      const event: MmoommRuntimeEvent = {
        type: 'mmoomm_structure_placements_snapshot',
        payload: {
          revision,
          serverNowMs: 3_000,
          worldName: { en: 'Sol', ru: 'Солнце' },
          blueprints: [],
          placements
        }
      }
      ;(
        mount.widgetController as unknown as {
          publishMmoommRuntimeEvent: (snapshot: MmoommRuntimeEvent) => void
        }
      ).publishMmoommRuntimeEvent(event)
    }
    publishSnapshot(1, [snapshotPlacement])

    const root = app.root as unknown as { children: Array<{ name: string; destroyed: boolean }> }
    const newerEntity = root.children.find(
      (entity) => entity.name === `mmoomm-structure-${newerPlacement.placementId}` && !entity.destroyed
    )
    expect(newerEntity).toBeDefined()
    expect(
      root.children.filter((entity) => entity.name === `mmoomm-structure-${newerPlacement.placementId}` && !entity.destroyed)
    ).toHaveLength(1)
    expect(root.children.some((entity) => entity.name === `mmoomm-structure-${snapshotPlacement.placementId}`)).toBe(true)

    publishSnapshot(3, [snapshotPlacement])
    expect(newerEntity?.destroyed).toBe(true)
    onStructurePlacementUpdated?.({
      operationId: '019b0000-0000-7000-8000-000000000103',
      revision: 2,
      placement: newerPlacement
    })
    expect(newerEntity?.destroyed).toBe(true)
    expect(
      root.children.filter((entity) => entity.name === `mmoomm-structure-${newerPlacement.placementId}` && !entity.destroyed)
    ).toHaveLength(0)

    mount.dispose?.()
  })

  it('exposes product scene and asteroid raycasts on the canvas and removes them on dispose', async () => {
    const canvas = createCanvas() as HTMLCanvasElement & {
      __playcanvasPickAt?: (clientX: number, clientY: number, includePlane: boolean) => unknown
      __playcanvasPickAsteroid?: (clientX: number, clientY: number) => unknown
    }
    const previousPickAt = vi.fn()
    const previousPickAsteroid = vi.fn()
    canvas.__playcanvasPickAt = previousPickAt
    canvas.__playcanvasPickAsteroid = previousPickAsteroid
    const miningState = {
      asteroids: [
        {
          code: 'AST-TEST',
          name: 'Test asteroid',
          resourceCode: 'ORE',
          position: { x: 10, y: 0, z: 0 },
          scale: 2,
          totalQuantityKg: 10,
          remainingQuantityKg: 10,
          status: 'Active',
          visualVariant: 0
        }
      ],
      constants: {
        miningRadiusMeters: 80,
        miningCooldownMs: 300,
        chunkMassMinKg: 1,
        chunkMassMaxKg: 5,
        chunkVisualLifetimeMs: 1000,
        statePollMs: 10_000
      }
    }
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => (input.path === '/economy/mining/state' ? miningState : {}))
    const adapter = createMmoommPlayCanvasAdapter({
      ...baseRuntimeOptions,
      applicationId: 'runtime-application',
      widgetCapabilities: {
        data: { request, invalidateQueryFamily: vi.fn(async () => undefined) },
        createUuidV7: () => '00000000-0000-7000-8000-000000000001'
      }
    })
    const mount = adapter.mount({ app: createApp(), canvas, container: {} as HTMLDivElement })

    await mount.ready
    await vi.waitFor(() => expect(canvas.dataset.miningAsteroidCount).toBe('1'))

    expect(canvas.__playcanvasPickAt).not.toBe(previousPickAt)
    expect(canvas.__playcanvasPickAsteroid).not.toBe(previousPickAsteroid)
    expect(canvas.__playcanvasPickAsteroid?.(320, 240)).toEqual({
      code: 'AST-TEST',
      point: { x: 10, y: 0, z: 0 }
    })
    expect(canvas.__playcanvasPickAt?.(320, 240, false)).toEqual({
      objectId: 'target',
      point: { x: 20, y: 0, z: 0 }
    })

    mount.dispose?.()

    expect(canvas.__playcanvasPickAsteroid).toBe(previousPickAsteroid)
    expect(canvas.__playcanvasPickAt).toBe(previousPickAt)
  })

  it('routes only validated product movement messages through the generic host bridge', async () => {
    let receiveLeaseAcknowledgement: ((payload: unknown) => void) | null = null
    const room = {
      send: vi.fn(),
      onMessage: vi.fn((messageType: string, callback: (payload: unknown) => void) => {
        if (messageType === MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE) receiveLeaseAcknowledgement = callback
        return vi.fn()
      })
    }
    const shipId = '00000000-0000-7000-8000-000000000003'
    const controllerId = '00000000-0000-7000-8000-000000000004'
    const operationId = '00000000-0000-7000-8000-000000000005'
    const revokeOperationId = '00000000-0000-7000-8000-000000000006'
    const missionListOperationId = '00000000-0000-7000-8000-000000000020'
    const leaseRequest = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      if (input.path !== '/mmoomm/commands') return {}
      const body = input.body as { operationId: string; commandName: string; payload?: { controllerId?: string } }
      const revoking = body.commandName === 'mmoomm.control.revoke'
      const response = {
        contractVersion: 1,
        operationId: body.operationId,
        status: 'completed',
        result: {
          shipId,
          controllerId: revoking ? null : body.payload?.controllerId,
          fencingToken: 17,
          leaseExpiresAtMs: revoking ? null : Date.now() + 60_000
        }
      }
      if (!revoking) {
        receiveLeaseAcknowledgement?.({ operationId: body.operationId, shipId, fencingToken: 17 })
      }
      return response
    })
    const controlRequests = () =>
      leaseRequest.mock.calls.filter(
        ([input]) =>
          input.path === '/mmoomm/commands' &&
          typeof (input.body as { commandName?: unknown } | undefined)?.commandName === 'string' &&
          (input.body as { commandName: string }).commandName.startsWith('mmoomm.control.')
      )
    connectMmoommRealtimeMock.mockImplementationOnce(
      (options: {
        canvas: HTMLCanvasElement
        localShipIdRef: { current: string | null }
        onRealtimeStatus?: (status: string) => void
        onLocalShipAssigned?: (assigned: boolean) => void
      }) => {
        options.canvas.dataset.realtimeStatus = 'connected'
        options.localShipIdRef.current = 'ship:019ccefc-2f7b-7b36-82f4-85cdb1312201'
        options.onRealtimeStatus?.('connected')
        options.onLocalShipAssigned?.(true)
        return { ready: Promise.resolve(), getRoom: () => room, dispose: vi.fn() }
      }
    )

    const canvas = createCanvas()
    const adapter = createMmoommPlayCanvasAdapter({
      ...baseRuntimeOptions,
      applicationId: 'runtime-application',
      widgetId: 'runtime-widget',
      canControlScene: true,
      widgetCapabilities: {
        data: { request: leaseRequest, invalidateQueryFamily: vi.fn(async () => undefined) },
        createUuidV7: vi
          .fn()
          .mockReturnValueOnce(missionListOperationId)
          .mockReturnValueOnce(controllerId)
          .mockReturnValueOnce(operationId)
          .mockReturnValueOnce(revokeOperationId)
      }
    })
    const mount = adapter.mount({ app: createApp(), canvas, container: {} as HTMLDivElement })
    await mount.ready

    expect(mount.hostBridge?.sendMessage('admin', { deleteAll: true })).toBe(false)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'stop', seq: 1 })).toBe(false)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_point', target: { x: 5, y: 0, z: 0 }, extra: true })).toBe(false)
    expect(mount.widgetController?.getControlCredential()).toBeNull()
    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_point', target: { x: 5, y: 0, z: 0 } })).toBe(false)
    expect(room.send).not.toHaveBeenCalled()

    mount.widgetController?.dispatch({ type: 'activate', actionId: 'acquire-control' })
    await vi.waitFor(() => expect(mount.widgetController?.getControlCredential()).toEqual({ controllerId, fencingToken: 17 }))

    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_point', target: { x: 5, y: 0, z: 0 } })).toBe(true)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_object', objectId: ' station ' })).toBe(true)

    expect(room.send).toHaveBeenNthCalledWith(1, 'intent', {
      type: 'move_to_point',
      target: { x: 5, y: 0, z: 0 },
      seq: 1,
      controllerId,
      fencingToken: 17
    })
    expect(room.send).toHaveBeenNthCalledWith(2, 'intent', {
      type: 'move_to_object',
      objectId: 'station',
      seq: 2,
      controllerId,
      fencingToken: 17
    })
    expect(controlRequests()).toHaveLength(1)
    expect((controlRequests()[0]?.[0].body as { commandName: string }).commandName).toBe('mmoomm.control.acquire')

    mount.widgetController?.dispatch({ type: 'activate', actionId: 'release-control' })
    await vi.waitFor(() => expect(controlRequests()).toHaveLength(2))
    expect((controlRequests()[1]?.[0].body as { commandName: string }).commandName).toBe('mmoomm.control.revoke')
    mount.dispose?.()
  })

  it('mounts Visual Linkup in the host app and delegates camera input without owning app lifecycle', () => {
    const app = createApp()
    const start = vi.fn()
    Object.assign(app, { start })
    const canvas = createCanvas()
    const adapter = createMmoommVisualLabAdapter({
      visualLabScene,
      requiresRuntimeModule: true,
      runtimeAccessMode: 'public',
      widgetCapabilities: { createUuidV7: () => '00000000-0000-7000-8000-000000000001' }
    })
    const mount = adapter.mount({ app, canvas, container: {} as HTMLDivElement })

    expect(start).not.toHaveBeenCalled()
    expect(canvas.dataset.runtimeSceneMode).toBe('visual_lab')
    expect(canvas.dataset.runtimeModuleExecuted).toBe('true')
    expect(app.root.children.length).toBeGreaterThan(0)
    expect(mount.widgetController?.getSnapshot().participantLabel).toBeUndefined()
    expect(mount.widgetController?.getSnapshot().dialogs).toEqual([])
    expect(mount.widgetController?.getSnapshot().panels[0]?.choices[0]?.pressed).toBe(true)

    mount.onCameraControl?.('zoomIn')
    mount.onUpdate?.(1 / 60)
    mount.dispose?.()
    mount.dispose?.()

    expect(start).not.toHaveBeenCalled()
  })
})
