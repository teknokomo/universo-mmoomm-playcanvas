import type { MmoommStructurePlacementRuntimeCommand, MmoommStructurePlacementSnapshot } from '@teknokomo/mmoomm-contracts';
import type { MmoommBrowserUiLocale } from './localization.js';
export interface MmoommStructurePlacementPanelClient {
    execute(command: MmoommStructurePlacementRuntimeCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommStructurePlacementPanelHandle {
    refresh(): void;
    dispose(): void;
}
export interface MmoommStructurePlacementPanelOptions {
    container: HTMLElement;
    client: MmoommStructurePlacementPanelClient;
    locale: MmoommBrowserUiLocale;
    onSnapshot?(snapshot: MmoommStructurePlacementSnapshot): void;
}
export declare const createMmoommStructurePlacementPanel: (options: MmoommStructurePlacementPanelOptions) => MmoommStructurePlacementPanelHandle;
