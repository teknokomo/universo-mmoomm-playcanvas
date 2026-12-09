import type { MmoommBrowserUiLocale } from './localization.js';
export interface MmoommExplorationDiscovery {
    name: {
        en: string;
        ru: string;
    };
    rewardExperience: number;
    occurredAtMs: number;
}
export type MmoommExplorationScanResult = {
    status: 'discovered';
    name: {
        en: string;
        ru: string;
    };
    rewardExperience: number;
} | {
    status: 'already_discovered';
} | {
    status: 'no_signal';
} | {
    status: 'control_required';
} | {
    status: 'cooldown';
    retryAfterMs: number;
};
export interface MmoommExplorationClient {
    scan(operationId: string): Promise<MmoommExplorationScanResult>;
    loadJournal(operationId: string, limit: number): Promise<readonly MmoommExplorationDiscovery[]>;
    createOperationId(): string;
}
export interface MmoommExplorationPanelHandle {
    dispose(): void;
}
export declare const createMmoommExplorationPanel: (options: {
    container: HTMLElement;
    client: MmoommExplorationClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommExplorationPanelHandle;
