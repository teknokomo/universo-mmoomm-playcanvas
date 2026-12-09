import type { MmoommGateTravelCommandResult, MmoommNavigationActiveTransfer as NavigationActiveTransferContract, MmoommNavigationGate as NavigationGateContract, MmoommNavigationSnapshot as NavigationSnapshotContract, MmoommNavigationWorld as NavigationWorldContract } from '@teknokomo/mmoomm-contracts';
import type { MmoommBrowserUiLocale } from './localization.js';
export type MmoommNavigationWorld = NavigationWorldContract;
export type MmoommNavigationGate = NavigationGateContract;
export type MmoommNavigationActiveTransfer = NavigationActiveTransferContract;
export type MmoommNavigationSnapshot = NavigationSnapshotContract;
export type MmoommNavigationTransferResult = MmoommGateTravelCommandResult;
export interface MmoommNavigationClient {
    snapshot(operationId: string): Promise<MmoommNavigationSnapshot>;
    reserve(input: {
        operationId: string;
        sourceGateId: string;
        destinationGateId: string;
    }): Promise<MmoommNavigationTransferResult>;
    commit(input: {
        operationId: string;
        transferId: string;
    }): Promise<MmoommNavigationTransferResult>;
    recover(input: {
        operationId: string;
        transferId: string;
    }): Promise<MmoommNavigationTransferResult>;
    arrive(input: {
        operationId: string;
        transferId: string;
    }): Promise<MmoommNavigationTransferResult>;
    cancel(input: {
        operationId: string;
        transferId: string;
    }): Promise<MmoommNavigationTransferResult>;
    createOperationId(): string;
}
export interface MmoommNavigationPanelHandle {
    dispose(): void;
}
export declare const createMmoommNavigationPanel: (options: {
    container: HTMLElement;
    client: MmoommNavigationClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommNavigationPanelHandle;
