import { type MmoommBrowserUiLocale } from './localization.js';
import { type MmoommBrowserOrganizationClient } from './organizationPanelContracts.js';
import { type MmoommBrowserMarketClient } from './marketPanelContracts.js';
export interface MmoommMarketPanelOptions {
    container: HTMLElement;
    client: MmoommBrowserMarketClient;
    organizationClient?: MmoommBrowserOrganizationClient | null;
    locale: MmoommBrowserUiLocale;
}
export declare const createMmoommMarketPanel: (options: MmoommMarketPanelOptions) => {
    refresh: () => void;
    dispose: () => void;
};
