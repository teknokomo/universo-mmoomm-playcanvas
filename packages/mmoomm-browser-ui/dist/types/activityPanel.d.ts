import type { MmoommBrowserUiLocale } from './localization.js';
import { type MmoommActivityNavigationHint, type MmoommBrowserActivityClient } from './activityContract.js';
export interface MmoommActivityPanelHandle {
    refresh(): Promise<void>;
    dispose(): void;
}
export declare const createMmoommActivityPanel: (options: {
    container: HTMLElement;
    client: MmoommBrowserActivityClient;
    locale: MmoommBrowserUiLocale;
    onNavigate?: (hint: MmoommActivityNavigationHint) => void;
}) => MmoommActivityPanelHandle;
