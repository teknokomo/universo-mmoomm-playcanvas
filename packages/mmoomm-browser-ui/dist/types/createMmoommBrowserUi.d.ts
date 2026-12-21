import type { PlayCanvasWidgetController } from '@teknokomo/platformo-react-contracts/playcanvas/host';
import { type MmoommBrowserUiLocale } from './localization.js';
import { type MmoommRingoClient } from './ringoPanel.js';
import { type MmoommExplorationClient } from './explorationPanel.js';
import { type MmoommNavigationClient } from './navigationPanel.js';
import { type MmoommShipOperationsPanelClient } from './shipOperationsPanel.js';
import { type MmoommPilotSkillsPanelClient } from './pilotSkillsPanel.js';
import { type MmoommStructurePlacementPanelClient } from './structurePlacementPanel.js';
import { type MmoommShipIntegrityPanelClient } from './shipIntegrityPanel.js';
import { type MmoommRuntimeCommandClient } from './remoteFactoryPanel.js';
import { type MmoommMissionPanelClient } from './missionPanel.js';
import { type MmoommLogisticsPanelClient } from './logisticsPanel.js';
import { type MmoommOnboardingPanelClient } from './onboardingPanel.js';
import { type MmoommBrowserOrganizationClient } from './organizationPanel.js';
import type { MmoommBrowserMarketClient } from './marketPanelContracts.js';
import type { MmoommBrowserActivityClient } from './activityContract.js';
export interface MmoommBrowserUiOptions {
    container: HTMLElement;
    controller?: PlayCanvasWidgetController | null;
    locale?: MmoommBrowserUiLocale;
    ringoClient?: MmoommRingoClient | null;
    explorationClient?: MmoommExplorationClient | null;
    navigationClient?: MmoommNavigationClient | null;
    shipOperationsClient?: MmoommShipOperationsPanelClient | null;
    pilotSkillsClient?: MmoommPilotSkillsPanelClient | null;
    structurePlacementClient?: MmoommStructurePlacementPanelClient | null;
    shipIntegrityClient?: MmoommShipIntegrityPanelClient | null;
    remoteFactoryClient?: MmoommRuntimeCommandClient | null;
    missionClient?: MmoommMissionPanelClient | null;
    logisticsClient?: MmoommLogisticsPanelClient | null;
    onboardingClient?: MmoommOnboardingPanelClient | null;
    onSettingsApplied?: (settings: Readonly<{
        locale: 'en' | 'ru';
        theme: 'system' | 'light' | 'dark';
        cameraSensitivity: number;
    }>) => void;
    organizationClient?: MmoommBrowserOrganizationClient | null;
    marketClient?: MmoommBrowserMarketClient | null;
    activityClient?: MmoommBrowserActivityClient | null;
}
export interface MmoommBrowserUiHandle {
    dispose(): void;
}
export declare const createMmoommBrowserUi: (options: MmoommBrowserUiOptions) => MmoommBrowserUiHandle;
