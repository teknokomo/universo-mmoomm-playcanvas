import type { EconomySummary } from '@teknokomo/mmoomm-contracts';
import type { PlayCanvasWidgetDialogModel, PlayCanvasWidgetText, PlayCanvasWidgetViewModel } from '@teknokomo/platformo-react-contracts/playcanvas/host';
export interface MmoommWidgetDialogContext {
    runtimeAccessMode: 'member' | 'public';
    isVisualShowcase: boolean;
    canRequestEconomy: boolean;
    canOpenGateTravel: boolean;
    gateTravelDialog: PlayCanvasWidgetDialogModel | null;
    productionDialog: PlayCanvasWidgetDialogModel | null;
    economySummary: EconomySummary | null;
    economySummaryError: PlayCanvasWidgetText | null;
    buyQuantity: string;
    sellQuantity: string;
    tradePending: boolean;
    tradeFeedback: Readonly<{
        tone: 'error' | 'success';
        message: PlayCanvasWidgetText;
    }> | null;
}
export declare const buildMmoommWidgetDialogs: (context: MmoommWidgetDialogContext) => PlayCanvasWidgetViewModel["dialogs"];
//# sourceMappingURL=widgetControllerDialogs.d.ts.map