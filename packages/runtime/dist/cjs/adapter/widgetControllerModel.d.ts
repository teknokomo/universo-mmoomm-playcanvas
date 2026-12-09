import type { MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts';
import type { PlayCanvasWidgetChoicePanel, PlayCanvasWidgetRealtimeStatus, PlayCanvasWidgetText, PlayCanvasWidgetViewModel } from '@teknokomo/platformo-react-contracts/playcanvas/host';
import { type MmoommWidgetDialogContext } from './widgetControllerDialogs.js';
import { type MmoommWidgetHudPresentationInput } from './widgetControllerPresentation.js';
export interface MmoommWidgetModelContext extends MmoommWidgetDialogContext {
    canControlScene: boolean;
    realtimeStatus: PlayCanvasWidgetRealtimeStatus;
    participantSummary: Readonly<{
        total: number;
        remote: number;
    }>;
    localShipAssigned: boolean;
    movementEnabled: boolean;
    miningAction: Readonly<{
        label: PlayCanvasWidgetText;
        disabled: boolean;
    }> | null;
    controlActions: Readonly<{
        canAcquire: boolean;
        acquireLabel: PlayCanvasWidgetText;
        release: Readonly<{
            disabled: boolean;
            label: PlayCanvasWidgetText;
        }> | null;
    }> | null;
    hud: MmoommWidgetHudPresentationInput | null;
    visualLabScene: MmoommVisualLabScene | null;
    selectedVariant: string | null;
    gateTravelPanel: PlayCanvasWidgetChoicePanel | null;
    productionPanels: readonly PlayCanvasWidgetChoicePanel[];
    miningAlert: Readonly<{
        code: string | null;
        fallback: string;
    }> | null;
}
export declare const buildMmoommWidgetViewModel: (context: MmoommWidgetModelContext) => PlayCanvasWidgetViewModel;
//# sourceMappingURL=widgetControllerModel.d.ts.map