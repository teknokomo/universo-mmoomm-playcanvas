import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMmoommPlayCanvasAdapter, createMmoommVisualLabAdapter } from '../adapter/runtime.js'
import type { MmoommPlayCanvasRuntimeOptions } from '../adapter/contract.js'
import type { MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts'

const { connectMmoommRealtimeMock } = vi.hoisted(() => ({ connectMmoommRealtimeMock: vi.fn() }))

vi.mock('../realtime/connect.js', () => ({ connectMmoommRealtime: connectMmoommRealtimeMock }))

vi.mock('playcanvas', () => {
  class Color {
    constructor(public r = 0, public g = 0, public b = 0) {}
  }
  class Entity {
    readonly children: Entity[] = []
    readonly position = { x: 0, y: 0, z: 0 }
    camera?: {
      nearClip: number
      farClip: number
      screenToWorld: () => { x: number; y: number; z: number }
      worldToScreen: () => { x: number; y: number }
    }
    render?: { meshInstances: unknown[]; type?: string }
    script?: unknown
    enabled = true

    constructor(readonly name: string) {}

    addComponent(type: string, data?: { type?: string }): void {
      if (type === 'camera') {
        this.camera = {
          nearClip: 0.1,
          farClip: 100,
          screenToWorld: () => ({ x: 0, y: 0, z: 0 }),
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
    destroy(): void {}
  }
  class StandardMaterial {
    update(): void {}
    destroy(): void {}
  }
  return { BLEND_ADDITIVE: 1, BLEND_NORMAL: 0, Color, Entity, StandardMaterial }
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

  it('routes only validated product movement messages through the generic host bridge', async () => {
    const room = { send: vi.fn() }
    connectMmoommRealtimeMock.mockImplementationOnce(
      (options: { canvas: HTMLCanvasElement; localShipIdRef: { current: string | null }; onRealtimeStatus?: (status: string) => void }) => {
        options.canvas.dataset.realtimeStatus = 'connected'
        options.localShipIdRef.current = 'ship:019ccefc-2f7b-7b36-82f4-85cdb1312201'
        options.onRealtimeStatus?.('connected')
        return { ready: Promise.resolve(), getRoom: () => room, dispose: vi.fn() }
      }
    )

    const canvas = createCanvas()
    const adapter = createMmoommPlayCanvasAdapter({ ...baseRuntimeOptions, canControlScene: true })
    const mount = adapter.mount({ app: createApp(), canvas, container: {} as HTMLDivElement })
    await mount.ready

    expect(mount.hostBridge?.sendMessage('admin', { deleteAll: true })).toBe(false)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'stop', seq: 1 })).toBe(false)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_point', target: { x: 5, y: 0, z: 0 }, extra: true })).toBe(false)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_point', target: { x: 5, y: 0, z: 0 } })).toBe(true)
    expect(mount.hostBridge?.sendMessage('intent', { type: 'move_to_object', objectId: ' station ' })).toBe(true)

    expect(room.send).toHaveBeenNthCalledWith(1, 'intent', { type: 'move_to_point', target: { x: 5, y: 0, z: 0 }, seq: 1 })
    expect(room.send).toHaveBeenNthCalledWith(2, 'intent', { type: 'move_to_object', objectId: 'station', seq: 2 })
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
