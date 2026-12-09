import type { PlayCanvasWidgetChoicePanel, PlayCanvasWidgetDialogModel } from '@teknokomo/platformo-react-contracts/playcanvas/host';
type ProductionAction = 'initialize' | 'reserve' | 'start' | 'complete' | 'cancel' | 'recover';
type ProductionCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: `mmoomm.production.${ProductionAction}`;
    payload: Readonly<Record<string, unknown>>;
}>;
interface ProductionManagerOptions {
    canUseHost(): boolean;
    createUuidV7(): string;
    requestCatalog(collection: 'ProductionFacility' | 'ProductionState' | 'GameWorld', signal: AbortSignal): Promise<unknown>;
    requestCommand(command: ProductionCommand): Promise<unknown>;
    publish(): void;
}
export interface ProductionManager {
    activate(actionId: string): boolean;
    dispose(): void;
    getDialog(): PlayCanvasWidgetDialogModel;
    getPanels(): readonly PlayCanvasWidgetChoicePanel[];
    load(force?: boolean): Promise<void>;
    select(panelId: string, value: string): void;
    setBatchCount(stepId: string, value: string): void;
}
export declare const createMmoommProductionManager: (options: ProductionManagerOptions) => ProductionManager;
export {};
//# sourceMappingURL=productionWidgetController.d.ts.map