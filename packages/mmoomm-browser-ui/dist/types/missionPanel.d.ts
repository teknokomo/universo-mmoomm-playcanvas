import type { MmoommBrowserUiLocale } from './localization.js';
import type { RemoteFactoryCommand } from './remoteFactoryPanel.js';
export type MissionCommandName = 'mmoomm.mission.list' | 'mmoomm.mission.accept' | 'mmoomm.mission.decline' | 'mmoomm.mission.refresh' | 'mmoomm.mission.claim' | 'mmoomm.mission.abandon';
export type MissionCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: MissionCommandName;
    payload: Record<string, unknown>;
}>;
export interface MmoommMissionPanelClient {
    execute(command: MissionCommand | RemoteFactoryCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommMissionPanelHandle {
    dispose(): void;
}
export declare const createMmoommMissionPanel: (options: {
    container: HTMLElement;
    client: MmoommMissionPanelClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommMissionPanelHandle;
