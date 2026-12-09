import type { MmoommBrowserUiLocale } from './localization.js';
export type MmoommLogisticsShipmentStatus = 'reserved' | 'in_transit' | 'delivered' | 'cancelled';
export type MmoommLogisticsCargoChange = Readonly<{
    itemId: string;
    unitId: string;
    quantity: number;
}>;
export type MmoommLogisticsChange = Readonly<{
    type: 'reserve';
    destinationLocationId: string;
    cargo: readonly MmoommLogisticsCargoChange[];
}> | Readonly<{
    type: 'dispatch' | 'deliver' | 'cancel';
    shipmentId: string;
}>;
type MmoommLogisticsCommandBase = Readonly<{
    contractVersion: 1;
    operationId: string;
    scope: 'runtime';
}>;
export type MmoommLogisticsCommand = (MmoommLogisticsCommandBase & Readonly<{
    commandName: 'mmoomm.logistics.snapshot';
    payload: Readonly<Record<never, never>>;
}>) | (MmoommLogisticsCommandBase & Readonly<{
    commandName: 'mmoomm.logistics.update';
    payload: Readonly<{
        expectedRevision: number;
        change: MmoommLogisticsChange;
    }>;
}>);
/** Host-owned authenticated command capability. It exposes no identity or credentials to product UI. */
export interface MmoommLogisticsPanelClient {
    execute(command: MmoommLogisticsCommand): Promise<unknown>;
    createOperationId(): string;
}
export interface MmoommLogisticsPanelHandle {
    refresh(): void;
    dispose(): void;
}
type LocalizedName = Readonly<{
    en: string;
    ru: string;
}>;
type LogisticsDestination = Readonly<{
    locationId: string;
    code: string;
    name: LocalizedName;
}>;
type LogisticsInventoryItem = Readonly<{
    itemId: string;
    unitId: string;
    name: LocalizedName;
    unitName: LocalizedName;
    quantity: number;
    capacityUnitsPerUnit: number;
}>;
type LogisticsShipmentCargo = Readonly<{
    itemId: string;
    unitId: string;
    name: LocalizedName;
    unitName: LocalizedName;
    quantity: number;
}>;
type LogisticsShipment = Readonly<{
    shipmentId: string;
    status: MmoommLogisticsShipmentStatus;
    sourceName: LocalizedName;
    destinationName: LocalizedName;
    cargo: readonly LogisticsShipmentCargo[];
    capacityUnits: number;
}>;
export type MmoommLogisticsSnapshot = Readonly<{
    kind: 'snapshot';
    revision: number;
    reconnectRequired: boolean;
    carrier: Readonly<{
        name: LocalizedName;
        capacityUnits: number;
    }>;
    source: Readonly<{
        name: LocalizedName;
    }>;
    destinations: readonly LogisticsDestination[];
    inventory: readonly LogisticsInventoryItem[];
    shipments: readonly LogisticsShipment[];
}>;
export declare const createMmoommLogisticsPanel: (options: {
    container: HTMLElement;
    client: MmoommLogisticsPanelClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommLogisticsPanelHandle;
export {};
