import type { MmoommFixedTickSceneState, MmoommShipState, MmoommVector3 } from '@teknokomo/mmoomm-playcanvas/contracts'

export type MmoommRealtimeStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'restored'
  | 'failed_reconnect'
  | 'disconnected'
  | 'unauthorized'
  | 'unavailable'
  | 'room_full'
  | 'version_mismatch'

export interface MmoommParticipantSummary {
  total: number
  remote: number
}

export interface MmoommRealtimeSceneState {
  ships?:
    | Map<string, MmoommShipState>
    | Record<string, MmoommShipState>
    | {
        forEach?: (callback: (value: MmoommShipState, key: string) => void) => void
      }
  ship?: { position?: MmoommVector3 }
}

export type MmoommRealtimeRoomState = MmoommFixedTickSceneState | MmoommRealtimeSceneState

export const isMmoommRealtimeMovementEnabled = (status: MmoommRealtimeStatus, canControlScene: boolean): boolean =>
  (status === 'connected' || status === 'restored') && canControlScene

export const isFiniteMmoommVector3 = (value: unknown): value is MmoommVector3 => {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<MmoommVector3>
  return Number.isFinite(candidate.x) && Number.isFinite(candidate.y) && Number.isFinite(candidate.z)
}
