import type { PlayCanvasWidgetChoice, PlayCanvasWidgetText } from '@teknokomo/platformo-react-contracts/playcanvas/host';
import { type MmoommBrowserUiLocale } from './localization.js';
export interface ProductionGraphButtonHandle {
    element: HTMLButtonElement;
    listen(listener: () => void): void;
}
export interface ProductionGraphPanelOptions {
    document: Document;
    locale: MmoommBrowserUiLocale;
    label: PlayCanvasWidgetText;
    edgeLabel?: PlayCanvasWidgetText;
    description: PlayCanvasWidgetText;
    nodes: readonly PlayCanvasWidgetChoice[];
    edges: readonly PlayCanvasWidgetChoice[];
    createButton(parent: HTMLElement, label: string, pressed: boolean): ProductionGraphButtonHandle;
    onSelectNode(stepId: string): void;
}
/** Renders the product-owned production DAG using the existing PCUI button lifecycle. */
export declare const renderProductionGraphPanel: (options: ProductionGraphPanelOptions) => HTMLElement;
