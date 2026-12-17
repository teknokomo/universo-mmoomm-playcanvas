import type * as pc from 'playcanvas';
import type { Room } from '@colyseus/sdk';
import { type MmoommShipIntegrityUpdatedMessage, type MmoommStructurePlacementUpdatedMessage } from '@teknokomo/mmoomm-contracts';
import type { MmoommVector3 } from '../adapter/contract.js';
import type { FlightControlRuntimeApi, RemoteShipsRuntimeApi } from '../adapter/scripts.js';
import type { MmoommParticipantSummary, MmoommRealtimeRoomState, MmoommRealtimeStatus } from './contract.js';
type FixedTickSceneState = MmoommRealtimeRoomState;
type Vector3Like = MmoommVector3;
export interface MmoommRealtimeConnectionOptions {
    applicationId?: string;
    apiBaseUrl: string;
    runtimeAccessMode: 'member' | 'public';
    widgetId?: string;
    currentWorkspaceId?: string | null;
    objectCollectionId?: string | null;
    moduleCodename: string | null;
    canvas: HTMLCanvasElement;
    canControlScene: boolean;
    controlledObjectId: string;
    entities: Map<string, pc.Entity>;
    isDisposed(): boolean;
    resolveFlightControl(): FlightControlRuntimeApi | null;
    resolveRemoteShips(): RemoteShipsRuntimeApi | null;
    localShipIdRef: {
        current: string | null;
    };
    intentSeqRef: {
        current: number;
    };
    predictionQueueRef: {
        current: Array<{
            seq: number;
            target: Vector3Like | null;
        }>;
    };
    authoritativeUpdateCountRef: {
        current: number;
    };
    onRealtimeStatus?(status: MmoommRealtimeStatus): void;
    onParticipantSummary?(summary: MmoommParticipantSummary): void;
    onLocalShipAssigned?(assigned: boolean): void;
    onGateTransferHandoff?(): void;
    onStructurePlacementUpdated?(event: MmoommStructurePlacementUpdatedMessage): void;
    onShipIntegrityUpdated?(event: MmoommShipIntegrityUpdatedMessage): void;
    onLogisticsShipmentUpdated?(): void;
}
export interface MmoommRealtimeConnection {
    ready: Promise<void>;
    getRoom(): Room<unknown, FixedTickSceneState> | null;
    dispose(): void;
}
export declare const connectMmoommRealtime: (options: MmoommRealtimeConnectionOptions) => MmoommRealtimeConnection;
export {};
//# sourceMappingURL=connect.d.ts.map