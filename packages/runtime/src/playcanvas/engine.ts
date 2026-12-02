import * as pc from 'playcanvas'

export type PlayCanvasVector3Like = { x: number; y: number; z: number }

export interface PrimitiveEntityOptions {
  name: string
  position: PlayCanvasVector3Like
  scale: PlayCanvasVector3Like
  material?: pc.Material
  primitive?: 'box' | 'sphere'
}

export interface TranslucentMaterialOptions {
  color: pc.Color
  opacity?: number
  emissive?: pc.Color
  emissiveIntensity?: number
  additive?: boolean
}

export const createMmoommStandardMaterial = (color: pc.Color): pc.StandardMaterial => {
  const material = new pc.StandardMaterial()
  material.diffuse = color
  material.update()
  return material
}

export const createMmoommTranslucentMaterial = (options: TranslucentMaterialOptions): pc.StandardMaterial => {
  const material = new pc.StandardMaterial()
  material.diffuse = options.color
  if (options.emissive) {
    material.emissive = options.emissive
    material.emissiveIntensity = Math.max(0, options.emissiveIntensity ?? 1)
  }
  const opacity = Math.min(1, Math.max(0, options.opacity ?? 1))
  material.opacity = opacity
  if (opacity < 1) {
    material.blendType = options.additive ? pc.BLEND_ADDITIVE : pc.BLEND_NORMAL
    material.depthWrite = false
  }
  material.update()
  return material
}

export const createMmoommPrimitiveEntity = (options: PrimitiveEntityOptions): pc.Entity => {
  const entity = new pc.Entity(options.name)
  entity.addComponent('render', {
    type: options.primitive ?? 'box',
    material: options.material
  })
  entity.setLocalPosition(options.position.x, options.position.y, options.position.z)
  entity.setLocalScale(options.scale.x, options.scale.y, options.scale.z)
  return entity
}

export const createMmoommBoxEntity = (options: PrimitiveEntityOptions): pc.Entity =>
  createMmoommPrimitiveEntity({ ...options, primitive: 'box' })

export const createMmoommLowPolySphereEntity = (
  app: pc.Application,
  options: PrimitiveEntityOptions & { latitudeBands?: number; longitudeBands?: number }
): pc.Entity => {
  const clampBands = (value: number | undefined): number => Math.min(16, Math.max(3, Math.floor(value ?? 8)))
  const geometry = new pc.SphereGeometry({
    radius: 0.5,
    latitudeBands: clampBands(options.latitudeBands),
    longitudeBands: clampBands(options.longitudeBands)
  })
  const material = options.material ?? createMmoommStandardMaterial(new pc.Color(1, 1, 1))
  const mesh = pc.Mesh.fromGeometry(app.graphicsDevice, geometry)
  const entity = new pc.Entity(options.name)
  entity.addComponent('render')
  if (entity.render) entity.render.meshInstances = [new pc.MeshInstance(mesh, material)]
  entity.setLocalPosition(options.position.x, options.position.y, options.position.z)
  entity.setLocalScale(options.scale.x, options.scale.y, options.scale.z)
  return entity
}

export const applyMmoommSceneFog = (
  scene: pc.Scene,
  options: { type?: 'none' | 'linear' | 'exp' | 'exp2'; color?: pc.Color; density?: number }
): void => {
  scene.fog.type = options.type ?? 'none'
  if (options.color) scene.fog.color = options.color
  if (Number.isFinite(options.density)) scene.fog.density = Math.max(0, Number(options.density))
}

export const resizeMmoommCanvas = (app: pc.Application, width: number, height: number): void => {
  app.resizeCanvas(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)))
}

export interface FollowCameraOptions {
  target: PlayCanvasVector3Like
  yaw: number
  pitch: number
  distance: number
  minDistance: number
  maxDistance: number
}

export const resolveMmoommFollowCameraPosition = (options: FollowCameraOptions): PlayCanvasVector3Like => {
  const distance = Math.min(options.maxDistance, Math.max(options.minDistance, options.distance))
  const pitch = Math.min(Math.PI / 2 - 0.01, Math.max(-Math.PI / 2 + 0.01, options.pitch))
  const horizontal = Math.cos(pitch) * distance
  return {
    x: options.target.x + Math.sin(options.yaw) * horizontal,
    y: options.target.y + Math.sin(pitch) * distance,
    z: options.target.z + Math.cos(options.yaw) * horizontal
  }
}

export const zoomMmoommFollowCamera = (distance: number, delta: number, minDistance: number, maxDistance: number): number =>
  Math.min(maxDistance, Math.max(minDistance, distance + delta))

export const rotateMmoommFollowCamera = (
  yaw: number,
  pitch: number,
  deltaYaw: number,
  deltaPitch: number,
  minPitch = -Math.PI / 3,
  maxPitch = Math.PI / 3
): { yaw: number; pitch: number } => ({
  yaw: yaw + deltaYaw,
  pitch: Math.min(maxPitch, Math.max(minPitch, pitch + deltaPitch))
})
