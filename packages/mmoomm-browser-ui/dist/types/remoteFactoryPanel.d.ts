import type { MmoommBrowserUiLocale } from './localization.js';
export type RemoteFactoryCommandName = 'mmoomm.remote-factory.snapshot' | 'mmoomm.remote-factory.initialize' | 'mmoomm.remote-factory.operate';
export type RemoteFactoryCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: RemoteFactoryCommandName;
    payload: Record<string, unknown>;
}>;
/** Generic authenticated host command capability. It carries no product route or credentials. */
export interface MmoommRuntimeCommandClient {
    execute(command: RemoteFactoryCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommRemoteFactoryPanelHandle {
    dispose(): void;
}
export declare const createMmoommRemoteFactoryPanel: (options: {
    container: HTMLElement;
    client: MmoommRuntimeCommandClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommRemoteFactoryPanelHandle;
