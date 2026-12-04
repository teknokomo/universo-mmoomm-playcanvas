import * as pc from 'playcanvas'
import type { MmoommSceneObjectConfig, MmoommVector3 } from './contract.js'

type MmoommSceneObjectKind = 'ship' | 'station' | 'generic'
type MmoommPrimitive = 'box' | 'cone' | 'sphere' | 'torus'

export interface MmoommSceneMaterials {
  ship: pc.Material
  shipAccent: pc.Material
  station: pc.Material
  neutral: pc.Material
}

const addPrimitive = (
  parent: pc.Entity,
  name: string,
  primitive: MmoommPrimitive,
  position: MmoommVector3,
  scale: MmoommVector3,
  material: pc.Material,
  eulerAngles: MmoommVector3 = { x: 0, y: 0, z: 0 }
): void => {
  const part = new pc.Entity(name)
  part.addComponent('render', { type: primitive, material })
  part.setLocalPosition(position.x, position.y, position.z)
  part.setLocalScale(scale.x, scale.y, scale.z)
  part.setLocalEulerAngles(eulerAngles.x, eulerAngles.y, eulerAngles.z)
  parent.addChild(part)
}

const createShipEntity = (object: MmoommSceneObjectConfig, materials: MmoommSceneMaterials): pc.Entity => {
  const ship = new pc.Entity(object.id)
  ship.setLocalPosition(object.position.x, object.position.y, object.position.z)
  ship.setLocalScale(object.scale.x, object.scale.y, object.scale.z)

  // The cone points along the flight axis. The wings and cockpit make the
  // controlled object read as a ship even when the scene has no imported art.
  addPrimitive(ship, `${object.id}-fuselage`, 'cone', { x: 0.08, y: 0, z: 0 }, { x: 0.7, y: 0.26, z: 0.2 }, materials.ship, {
    x: 0,
    y: 0,
    z: -90
  })
  addPrimitive(ship, `${object.id}-left-wing`, 'box', { x: -0.08, y: 0, z: 0.22 }, { x: 0.34, y: 0.05, z: 0.36 }, materials.shipAccent)
  addPrimitive(ship, `${object.id}-right-wing`, 'box', { x: -0.08, y: 0, z: -0.22 }, { x: 0.34, y: 0.05, z: 0.36 }, materials.shipAccent)
  addPrimitive(ship, `${object.id}-cockpit`, 'sphere', { x: 0.12, y: 0.1, z: 0 }, { x: 0.16, y: 0.12, z: 0.12 }, materials.shipAccent)
  return ship
}

const createStationEntity = (object: MmoommSceneObjectConfig, materials: MmoommSceneMaterials): pc.Entity => {
  const station = new pc.Entity(object.id)
  station.setLocalPosition(object.position.x, object.position.y, object.position.z)
  station.setLocalScale(object.scale.x, object.scale.y, object.scale.z)

  // The amber docking ring and hub are procedural primitives, so this remains
  // visible in a fresh snapshot without relying on imported PlayCanvas assets.
  addPrimitive(station, `${object.id}-docking-ring`, 'torus', { x: 0, y: 0, z: 0 }, { x: 0.72, y: 0.9, z: 0.9 }, materials.station)
  addPrimitive(station, `${object.id}-hub`, 'sphere', { x: 0, y: 0, z: 0 }, { x: 0.24, y: 0.24, z: 0.24 }, materials.shipAccent)
  addPrimitive(station, `${object.id}-dock-left`, 'box', { x: -0.42, y: 0, z: 0 }, { x: 0.18, y: 0.12, z: 0.12 }, materials.station)
  addPrimitive(station, `${object.id}-dock-right`, 'box', { x: 0.42, y: 0, z: 0 }, { x: 0.18, y: 0.12, z: 0.12 }, materials.station)
  return station
}

export const createMmoommSceneObjectEntity = (
  object: MmoommSceneObjectConfig,
  kind: MmoommSceneObjectKind,
  materials: MmoommSceneMaterials
): pc.Entity => {
  if (kind === 'ship') return createShipEntity(object, materials)
  if (kind === 'station') return createStationEntity(object, materials)

  const entity = new pc.Entity(object.id)
  entity.addComponent('render', { type: 'box', material: materials.neutral })
  entity.setLocalPosition(object.position.x, object.position.y, object.position.z)
  entity.setLocalScale(object.scale.x, object.scale.y, object.scale.z)
  return entity
}
