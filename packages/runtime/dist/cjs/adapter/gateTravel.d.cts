import { type MmoommGateTravelCommand } from '@teknokomo/mmoomm-contracts';
import type { PlayCanvasWidgetChoicePanel, PlayCanvasWidgetDialogModel } from '@teknokomo/platformo-react-contracts/playcanvas/host';
type GateCollectionCodename = 'FlightGate' | 'FlightWorld';
interface MmoommGateTravelManagerOptions {
    canTravel(): boolean;
    createUuidV7(): string;
    waitBeforeRetry?(delayMs: number): Promise<void>;
    requestCatalog(collectionCodename: GateCollectionCodename, signal: AbortSignal): Promise<unknown>;
    requestCommand(command: MmoommGateTravelCommand): Promise<unknown>;
    publish(): void;
}
export interface MmoommGateTravelManager {
    activate(actionId: string): boolean;
    dispose(): void;
    getDialog(): PlayCanvasWidgetDialogModel;
    getPanel(): PlayCanvasWidgetChoicePanel;
    isMovementBlocked(): boolean;
    load(): Promise<void>;
    open(): void;
    select(destinationGateId: string): void;
}
export declare const createMmoommGateTravelManager: (options: MmoommGateTravelManagerOptions) => MmoommGateTravelManager;
export {};
//# sourceMappingURL=gateTravel.d.ts.map