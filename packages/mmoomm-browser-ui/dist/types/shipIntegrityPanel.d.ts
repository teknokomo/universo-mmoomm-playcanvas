import type { MmoommBrowserUiLocale } from './localization.js';
type LocalizedText = Readonly<{
    en: string;
    ru: string;
}>;
export type MmoommShipIntegritySnapshot = Readonly<{
    shipName: string;
    systemName: LocalizedText;
    revision: number;
    serverNowMs: number;
    integrity: number;
    maxIntegrity: number;
    defenseRating: number;
    disabled: boolean;
    assetRetained: true;
    hazard: Readonly<{
        name: LocalizedText;
        description: LocalizedText;
        damagePerActivation: number;
        cooldownMs: number;
        lastActivatedAtMs: number | null;
    }>;
    repair: Readonly<{
        available: boolean;
        name: LocalizedText;
        description: LocalizedText;
        stationName: LocalizedText | null;
        maximumRestorableIntegrity: number;
        materials: readonly Readonly<{
            name: LocalizedText;
            costPerIntegrity: number;
            availableQuantity: number;
        }>[];
    }>;
    history: readonly (Readonly<{
        kind: 'damage';
        occurredAtMs: number;
        integrityBefore: number;
        integrityAfter: number;
        damageApplied: number;
    }> | Readonly<{
        kind: 'repair';
        occurredAtMs: number;
        integrityBefore: number;
        integrityAfter: number;
        materials: readonly Readonly<{
            name: LocalizedText;
            quantity: number;
        }>[];
    }>)[];
}>;
export type MmoommShipIntegrityRuntimeCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: 'mmoomm.ship-integrity.snapshot' | 'mmoomm.ship-integrity.trigger-hazard' | 'mmoomm.ship-integrity.repair';
    payload: Readonly<Record<string, unknown>>;
}>;
export interface MmoommShipIntegrityPanelClient {
    execute(command: MmoommShipIntegrityRuntimeCommand): Promise<unknown>;
    createOperationId(): string;
    dispose?(): void;
}
export interface MmoommShipIntegrityPanelHandle {
    refresh(): Promise<void>;
    dispose(): void;
}
export declare const createMmoommShipIntegrityPanel: (options: {
    container: HTMLElement;
    client: MmoommShipIntegrityPanelClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommShipIntegrityPanelHandle;
export {};
