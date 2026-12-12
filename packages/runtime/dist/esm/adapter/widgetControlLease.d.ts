import type { PlayCanvasWidgetRealtimeStatus, PlayCanvasWidgetText } from '@teknokomo/platformo-react-contracts/playcanvas/host';
/** The movement credential exposed by an active server-issued lease. */
export type ControlCredential = Readonly<{
    controllerId: string;
    fencingToken: number;
}>;
type ControlLeaseCommand = 'mmoomm.control.acquire' | 'mmoomm.control.renew' | 'mmoomm.control.revoke';
interface ControlLeaseCommandRequest {
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
    commandName: ControlLeaseCommand;
    payload: Record<string, unknown>;
}
interface WidgetControlLeaseManagerOptions {
    widgetId?: string;
    canAcquireFromContext(): boolean;
    isControlSessionAvailable(): boolean;
    isDisposed(): boolean;
    createUuidV7(): string;
    requestCommand(request: ControlLeaseCommandRequest, widgetId: string): Promise<unknown>;
    publish(): void;
}
interface ControlLeaseMessageContext {
    realtimeStatus: PlayCanvasWidgetRealtimeStatus;
    localShipAssigned: boolean;
}
export interface WidgetControlLeaseManager {
    canAcquire(): boolean;
    getControlCredential(): ControlCredential | null;
    getStatusMessage(context: ControlLeaseMessageContext): PlayCanvasWidgetText;
    hasError(): boolean;
    hasUnexpiredLease(): boolean;
    isReleaseRequested(): boolean;
    acquire(): void;
    release(): void;
    clearAfterServerRevocation(): void;
    clearTimers(): void;
}
/** Build an English and Russian text value for a control-lease action. */
export declare const controlLeaseText: (key: string, en: string, ru: string) => PlayCanvasWidgetText;
/** Resolve a pending lease request only after its authoritative room event was applied. */
export declare const acknowledgeMmoommControlLeaseHostEvent: (value: unknown) => void;
/** Own the widget's server-issued control lease lifecycle and visible state. */
export declare const createWidgetControlLeaseManager: (options: WidgetControlLeaseManagerOptions) => WidgetControlLeaseManager;
export {};
//# sourceMappingURL=widgetControlLease.d.ts.map