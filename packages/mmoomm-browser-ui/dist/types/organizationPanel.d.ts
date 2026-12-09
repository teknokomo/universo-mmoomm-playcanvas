import type { MmoommBrowserUiLocale } from './localization.js';
import { type MmoommBrowserOrganizationClient, type MmoommOrganizationAssignableRole, type MmoommOrganizationCommand, type MmoommOrganizationCommandName, type MmoommOrganizationPanelHandle, type MmoommOrganizationRole } from './organizationPanelContracts.js';
export type { MmoommBrowserOrganizationClient, MmoommOrganizationAssignableRole, MmoommOrganizationCommand, MmoommOrganizationCommandName, MmoommOrganizationPanelHandle, MmoommOrganizationRole };
export declare const createMmoommOrganizationPanel: (options: {
    container: HTMLElement;
    client: MmoommBrowserOrganizationClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommOrganizationPanelHandle;
