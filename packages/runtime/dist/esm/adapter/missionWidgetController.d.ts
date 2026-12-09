import type { PlayCanvasWidgetDialogModel } from '@teknokomo/platformo-react-contracts/playcanvas/host';
type MissionAction = 'list' | 'accept' | 'decline' | 'refresh' | 'claim' | 'abandon';
type MissionCommand = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: `mmoomm.mission.${MissionAction}`;
    payload: Readonly<Record<string, unknown>>;
}>;
interface MissionManagerOptions {
    canUseHost(): boolean;
    createUuidV7(): string;
    requestCommand(command: MissionCommand): Promise<unknown>;
    publish(): void;
}
export interface MissionManager {
    activate(actionId: string): boolean;
    dispose(): void;
    getDialog(): PlayCanvasWidgetDialogModel;
    load(force?: boolean): Promise<void>;
}
export declare const createMmoommMissionManager: (options: MissionManagerOptions) => MissionManager;
export {};
//# sourceMappingURL=missionWidgetController.d.ts.map