import type { MmoommBrowserUiLocale } from './localization.js';
export type OnboardingCommandName = 'mmoomm.onboarding.snapshot' | 'mmoomm.onboarding.update';
export type OnboardingCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: OnboardingCommandName;
    payload: Record<string, unknown>;
}>;
export interface MmoommOnboardingPanelClient {
    execute(command: OnboardingCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommOnboardingPanelHandle {
    dispose(): void;
}
type LocalizedText = Readonly<{
    en: string;
    ru: string;
}>;
type CatalogOption = Readonly<{
    code: string;
    name: LocalizedText;
}>;
type TrainingStatus = 'not_started' | 'in_progress' | 'skipped' | 'completed';
type OnboardingSnapshot = Readonly<{
    kind: 'snapshot';
    revision: number;
    reconnectRequired: boolean;
    selection: Readonly<{
        avatarCode: string | null;
        shipModelCode: string | null;
        worldCode: string | null;
    }>;
    choices: Readonly<{
        avatars: readonly CatalogOption[];
        shipModels: readonly CatalogOption[];
        worlds: readonly CatalogOption[];
    }>;
    training: Readonly<{
        status: TrainingStatus;
        currentStepId: string | null;
        completedStepIds: readonly string[];
        steps: readonly Readonly<{
            id: string;
            title: LocalizedText;
            description: LocalizedText;
        }>[];
    }>;
    settingsConfigured: boolean;
    settings: Readonly<{
        locale: 'en' | 'ru';
        theme: 'system' | 'light' | 'dark';
        cameraSensitivity: number;
    }>;
}>;
export declare const createMmoommOnboardingPanel: (options: {
    container: HTMLElement;
    client: MmoommOnboardingPanelClient;
    locale: MmoommBrowserUiLocale;
    onSettingsApplied?: (settings: OnboardingSnapshot["settings"]) => void;
}) => MmoommOnboardingPanelHandle;
export {};
