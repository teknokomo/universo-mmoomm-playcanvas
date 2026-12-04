import type { PlayCanvasWidgetController, PlayCanvasWidgetHostCapabilities, PlayCanvasWidgetRealtimeStatus } from '@teknokomo/platformo-react-contracts/playcanvas/host';
import type { MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts';
import type { MmoommMiningLayer } from '../mining/layer.js';
import type { MmoommSceneObjectConfig, MmoommVector3 } from './contract.js';
interface MmoommWidgetControllerOptions {
    runtimeAccessMode: 'member' | 'public';
    applicationId?: string;
    currentWorkspaceId?: string | null;
    canControlScene: boolean;
    sceneObjects: readonly MmoommSceneObjectConfig[];
    targetObjectId?: string;
    hostCapabilities: PlayCanvasWidgetHostCapabilities;
    mining?: MmoommMiningLayer;
    visualLabScene?: MmoommVisualLabScene;
    moveToTarget(target: MmoommVector3 | null, objectId?: string): void;
    stop(): void;
    cameraControl(control: 'zoomIn' | 'zoomOut' | 'rotateLeft' | 'rotateRight' | 'reset'): void;
    cameraDrag(deltaX: number, deltaY: number): void;
    pickAt(clientX: number, clientY: number, includePlane: boolean): {
        point: MmoommVector3;
        objectId?: string;
    } | null;
    focusVariant?(slug: string): void;
}
export interface MmoommWidgetController extends PlayCanvasWidgetController {
    start(): void;
    dispose(): void;
    setRealtimeStatus(status: PlayCanvasWidgetRealtimeStatus): void;
    setParticipants(summary: {
        total: number;
        remote: number;
    }): void;
    setLocalShipAssigned(assigned: boolean): void;
}
export declare const createMmoommWidgetController: (options: MmoommWidgetControllerOptions) => MmoommWidgetController;
export {};
//# sourceMappingURL=widgetController.d.ts.map