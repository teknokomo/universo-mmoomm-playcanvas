import type { MmoommRuntimeScene, MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts';
import type { CanvasPickResult, PlayCanvasHostAdapter, PlayCanvasHostAdapterContext, PlayCanvasHostAdapterMount, PlayCanvasWidgetHostCapabilities, PlayCanvasVector3Like } from '@teknokomo/platformo-react-contracts/playcanvas/host';
import type { MmoommParticipantSummary, MmoommRealtimeStatus } from '../realtime/contract.js';
export type MmoommSceneObjectConfig = NonNullable<MmoommRuntimeScene['objects']>[number];
export interface MmoommRuntimeSceneConfig {
    intentDistance?: number;
    cruiseSpeed?: number;
}
/** Shared host lifecycle; the host retains ownership of the PlayCanvas app. */
export type MmoommPlayCanvasAdapter = PlayCanvasHostAdapter<HTMLCanvasElement, HTMLDivElement>;
export type MmoommPlayCanvasAdapterContext = PlayCanvasHostAdapterContext<HTMLCanvasElement, HTMLDivElement>;
export type MmoommPlayCanvasAdapterMount = PlayCanvasHostAdapterMount;
export type MmoommVector3 = PlayCanvasVector3Like;
export type MmoommCanvasPickResult = CanvasPickResult;
export interface MmoommPlayCanvasRuntimeOptions {
    applicationId?: string;
    apiBaseUrl: string;
    canControlScene: boolean;
    currentWorkspaceId?: string | null;
    objectCollectionId?: string | null;
    moduleCodename: string | null;
    runtimeAccessMode: 'member' | 'public';
    widgetId?: string;
    sceneObjects: MmoommSceneObjectConfig[];
    controlledObjectId: string;
    targetObjectId?: string;
    sceneConfig?: MmoommRuntimeSceneConfig;
    visualLabScene?: MmoommVisualLabScene;
    requiresRuntimeModule?: boolean;
    widgetCapabilities: PlayCanvasWidgetHostCapabilities;
    onRealtimeStatus?(status: MmoommRealtimeStatus): void;
    onParticipantSummary?(summary: MmoommParticipantSummary): void;
    onLocalShipAssigned?(assigned: boolean): void;
}
export interface MmoommVisualLabAdapterOptions {
    visualLabScene: MmoommVisualLabScene;
    requiresRuntimeModule: boolean;
    runtimeAccessMode: 'member' | 'public';
    widgetCapabilities: PlayCanvasWidgetHostCapabilities;
}
//# sourceMappingURL=contract.d.ts.map