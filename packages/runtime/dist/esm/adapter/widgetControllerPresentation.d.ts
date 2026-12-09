import type { PlayCanvasWidgetHudItem, PlayCanvasWidgetText } from '@teknokomo/platformo-react-contracts/playcanvas/host';
export interface MmoommWidgetHudPresentationInput {
    capacityKg: number | null;
    cargoUsedKg: number | null;
    controlLease: Readonly<{
        message: PlayCanvasWidgetText;
        hasError: boolean;
    }> | null;
    targetName: string | null;
    targetState: Readonly<{
        distanceMeters: number | null;
        inRange: boolean;
    }> | null;
}
/** Build HUD view models from an explicit snapshot without reading runtime state. */
export declare const buildMmoommWidgetHudPresentation: (input: MmoommWidgetHudPresentationInput) => readonly PlayCanvasWidgetHudItem[];
//# sourceMappingURL=widgetControllerPresentation.d.ts.map