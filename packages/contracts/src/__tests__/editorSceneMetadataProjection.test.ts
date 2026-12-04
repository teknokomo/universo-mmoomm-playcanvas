import { describe, expect, it } from 'vitest'
import {
  normalizePlayCanvasRuntimeManifestMetadata,
  projectMmoommEditorSceneMetadata,
  resolveRuntimeSceneConfig
} from '../playcanvas/mmoommRuntimeMetadata'

const editorEntity = (values: Partial<Record<string, unknown>>) => ({
  id: 'entity',
  name: 'Entity',
  enabled: true,
  renderable: true,
  ...values
})

describe('MMOOMM Editor scene metadata projection', () => {
  it('projects the existing ship, station, and camera defaults into product metadata', () => {
    const metadata = {
      productId: 'universo-mmoomm',
      opaque: { retained: true },
      mmoomm: {
        scene: { authorNote: 'keep scene metadata' },
        provenance: { source: 'snapshot', authoringFlow: 'old-flow' },
        productFlag: true
      }
    }
    const projected = projectMmoommEditorSceneMetadata({
      metadata,
      entities: [
        editorEntity({ id: 'ship-1', name: 'MMOOMM Ship', position: [1, 2, 3], scale: [8, 4, 4] }),
        editorEntity({ id: 'station-1', name: 'MMOOMM Station', position: [72, 0, -48], scale: [48, 16, 16] }),
        editorEntity({ id: 'camera-1', name: 'MMOOMM Follow Camera', position: [0, 28, 48] }),
        editorEntity({ id: 'disabled-camera', name: 'MMOOMM Follow Camera', enabled: false })
      ]
    })

    expect(projected).toMatchObject({
      productId: 'universo-mmoomm',
      opaque: { retained: true },
      mmoomm: {
        productFlag: true,
        provenance: { source: 'snapshot', authoringFlow: 'playcanvas-editor-native-scene' },
        scene: {
          authorNote: 'keep scene metadata',
          controlledObjectId: 'ship-1',
          targetObjectId: 'station-1',
          cruiseSpeed: 36,
          intentDistance: 720,
          objects: [
            {
              id: 'ship-1',
              position: { x: 1, y: 2, z: 3 },
              scale: { x: 8, y: 4, z: 4 },
              selectable: true
            },
            {
              id: 'station-1',
              position: { x: 72, y: 0, z: -48 },
              scale: { x: 48, y: 16, z: 16 },
              selectable: true,
              guard: true
            },
            {
              id: 'camera-1',
              role: 'camera',
              position: { x: 0, y: 28, z: 48 },
              scale: { x: 1, y: 1, z: 1 },
              selectable: false
            }
          ]
        }
      }
    })

    const manifestMetadata = normalizePlayCanvasRuntimeManifestMetadata(projected)
    expect(manifestMetadata).toMatchObject({
      mmoomm: {
        scene: {
          controlledObjectId: 'ship-1',
          targetObjectId: 'station-1',
          objects: [
            { id: 'ship-1', position: { x: 1, y: 2, z: 3 }, scale: { x: 8, y: 4, z: 4 }, selectable: true },
            { id: 'station-1', position: { x: 72, y: 0, z: -48 }, scale: { x: 48, y: 16, z: 16 }, selectable: true },
            { id: 'camera-1', role: 'camera', position: { x: 0, y: 28, z: 48 }, scale: { x: 1, y: 1, z: 1 }, selectable: false }
          ]
        }
      }
    })
    expect(resolveRuntimeSceneConfig(manifestMetadata)).toMatchObject({
      objects: [
        { id: 'ship-1', position: { x: 1, y: 2, z: 3 }, scale: { x: 8, y: 4, z: 4 }, selectable: true },
        { id: 'station-1', position: { x: 72, y: 0, z: -48 }, scale: { x: 48, y: 16, z: 16 }, selectable: true },
        { id: 'camera-1', role: 'camera', position: { x: 0, y: 28, z: 48 }, scale: { x: 1, y: 1, z: 1 }, selectable: false }
      ]
    })
  })

  it('removes stale scene projection when the required renderable entities are absent', () => {
    const metadata = {
      opaque: 'retained',
      mmoomm: {
        scene: { controlledObjectId: 'stale' },
        visualLab: { projectRole: 'visual-linkup-lab' },
        provenance: { source: 'snapshot', authoringFlow: 'playcanvas-editor-native-scene' }
      }
    }

    expect(
      projectMmoommEditorSceneMetadata({
        metadata,
        entities: [editorEntity({ id: 'ship-1', name: 'MMOOMM Ship' })]
      })
    ).toEqual({
      opaque: 'retained',
      mmoomm: { visualLab: { projectRole: 'visual-linkup-lab' }, provenance: { source: 'snapshot' } }
    })
  })

  it('ignores disabled and non-renderable named ship and station candidates', () => {
    const projected = projectMmoommEditorSceneMetadata({
      metadata: { opaque: 'retained' },
      entities: [
        editorEntity({ id: 'ship-disabled', name: 'MMOOMM Ship', enabled: false }),
        editorEntity({ id: 'ship-hidden', name: 'MMOOMM Ship', renderable: false }),
        editorEntity({ id: 'ship-active', name: 'MMOOMM Ship' }),
        editorEntity({ id: 'station-disabled', name: 'MMOOMM Station', enabled: false }),
        editorEntity({ id: 'station-hidden', name: 'MMOOMM Station', renderable: false }),
        editorEntity({ id: 'station-active', name: 'MMOOMM Station' })
      ]
    })

    expect(projected).toMatchObject({
      opaque: 'retained',
      mmoomm: {
        scene: {
          controlledObjectId: 'ship-active',
          targetObjectId: 'station-active',
          objects: [{ id: 'ship-active' }, { id: 'station-active' }]
        }
      }
    })
  })

  it.each([
    ['ship', editorEntity({ id: 'ship-duplicate', name: 'MMOOMM Ship' })],
    ['station', editorEntity({ id: 'station-duplicate', name: 'MMOOMM Station' })]
  ])('removes stale scene projection when enabled renderable %s candidates are ambiguous', (_name, duplicate) => {
    const metadata = {
      opaque: 'retained',
      mmoomm: {
        scene: { controlledObjectId: 'stale' },
        visualLab: { projectRole: 'visual-linkup-lab' },
        provenance: { source: 'snapshot', authoringFlow: 'playcanvas-editor-native-scene' }
      }
    }
    const projected = projectMmoommEditorSceneMetadata({
      metadata,
      entities: [editorEntity({ id: 'ship-1', name: 'MMOOMM Ship' }), editorEntity({ id: 'station-1', name: 'MMOOMM Station' }), duplicate]
    })

    expect(projected).toEqual({
      opaque: 'retained',
      mmoomm: { visualLab: { projectRole: 'visual-linkup-lab' }, provenance: { source: 'snapshot' } }
    })
  })

  it('omits camera projection when multiple enabled named cameras exist', () => {
    const projected = projectMmoommEditorSceneMetadata({
      metadata: { opaque: 'retained' },
      entities: [
        editorEntity({ id: 'ship-1', name: 'MMOOMM Ship' }),
        editorEntity({ id: 'station-1', name: 'MMOOMM Station' }),
        editorEntity({ id: 'camera-1', name: 'MMOOMM Follow Camera' }),
        editorEntity({ id: 'camera-2', name: 'MMOOMM Follow Camera' })
      ]
    })

    expect(projected).toMatchObject({
      mmoomm: {
        scene: {
          controlledObjectId: 'ship-1',
          targetObjectId: 'station-1',
          objects: [{ id: 'ship-1' }, { id: 'station-1' }]
        }
      }
    })
    const scene = (projected?.mmoomm as { scene?: { objects?: Array<{ role?: string }> } } | undefined)?.scene
    expect(scene?.objects).toHaveLength(2)
    expect(scene?.objects?.some((entity) => entity.role === 'camera')).toBe(false)
  })

  it('retains existing metadata without deriving product fields from malformed or script-bearing entity input', () => {
    const metadata = { opaque: { preserved: true } }

    expect(
      projectMmoommEditorSceneMetadata({
        metadata,
        entities: [
          editorEntity({ id: 'ship-1', name: 'MMOOMM Ship', components: { script: { scripts: { flightControl: {} } } } }),
          editorEntity({ id: 'station-1', name: 'MMOOMM Station' })
        ]
      })
    ).toBe(metadata)
  })
})
