import type * as pc from 'playcanvas'
import type { MmoommCanvasPickResult, MmoommSceneObjectConfig, MmoommVector3 } from './contract.js'
import {
  addMmoommVectors,
  crossMmoommVectors,
  dotMmoommVectors,
  normalizeMmoommForward,
  normalizeMmoommVector,
  scaleMmoommVector
} from './movement.js'
import { DEFAULT_INTENT_DISTANCE } from './scripts.js'

interface ScenePickerOptions {
  canvas: HTMLCanvasElement
  sceneObjects: MmoommSceneObjectConfig[]
  controlledObjectId: string
  intentDistance?: number
  resolveCameraRay(clientX: number, clientY: number): { origin: pc.Vec3; direction: pc.Vec3 } | null
  resolveControlledPosition(): MmoommVector3 | null
  resolveFlightForward(): MmoommVector3
}

const intersectAabb = (origin: pc.Vec3, direction: pc.Vec3, center: MmoommVector3, halfExtents: MmoommVector3): number | null => {
  let nearT = -Infinity
  let farT = Infinity
  for (const axis of ['x', 'y', 'z'] as const) {
    const originValue = origin[axis]
    const directionValue = direction[axis]
    const min = center[axis] - halfExtents[axis]
    const max = center[axis] + halfExtents[axis]
    if (Math.abs(directionValue) < 0.000001) {
      if (originValue < min || originValue > max) return null
      continue
    }
    const first = (min - originValue) / directionValue
    const second = (max - originValue) / directionValue
    nearT = Math.max(nearT, Math.min(first, second))
    farT = Math.min(farT, Math.max(first, second))
    if (nearT > farT) return null
  }
  return farT >= 0 ? Math.max(0, nearT) : null
}

export const createMmoommScenePicker = (options: ScenePickerOptions) => {
  const pickAt = (clientX: number, clientY: number, includeFlightPlane: boolean): MmoommCanvasPickResult | null => {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null
    const ray = options.resolveCameraRay(clientX, clientY)
    if (!ray) return null

    let selected: { objectId: string; distance: number } | null = null
    for (const object of options.sceneObjects) {
      if (!object.selectable || object.id === options.controlledObjectId) continue
      const hit = intersectAabb(ray.origin, ray.direction, object.position, {
        x: Math.abs(object.scale.x) / 2,
        y: Math.abs(object.scale.y) / 2,
        z: Math.abs(object.scale.z) / 2
      })
      if (hit !== null && (!selected || hit < selected.distance)) selected = { objectId: object.id, distance: hit }
    }
    if (selected) {
      const object = options.sceneObjects.find((item) => item.id === selected?.objectId)
      return object ? { objectId: object.id, point: { ...object.position } } : null
    }
    if (!includeFlightPlane) return null

    const controlledPosition = options.resolveControlledPosition()
    if (!controlledPosition) return null
    const rect = options.canvas.getBoundingClientRect()
    const distance = options.intentDistance ?? DEFAULT_INTENT_DISTANCE
    const centerRay = options.resolveCameraRay(rect.left + rect.width / 2, rect.top + rect.height / 2)
    const centerForward = normalizeMmoommVector(
      centerRay ? { x: centerRay.direction.x, y: centerRay.direction.y, z: centerRay.direction.z } : options.resolveFlightForward()
    )
    const worldUp = { x: 0, y: 1, z: 0 }
    const right = normalizeMmoommForward(crossMmoommVectors(centerForward, worldUp), { x: 1, y: 0, z: 0 })
    const up = normalizeMmoommForward(crossMmoommVectors(right, centerForward), worldUp)
    const horizontalOffset = rect.width > 0 ? ((clientX - rect.left) / rect.width - 0.5) * 1.5 : 0
    const verticalOffset = rect.height > 0 ? (0.5 - (clientY - rect.top) / rect.height) * 1.5 : 0
    const farFromShip = {
      x: ray.origin.x + ray.direction.x * distance - controlledPosition.x,
      y: ray.origin.y + ray.direction.y * distance - controlledPosition.y,
      z: ray.origin.z + ray.direction.z * distance - controlledPosition.z
    }
    const farDirection = normalizeMmoommVector(farFromShip)
    const isBehindCameraForward = dotMmoommVectors(farDirection, centerForward) < 0.05
    const direction = normalizeMmoommVector(
      isBehindCameraForward
        ? addMmoommVectors(
            addMmoommVectors(centerForward, scaleMmoommVector(right, horizontalOffset)),
            scaleMmoommVector(up, verticalOffset)
          )
        : farDirection
    )
    return {
      point: {
        x: controlledPosition.x + direction.x * distance,
        y: controlledPosition.y + direction.y * distance,
        z: controlledPosition.z + direction.z * distance
      }
    }
  }

  return { pickAt }
}
