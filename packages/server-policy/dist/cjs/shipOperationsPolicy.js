"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommShipOperationsPolicy = exports.applyMmoommShipFittingPreset = exports.saveMmoommShipFittingPreset = exports.validateMmoommShipFitting = exports.transferMmoommShipInventory = exports.calculateMmoommShipOperationsCargo = exports.MmoommShipOperationsPolicyError = void 0;
class MmoommShipOperationsPolicyError extends Error {
    code;
    constructor(code) {
        super(code);
        this.code = code;
        this.name = 'MmoommShipOperationsPolicyError';
    }
}
exports.MmoommShipOperationsPolicyError = MmoommShipOperationsPolicyError;
const MAX_CATALOG_ITEMS = 500;
const MAX_CARGO_ENTRIES = 500;
const MAX_FITTING_SLOTS = 16;
const MAX_PRESETS = 20;
const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/u;
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const isSafeInteger = (value, min = 0) => Number.isSafeInteger(value) && value >= min;
const isPlainRecord = (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};
const fail = (code) => {
    throw new MmoommShipOperationsPolicyError(code);
};
const isValidPresetName = (value) => {
    let length = 0;
    for (const character of value) {
        const code = character.codePointAt(0);
        if (code !== undefined && (code <= 0x1f || code === 0x7f))
            return false;
        length += 1;
        if (length > 80)
            return false;
    }
    return length > 0;
};
const readCatalog = (items) => {
    if (!Array.isArray(items) || items.length === 0 || items.length > MAX_CATALOG_ITEMS)
        fail('INVALID_CATALOG');
    const catalog = new Map();
    for (const item of items) {
        if (!item ||
            !CODE_PATTERN.test(item.itemCode) ||
            !CODE_PATTERN.test(item.unitCode) ||
            !['ore', 'component', 'fuel', 'goods', 'equipment'].includes(item.category) ||
            !isSafeInteger(item.massGrams) ||
            !isSafeInteger(item.volumeMilliliters) ||
            typeof item.isStackable !== 'boolean' ||
            !Array.isArray(item.compatibleSlotKinds) ||
            item.compatibleSlotKinds.length > 16 ||
            item.compatibleSlotKinds.some((kind) => typeof kind !== 'string' || !CODE_PATTERN.test(kind)) ||
            !Array.isArray(item.allowedShipModelCodes) ||
            item.allowedShipModelCodes.length > 64 ||
            item.allowedShipModelCodes.some((code) => typeof code !== 'string' || !CODE_PATTERN.test(code)) ||
            !isSafeInteger(item.powerDraw) ||
            !isSafeInteger(item.cargoMassBonusGrams) ||
            !isSafeInteger(item.cargoVolumeBonusMilliliters) ||
            catalog.has(item.itemCode)) {
            fail('INVALID_CATALOG');
        }
        catalog.set(item.itemCode, item);
    }
    return catalog;
};
const readCargo = (cargo) => {
    if (!isPlainRecord(cargo) || Object.keys(cargo).length > MAX_CARGO_ENTRIES)
        fail('INVALID_CATALOG');
    const values = new Map();
    for (const [code, quantity] of Object.entries(cargo)) {
        if (!CODE_PATTERN.test(code) || !isSafeInteger(quantity, 1) || quantity > 1_000_000)
            fail('INVALID_CATALOG');
        values.set(code, quantity);
    }
    return values;
};
const readModel = (model) => {
    if (!model ||
        !CODE_PATTERN.test(model.modelCode) ||
        !isSafeInteger(model.cargoMassCapacityGrams) ||
        !isSafeInteger(model.cargoVolumeCapacityMilliliters) ||
        !isSafeInteger(model.powerCapacity) ||
        !Array.isArray(model.slots) ||
        model.slots.length === 0 ||
        model.slots.length > MAX_FITTING_SLOTS) {
        fail('INVALID_CATALOG');
    }
    const slots = new Map();
    for (const slot of model.slots) {
        if (!slot ||
            !CODE_PATTERN.test(slot.code) ||
            !CODE_PATTERN.test(slot.kind) ||
            !isSafeInteger(slot.maxPowerDraw) ||
            slots.has(slot.code)) {
            fail('INVALID_CATALOG');
        }
        slots.set(slot.code, slot);
    }
    return slots;
};
const requireCatalogItem = (catalog, itemCode) => {
    const item = catalog.get(itemCode);
    if (!item)
        throw new MmoommShipOperationsPolicyError('ITEM_UNAVAILABLE');
    return item;
};
const safeAdd = (left, right) => {
    const value = left + right;
    if (!Number.isSafeInteger(value))
        fail('INVALID_CATALOG');
    return value;
};
const countFittedItems = (fitting, slots) => {
    if (!isPlainRecord(fitting) || Object.keys(fitting).length !== slots.size)
        fail('INVALID_SLOT');
    const counts = new Map();
    for (const slotCode of slots.keys()) {
        if (!Object.prototype.hasOwnProperty.call(fitting, slotCode))
            fail('INVALID_SLOT');
        const itemCode = fitting[slotCode];
        if (itemCode === undefined)
            throw new MmoommShipOperationsPolicyError('INVALID_SLOT');
        if (itemCode === null)
            continue;
        if (typeof itemCode !== 'string' || !CODE_PATTERN.test(itemCode)) {
            throw new MmoommShipOperationsPolicyError('INVALID_SLOT');
        }
        counts.set(itemCode, (counts.get(itemCode) ?? 0) + 1);
    }
    for (const key of Object.keys(fitting))
        if (!slots.has(key))
            fail('INVALID_SLOT');
    return counts;
};
const addItems = (target, source, multiplier) => {
    for (const [itemCode, quantity] of source) {
        const next = (target.get(itemCode) ?? 0) + quantity * multiplier;
        if (next < 0)
            fail('INSUFFICIENT_STOCK');
        if (next === 0)
            target.delete(itemCode);
        else
            target.set(itemCode, next);
    }
};
const cargoSnapshot = (cargo) => {
    const result = Object.create(null);
    for (const [itemCode, quantity] of [...cargo.entries()].sort(([left], [right]) => left.localeCompare(right)))
        result[itemCode] = quantity;
    return result;
};
const fittingSnapshot = (fitting) => {
    const result = Object.create(null);
    for (const [slotCode, itemCode] of [...fitting.entries()].sort(([left], [right]) => left.localeCompare(right)))
        result[slotCode] = itemCode;
    return result;
};
const calculateCargo = (cargo, catalog, massCapacityGrams, volumeCapacityMilliliters) => {
    let mass = 0n;
    let volume = 0n;
    for (const [itemCode, quantity] of cargo) {
        const item = requireCatalogItem(catalog, itemCode);
        if ((!item.isStackable && quantity > 1) || !isSafeInteger(quantity, 1))
            fail('INVALID_QUANTITY');
        mass += BigInt(item.massGrams) * BigInt(quantity);
        volume += BigInt(item.volumeMilliliters) * BigInt(quantity);
    }
    if (mass > BigInt(Number.MAX_SAFE_INTEGER) || volume > BigInt(Number.MAX_SAFE_INTEGER))
        fail('INVALID_CATALOG');
    if (mass > BigInt(massCapacityGrams))
        fail('CARGO_MASS_LIMIT');
    if (volume > BigInt(volumeCapacityMilliliters))
        fail('CARGO_VOLUME_LIMIT');
    return { massGrams: Number(mass), volumeMilliliters: Number(volume) };
};
const evaluateFitting = (input) => {
    const catalog = readCatalog(input.items);
    const slots = readModel(input.model);
    const cargo = readCargo(input.cargo);
    const priorFitted = countFittedItems(input.currentFitting, slots);
    const desiredFitted = countFittedItems(input.assignments, slots);
    addItems(cargo, priorFitted, 1);
    addItems(cargo, desiredFitted, -1);
    let powerUsed = 0;
    let extraMass = 0;
    let extraVolume = 0;
    const fitting = new Map();
    for (const [slotCode, slot] of slots) {
        const itemCode = input.assignments[slotCode];
        if (itemCode === undefined)
            throw new MmoommShipOperationsPolicyError('INVALID_SLOT');
        if (itemCode === null) {
            fitting.set(slotCode, null);
            continue;
        }
        if (typeof itemCode !== 'string')
            throw new MmoommShipOperationsPolicyError('INVALID_SLOT');
        const item = requireCatalogItem(catalog, itemCode);
        if (item.category !== 'equipment' ||
            !item.compatibleSlotKinds.includes(slot.kind) ||
            (item.allowedShipModelCodes.length > 0 && !item.allowedShipModelCodes.includes(input.model.modelCode))) {
            fail('INCOMPATIBLE_ITEM');
        }
        if (item.powerDraw > slot.maxPowerDraw)
            fail('INSUFFICIENT_SLOT_POWER');
        powerUsed = safeAdd(powerUsed, item.powerDraw);
        extraMass = safeAdd(extraMass, item.cargoMassBonusGrams);
        extraVolume = safeAdd(extraVolume, item.cargoVolumeBonusMilliliters);
        fitting.set(slotCode, itemCode);
    }
    if (powerUsed > input.model.powerCapacity)
        fail('INSUFFICIENT_POWER');
    const massCapacity = safeAdd(input.model.cargoMassCapacityGrams, extraMass);
    const volumeCapacity = safeAdd(input.model.cargoVolumeCapacityMilliliters, extraVolume);
    const metrics = calculateCargo(cargo, catalog, massCapacity, volumeCapacity);
    return {
        cargo: cargoSnapshot(cargo),
        fitting: fittingSnapshot(fitting),
        massGrams: metrics.massGrams,
        massCapacityGrams: massCapacity,
        volumeMilliliters: metrics.volumeMilliliters,
        volumeCapacityMilliliters: volumeCapacity,
        powerUsed,
        powerCapacity: input.model.powerCapacity
    };
};
const result = (work) => {
    try {
        return { ok: true, value: work() };
    }
    catch (error) {
        return {
            ok: false,
            code: error instanceof MmoommShipOperationsPolicyError ? error.code : 'INVALID_CATALOG'
        };
    }
};
const calculateMmoommShipOperationsCargo = (input) => result(() => evaluateFitting({
    cargo: input.cargo,
    currentFitting: input.fitting,
    assignments: input.fitting,
    model: input.model,
    items: input.items
}));
exports.calculateMmoommShipOperationsCargo = calculateMmoommShipOperationsCargo;
const transferMmoommShipInventory = (input) => result(() => {
    const catalog = readCatalog(input.items);
    if (!CODE_PATTERN.test(input.itemCode) || !isSafeInteger(input.quantity, 1) || input.quantity > 1_000_000)
        fail('INVALID_QUANTITY');
    const item = requireCatalogItem(catalog, input.itemCode);
    if (!item.isStackable && input.quantity !== 1)
        fail('INVALID_QUANTITY');
    const shipCargo = readCargo(input.shipCargo);
    const stationStock = readCargo(input.stationStock);
    const source = input.direction === 'to_ship' ? stationStock : shipCargo;
    const destination = input.direction === 'to_ship' ? shipCargo : stationStock;
    const available = source.get(input.itemCode) ?? 0;
    if (available < input.quantity)
        fail('INSUFFICIENT_STOCK');
    const remaining = available - input.quantity;
    if (remaining === 0)
        source.delete(input.itemCode);
    else
        source.set(input.itemCode, remaining);
    const nextQuantity = safeAdd(destination.get(input.itemCode) ?? 0, input.quantity);
    if (!item.isStackable && nextQuantity > 1)
        fail('INVALID_QUANTITY');
    destination.set(input.itemCode, nextQuantity);
    const shipState = input.direction === 'to_ship' ? shipCargo : source;
    const calculation = evaluateFitting({
        cargo: cargoSnapshot(shipState),
        currentFitting: input.fitting,
        assignments: input.fitting,
        model: input.model,
        items: input.items
    });
    return { shipCargo: cargoSnapshot(shipCargo), stationStock: cargoSnapshot(stationStock), calculation };
});
exports.transferMmoommShipInventory = transferMmoommShipInventory;
const validateMmoommShipFitting = (input) => result(() => evaluateFitting(input));
exports.validateMmoommShipFitting = validateMmoommShipFitting;
const saveMmoommShipFittingPreset = (input) => result(() => {
    const name = input.name.trim();
    if (!isValidPresetName(name) || !isSafeInteger(input.nowMs))
        fail('INVALID_PRESET');
    if (!UUID_V7_PATTERN.test(input.presetId))
        fail('INVALID_PRESET');
    if (input.existingPresets.length >= MAX_PRESETS)
        fail('INVALID_PRESET');
    if (input.existingPresets.some((preset) => preset.name.trim().toLocaleLowerCase('en-US') === name.toLocaleLowerCase('en-US'))) {
        fail('PRESET_NAME_TAKEN');
    }
    evaluateFitting({
        cargo: input.cargo,
        currentFitting: input.currentFitting,
        assignments: input.assignments,
        model: input.model,
        items: input.items
    });
    return {
        presetId: input.presetId,
        name,
        assignments: fittingSnapshot(new Map(Object.entries(input.assignments))),
        updatedAtMs: input.nowMs
    };
});
exports.saveMmoommShipFittingPreset = saveMmoommShipFittingPreset;
const applyMmoommShipFittingPreset = (input) => result(() => {
    if (!input.preset || typeof input.preset.name !== 'string' || input.preset.name.trim().length === 0)
        fail('INVALID_PRESET');
    return evaluateFitting({
        cargo: input.cargo,
        currentFitting: input.currentFitting,
        assignments: input.preset.assignments,
        model: input.model,
        items: input.items
    });
});
exports.applyMmoommShipFittingPreset = applyMmoommShipFittingPreset;
exports.mmoommShipOperationsPolicy = Object.freeze({
    calculateMmoommShipOperationsCargo: exports.calculateMmoommShipOperationsCargo,
    transferMmoommShipInventory: exports.transferMmoommShipInventory,
    validateMmoommShipFitting: exports.validateMmoommShipFitting,
    saveMmoommShipFittingPreset: exports.saveMmoommShipFittingPreset,
    applyMmoommShipFittingPreset: exports.applyMmoommShipFittingPreset
});
//# sourceMappingURL=shipOperationsPolicy.js.map