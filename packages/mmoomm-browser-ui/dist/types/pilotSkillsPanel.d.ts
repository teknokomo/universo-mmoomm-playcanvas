import type { MmoommPilotSkillRuntimeCommand } from '@teknokomo/mmoomm-contracts';
import type { MmoommBrowserUiLocale } from './localization.js';
export interface MmoommPilotSkillsPanelClient {
    execute(command: MmoommPilotSkillRuntimeCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommPilotSkillsPanelHandle {
    dispose(): void;
}
export declare const createMmoommPilotSkillsPanel: (options: {
    container: HTMLElement;
    client: MmoommPilotSkillsPanelClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommPilotSkillsPanelHandle;
