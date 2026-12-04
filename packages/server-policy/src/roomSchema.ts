import type { MmoommVector3 } from './roomSimulation'

export interface MmoommRoomShipState {
  shipId: string
  displayName: string
  connected: boolean
  currentCommand: string
  currentCommandObjectId: string
  lastProcessedInputSeq: number
  lastServerTick: number
  position: MmoommVector3
  velocity: MmoommVector3
  heading: MmoommVector3
  target: MmoommVector3
  hasTarget: boolean
  speed: number
}

export interface MmoommRoomState {
  ships: Map<string, MmoommRoomShipState>
  serverTick: number
}

/** MMOOMM-owned Schema factory; field names, order, and wire types are stable. */
export const createMmoommSchemaClasses = (
  SchemaBase: new () => object,
  MapSchemaBase: new () => unknown,
  defineTypes: (type: unknown, fields: Record<string, unknown>) => void
) => {
  class Vector3State extends SchemaBase implements MmoommVector3 {
    declare x: number
    declare y: number
    declare z: number
    constructor() {
      super()
      this.x = 0
      this.y = 0
      this.z = 0
    }
  }
  defineTypes(Vector3State, { x: 'number', y: 'number', z: 'number' })

  class ShipState extends SchemaBase implements MmoommRoomShipState {
    declare shipId: string
    declare displayName: string
    declare connected: boolean
    declare currentCommand: string
    declare currentCommandObjectId: string
    declare lastProcessedInputSeq: number
    declare lastServerTick: number
    declare position: MmoommVector3
    declare velocity: MmoommVector3
    declare heading: MmoommVector3
    declare target: MmoommVector3
    declare hasTarget: boolean
    declare speed: number
    constructor() {
      super()
      this.shipId = ''
      this.displayName = ''
      this.connected = true
      this.currentCommand = 'stop'
      this.currentCommandObjectId = ''
      this.lastProcessedInputSeq = 0
      this.lastServerTick = 0
      this.position = new Vector3State()
      this.velocity = new Vector3State()
      this.heading = new Vector3State()
      this.target = new Vector3State()
      this.hasTarget = false
      this.speed = 0
    }
  }
  defineTypes(ShipState, {
    shipId: 'string',
    displayName: 'string',
    connected: 'boolean',
    currentCommand: 'string',
    currentCommandObjectId: 'string',
    lastProcessedInputSeq: 'number',
    lastServerTick: 'number',
    position: Vector3State,
    velocity: Vector3State,
    heading: Vector3State,
    target: Vector3State,
    hasTarget: 'boolean',
    speed: 'number'
  })

  class FixedTickSceneState extends SchemaBase implements MmoommRoomState {
    declare ships: Map<string, MmoommRoomShipState>
    declare serverTick: number
    constructor() {
      super()
      this.ships = new MapSchemaBase() as Map<string, MmoommRoomShipState>
      this.serverTick = 0
    }
  }
  defineTypes(FixedTickSceneState, { ships: { map: ShipState }, serverTick: 'number' })
  return { Vector3State, ShipState, FixedTickSceneState }
}
