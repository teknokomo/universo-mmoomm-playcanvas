import type { MmoommVector3 } from './protocol'

export type MmoommVector3State = MmoommVector3

export interface MmoommShipState {
  shipId: string
  displayName: string
  connected: boolean
  currentCommand: string
  currentCommandObjectId: string
  lastProcessedInputSeq: number
  lastServerTick: number
  position: MmoommVector3State
  velocity: MmoommVector3State
  heading: MmoommVector3State
  target: MmoommVector3State
  hasTarget: boolean
  speed: number
}

export interface MmoommFixedTickSceneState {
  ships: Map<string, MmoommShipState>
  serverTick: number
}

export interface MmoommSchemaFactoryResult {
  Vector3State: new () => MmoommVector3State
  ShipState: new () => MmoommShipState
  FixedTickSceneState: new () => MmoommFixedTickSceneState
}

export const createMmoommSchemaClasses = (
  SchemaBase: new () => object,
  MapSchemaBase: new () => MmoommFixedTickSceneState['ships'],
  defineTypes: (type: unknown, fields: Record<string, unknown>) => void
): MmoommSchemaFactoryResult => {
  class Vector3State extends SchemaBase implements MmoommVector3State {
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

  defineTypes(Vector3State, {
    x: 'number',
    y: 'number',
    z: 'number'
  })

  class ShipState extends SchemaBase implements MmoommShipState {
    declare shipId: string
    declare displayName: string
    declare connected: boolean
    declare currentCommand: string
    declare currentCommandObjectId: string
    declare lastProcessedInputSeq: number
    declare lastServerTick: number
    declare position: MmoommVector3State
    declare velocity: MmoommVector3State
    declare heading: MmoommVector3State
    declare target: MmoommVector3State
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

  class FixedTickSceneState extends SchemaBase implements MmoommFixedTickSceneState {
    declare ships: MmoommFixedTickSceneState['ships']
    declare serverTick: number

    constructor() {
      super()
      this.ships = new MapSchemaBase()
      this.serverTick = 0
    }
  }

  defineTypes(FixedTickSceneState, {
    ships: { map: ShipState },
    serverTick: 'number'
  })

  return { Vector3State, ShipState, FixedTickSceneState }
}
