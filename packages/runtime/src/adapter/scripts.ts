import type { MmoommVector3 } from './contract.js'

export interface FlightControlRuntimeApi {
  setPredictionTarget(target: MmoommVector3 | null): void
  setPendingPredictionCount(count: number): void
  setAuthoritativeState(position: MmoommVector3 | null, velocity: MmoommVector3 | null): void
  applyPredictionAck(target: MmoommVector3 | null, speed?: number): void
  clearAuthoritativeState(): void
  updateDesiredOrientation(from: MmoommVector3, to: MmoommVector3): void
  syncPosition(position: MmoommVector3): void
  resolveTarget?(target: MmoommVector3): MmoommVector3 | null
  setAsteroidObstacles?(spheres: ReadonlyArray<{ code: string; position: MmoommVector3; radius: number }>): void
  getForward(): MmoommVector3
}

export interface FollowCameraRuntimeApi {
  zoomBy(delta: number): void
  rotateBy(deltaYaw: number): void
  setDragDelta(deltaX: number, deltaY: number): void
  resetView(): void
}

export interface RemoteShipRenderState {
  position: MmoommVector3
  heading: MmoommVector3 | null
}

export interface RemoteShipsRuntimeApi {
  applySnapshot(snapshot: ReadonlyMap<string, RemoteShipRenderState>): void
}

export const DEFAULT_INTENT_DISTANCE = 720
export const FLIGHT_CONTROL_SCRIPT_NAME = 'flightControl'
export const FOLLOW_CAMERA_SCRIPT_NAME = 'followCamera'
export const REMOTE_SHIPS_SCRIPT_NAME = 'remoteShips'

export const getMmoommEntityScriptInstance = <T>(entity: { script?: unknown } | undefined, scriptName: string): T | null => {
  const component = entity?.script
  if (!component || typeof component !== 'object') return null
  return ((component as Record<string, unknown>)[scriptName] as T | undefined) ?? null
}
