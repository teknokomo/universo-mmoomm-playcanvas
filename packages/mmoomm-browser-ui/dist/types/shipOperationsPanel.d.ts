import type { MmoommBrowserUiLocale } from './localization.js';
type ShipOperationsCommandName = 'mmoomm.ship.operations.snapshot' | 'mmoomm.ship.inventory.transfer' | 'mmoomm.ship.fitting.preview' | 'mmoomm.ship.fitting.apply' | 'mmoomm.ship.fitting.preset.save' | 'mmoomm.ship.fitting.preset.apply';
type ShipOperationsCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: ShipOperationsCommandName;
    payload: Record<string, unknown>;
}>;
export interface MmoommShipOperationsPanelClient {
    execute(command: ShipOperationsCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommShipOperationsPanelHandle {
    dispose(): void;
}
export declare const createMmoommShipOperationsPanel: (options: {
    container: HTMLElement;
    client: MmoommShipOperationsPanelClient;
    shipId?: string;
    locale: MmoommBrowserUiLocale;
}) => MmoommShipOperationsPanelHandle;
export {};
