export type MmoommShipOperationsFailureCode = 'INVALID_CATALOG' | 'ITEM_UNAVAILABLE' | 'INSUFFICIENT_STOCK' | 'CARGO_MASS_LIMIT' | 'CARGO_VOLUME_LIMIT' | 'INVALID_SLOT' | 'INCOMPATIBLE_ITEM' | 'INSUFFICIENT_POWER' | 'INSUFFICIENT_SLOT_POWER' | 'INVALID_PRESET' | 'PRESET_NAME_TAKEN' | 'INVALID_QUANTITY';
export type MmoommShipOperationsResult<T> = Readonly<{
    ok: true;
    value: T;
}> | Readonly<{
    ok: false;
    code: MmoommShipOperationsFailureCode;
}>;
export type MmoommShipOperationsItem = Readonly<{
    itemCode: string;
    category: 'ore' | 'component' | 'fuel' | 'goods' | 'equipment';
    unitCode: string;
    massGrams: number;
    volumeMilliliters: number;
    isStackable: boolean;
    compatibleSlotKinds: readonly string[];
    allowedShipModelCodes: readonly string[];
    powerDraw: number;
    cargoMassBonusGrams: number;
    cargoVolumeBonusMilliliters: number;
}>;
export type MmoommShipOperationsSlot = Readonly<{
    code: string;
    kind: string;
    maxPowerDraw: number;
}>;
export type MmoommShipOperationsModel = Readonly<{
    modelCode: string;
    cargoMassCapacityGrams: number;
    cargoVolumeCapacityMilliliters: number;
    powerCapacity: number;
    slots: readonly MmoommShipOperationsSlot[];
}>;
export type MmoommShipCargo = Readonly<Record<string, number>>;
export type MmoommShipFitting = Readonly<Record<string, string | null>>;
export type MmoommShipOperationsCalculation = Readonly<{
    cargo: MmoommShipCargo;
    fitting: MmoommShipFitting;
    massGrams: number;
    massCapacityGrams: number;
    volumeMilliliters: number;
    volumeCapacityMilliliters: number;
    powerUsed: number;
    powerCapacity: number;
}>;
export type MmoommShipOperationsPreset = Readonly<{
    presetId: string;
    name: string;
    assignments: MmoommShipFitting;
    updatedAtMs: number;
}>;
export declare class MmoommShipOperationsPolicyError extends Error {
    readonly code: MmoommShipOperationsFailureCode;
    constructor(code: MmoommShipOperationsFailureCode);
}
export declare const calculateMmoommShipOperationsCargo: (input: {
    cargo: MmoommShipCargo;
    fitting: MmoommShipFitting;
    model: MmoommShipOperationsModel;
    items: readonly MmoommShipOperationsItem[];
}) => MmoommShipOperationsResult<MmoommShipOperationsCalculation>;
export declare const transferMmoommShipInventory: (input: {
    shipCargo: MmoommShipCargo;
    stationStock: MmoommShipCargo;
    itemCode: string;
    quantity: number;
    direction: "to_ship" | "to_station";
    fitting: MmoommShipFitting;
    model: MmoommShipOperationsModel;
    items: readonly MmoommShipOperationsItem[];
}) => MmoommShipOperationsResult<Readonly<{
    shipCargo: MmoommShipCargo;
    stationStock: MmoommShipCargo;
    calculation: MmoommShipOperationsCalculation;
}>>;
export declare const validateMmoommShipFitting: (input: {
    cargo: MmoommShipCargo;
    currentFitting: MmoommShipFitting;
    assignments: MmoommShipFitting;
    model: MmoommShipOperationsModel;
    items: readonly MmoommShipOperationsItem[];
}) => MmoommShipOperationsResult<MmoommShipOperationsCalculation>;
export declare const saveMmoommShipFittingPreset: (input: {
    presetId: string;
    name: string;
    assignments: MmoommShipFitting;
    existingPresets: readonly MmoommShipOperationsPreset[];
    cargo: MmoommShipCargo;
    currentFitting: MmoommShipFitting;
    model: MmoommShipOperationsModel;
    items: readonly MmoommShipOperationsItem[];
    nowMs: number;
}) => MmoommShipOperationsResult<MmoommShipOperationsPreset>;
export declare const applyMmoommShipFittingPreset: (input: {
    preset: MmoommShipOperationsPreset;
    cargo: MmoommShipCargo;
    currentFitting: MmoommShipFitting;
    model: MmoommShipOperationsModel;
    items: readonly MmoommShipOperationsItem[];
}) => MmoommShipOperationsResult<MmoommShipOperationsCalculation>;
export declare const mmoommShipOperationsPolicy: Readonly<{
    calculateMmoommShipOperationsCargo: (input: {
        cargo: MmoommShipCargo;
        fitting: MmoommShipFitting;
        model: MmoommShipOperationsModel;
        items: readonly MmoommShipOperationsItem[];
    }) => MmoommShipOperationsResult<MmoommShipOperationsCalculation>;
    transferMmoommShipInventory: (input: {
        shipCargo: MmoommShipCargo;
        stationStock: MmoommShipCargo;
        itemCode: string;
        quantity: number;
        direction: "to_ship" | "to_station";
        fitting: MmoommShipFitting;
        model: MmoommShipOperationsModel;
        items: readonly MmoommShipOperationsItem[];
    }) => MmoommShipOperationsResult<Readonly<{
        shipCargo: MmoommShipCargo;
        stationStock: MmoommShipCargo;
        calculation: MmoommShipOperationsCalculation;
    }>>;
    validateMmoommShipFitting: (input: {
        cargo: MmoommShipCargo;
        currentFitting: MmoommShipFitting;
        assignments: MmoommShipFitting;
        model: MmoommShipOperationsModel;
        items: readonly MmoommShipOperationsItem[];
    }) => MmoommShipOperationsResult<MmoommShipOperationsCalculation>;
    saveMmoommShipFittingPreset: (input: {
        presetId: string;
        name: string;
        assignments: MmoommShipFitting;
        existingPresets: readonly MmoommShipOperationsPreset[];
        cargo: MmoommShipCargo;
        currentFitting: MmoommShipFitting;
        model: MmoommShipOperationsModel;
        items: readonly MmoommShipOperationsItem[];
        nowMs: number;
    }) => MmoommShipOperationsResult<MmoommShipOperationsPreset>;
    applyMmoommShipFittingPreset: (input: {
        preset: MmoommShipOperationsPreset;
        cargo: MmoommShipCargo;
        currentFitting: MmoommShipFitting;
        model: MmoommShipOperationsModel;
        items: readonly MmoommShipOperationsItem[];
    }) => MmoommShipOperationsResult<MmoommShipOperationsCalculation>;
}>;
export type MmoommShipOperationsPolicy = typeof mmoommShipOperationsPolicy;
//# sourceMappingURL=shipOperationsPolicy.d.ts.map