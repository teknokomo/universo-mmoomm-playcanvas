import { type MmoommBrowserUiLocale } from './localization.js';
declare const WINDOW_DEFINITIONS: readonly [{
    readonly key: "overview";
    readonly title: "windowOverview";
    readonly icon: "overview";
}, {
    readonly key: "controls";
    readonly title: "controlsLabel";
    readonly icon: "controls";
}, {
    readonly key: "systems";
    readonly title: "windowSystems";
    readonly icon: "systems";
}, {
    readonly key: "integrity";
    readonly title: "windowSystems";
    readonly icon: "integrity";
}, {
    readonly key: "production";
    readonly title: "windowProduction";
    readonly icon: "production";
}, {
    readonly key: "missions";
    readonly title: "windowMissions";
    readonly icon: "missions";
}, {
    readonly key: "navigation";
    readonly title: "windowNavigation";
    readonly icon: "navigation";
}, {
    readonly key: "exploration";
    readonly title: "windowExploration";
    readonly icon: "exploration";
}, {
    readonly key: "telemetry";
    readonly title: "windowTelemetry";
    readonly icon: "telemetry";
}, {
    readonly key: "communications";
    readonly title: "windowCommunications";
    readonly icon: "communications";
}, {
    readonly key: "logistics";
    readonly title: "windowLogistics";
    readonly icon: "logistics";
}, {
    readonly key: "market";
    readonly title: "windowMarket";
    readonly icon: "market";
}, {
    readonly key: "organization";
    readonly title: "windowOrganization";
    readonly icon: "organization";
}, {
    readonly key: "activity";
    readonly title: "windowActivity";
    readonly icon: "activity";
}];
export type WorkspaceWindowKey = (typeof WINDOW_DEFINITIONS)[number]['key'];
export interface WorkspaceWindowManagerOptions {
    document: Document;
    locale: MmoommBrowserUiLocale;
    root: HTMLElement;
    railItems: HTMLElement;
    stage: HTMLElement;
    contentElements: Record<WorkspaceWindowKey, HTMLElement>;
    availableWindows: Record<WorkspaceWindowKey, boolean>;
    onWindowActivated?: (key: WorkspaceWindowKey) => void;
}
export interface WorkspaceWindowManager {
    setWindowAvailable(key: WorkspaceWindowKey, available: boolean): void;
    focusWindow(key: WorkspaceWindowKey): boolean;
    dispose(): void;
}
export declare const createWorkspaceWindowManager: (options: WorkspaceWindowManagerOptions) => WorkspaceWindowManager;
export {};
