import { describe, expect, it } from 'vitest'
import {
  applyMmoommShipFittingPreset,
  calculateMmoommShipOperationsCargo,
  saveMmoommShipFittingPreset,
  transferMmoommShipInventory,
  validateMmoommShipFitting,
  type MmoommShipOperationsItem,
  type MmoommShipOperationsModel
} from '../shipOperationsPolicy.js'

const items: readonly MmoommShipOperationsItem[] = [
  {
    itemCode: 'ORE',
    category: 'ore',
    unitCode: 'Kg',
    massGrams: 1000,
    volumeMilliliters: 400,
    isStackable: true,
    compatibleSlotKinds: [],
    allowedShipModelCodes: [],
    powerDraw: 0,
    cargoMassBonusGrams: 0,
    cargoVolumeBonusMilliliters: 0
  },
  {
    itemCode: 'LASER',
    category: 'equipment',
    unitCode: 'Unit',
    massGrams: 25000,
    volumeMilliliters: 30000,
    isStackable: false,
    compatibleSlotKinds: ['high'],
    allowedShipModelCodes: ['scout'],
    powerDraw: 5,
    cargoMassBonusGrams: 0,
    cargoVolumeBonusMilliliters: 0
  },
  {
    itemCode: 'EXPANDER',
    category: 'equipment',
    unitCode: 'Unit',
    massGrams: 15000,
    volumeMilliliters: 20000,
    isStackable: false,
    compatibleSlotKinds: ['utility'],
    allowedShipModelCodes: ['scout'],
    powerDraw: 2,
    cargoMassBonusGrams: 50000,
    cargoVolumeBonusMilliliters: 50000
  }
]

const model: MmoommShipOperationsModel = {
  modelCode: 'scout',
  cargoMassCapacityGrams: 100000,
  cargoVolumeCapacityMilliliters: 100000,
  powerCapacity: 10,
  slots: [
    { code: 'high-1', kind: 'high', maxPowerDraw: 5 },
    { code: 'utility-1', kind: 'utility', maxPowerDraw: 5 }
  ]
}

const emptyFitting = { 'high-1': null, 'utility-1': null }

describe('MMOOMM ship operations policy', () => {
  it('checks both cargo mass and volume before returning a transfer result', () => {
    const result = transferMmoommShipInventory({
      shipCargo: {},
      stationStock: { ORE: 1000 },
      itemCode: 'ORE',
      quantity: 300,
      direction: 'to_ship',
      fitting: emptyFitting,
      model,
      items
    })

    expect(result).toEqual({ ok: false, code: 'CARGO_MASS_LIMIT' })
  })

  it('moves a transfer between cloned ledgers without mutating either input', () => {
    const shipCargo = { ORE: 2 }
    const stationStock = { ORE: 10 }
    const result = transferMmoommShipInventory({
      shipCargo,
      stationStock,
      itemCode: 'ORE',
      quantity: 3,
      direction: 'to_ship',
      fitting: emptyFitting,
      model,
      items
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.shipCargo).toEqual({ ORE: 5 })
    expect(result.value.stationStock).toEqual({ ORE: 7 })
    expect(shipCargo).toEqual({ ORE: 2 })
    expect(stationStock).toEqual({ ORE: 10 })
  })

  it('rejects incompatible slots and slot or ship power before applying a fitting', () => {
    const wrongSlot = validateMmoommShipFitting({
      cargo: { LASER: 1 },
      currentFitting: emptyFitting,
      assignments: { 'high-1': null, 'utility-1': 'LASER' },
      model,
      items
    })
    const tooMuchPower = validateMmoommShipFitting({
      cargo: { LASER: 1 },
      currentFitting: emptyFitting,
      assignments: { 'high-1': 'LASER', 'utility-1': null },
      model: { ...model, slots: [{ ...model.slots[0]!, maxPowerDraw: 4 }, model.slots[1]!] },
      items
    })

    expect(wrongSlot).toEqual({ ok: false, code: 'INCOMPATIBLE_ITEM' })
    expect(tooMuchPower).toEqual({ ok: false, code: 'INSUFFICIENT_SLOT_POWER' })
  })

  it('applies a compatible fitting atomically and includes its cargo capacity bonus', () => {
    const result = validateMmoommShipFitting({
      cargo: { LASER: 1, EXPANDER: 1, ORE: 100 },
      currentFitting: emptyFitting,
      assignments: { 'high-1': 'LASER', 'utility-1': 'EXPANDER' },
      model,
      items
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.cargo).toEqual({ ORE: 100 })
    expect(result.value.powerUsed).toBe(7)
    expect(result.value.massCapacityGrams).toBe(150000)
    expect(result.value.volumeCapacityMilliliters).toBe(150000)
  })

  it('persists a named preset shape and revalidates inventory when applying it', () => {
    const saved = saveMmoommShipFittingPreset({
      presetId: '018f0f86-5000-7000-8000-000000000001',
      name: 'Mining',
      assignments: { 'high-1': 'LASER', 'utility-1': null },
      existingPresets: [],
      cargo: { LASER: 1 },
      currentFitting: emptyFitting,
      model,
      items,
      nowMs: 1000
    })

    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const applied = applyMmoommShipFittingPreset({
      preset: saved.value,
      cargo: {},
      currentFitting: emptyFitting,
      model,
      items
    })

    expect(applied).toEqual({ ok: false, code: 'INSUFFICIENT_STOCK' })
  })

  it('calculates existing cargo and fitting using current model limits', () => {
    const result = calculateMmoommShipOperationsCargo({
      cargo: { ORE: 4 },
      fitting: { 'high-1': 'LASER', 'utility-1': null },
      model,
      items
    })

    expect(result).toEqual({
      ok: true,
      value: {
        cargo: { ORE: 4 },
        fitting: { 'high-1': 'LASER', 'utility-1': null },
        massGrams: 4000,
        massCapacityGrams: 100000,
        volumeMilliliters: 1600,
        volumeCapacityMilliliters: 100000,
        powerUsed: 5,
        powerCapacity: 10
      }
    })
  })

  it('calculates fractional cargo weight and volume with exact thousandth quantities', () => {
    const result = calculateMmoommShipOperationsCargo({
      cargo: { ORE: 0.1 },
      fitting: emptyFitting,
      model: { ...model, cargoMassCapacityGrams: 100, cargoVolumeCapacityMilliliters: 40 },
      items
    })

    expect(result).toEqual({
      ok: true,
      value: {
        cargo: { ORE: 0.1 },
        fitting: emptyFitting,
        massGrams: 100,
        massCapacityGrams: 100,
        volumeMilliliters: 40,
        volumeCapacityMilliliters: 40,
        powerUsed: 0,
        powerCapacity: 10
      }
    })
  })

  it('preserves fractional inventory across integer transfers and exact addition/subtraction', () => {
    const toShip = transferMmoommShipInventory({
      shipCargo: { ORE: 0.1 },
      stationStock: { ORE: 2 },
      itemCode: 'ORE',
      quantity: 1,
      direction: 'to_ship',
      fitting: emptyFitting,
      model,
      items
    })

    expect(toShip.ok).toBe(true)
    if (!toShip.ok) return
    expect(toShip.value.shipCargo).toEqual({ ORE: 1.1 })
    expect(toShip.value.stationStock).toEqual({ ORE: 1 })

    const toStation = transferMmoommShipInventory({
      shipCargo: toShip.value.shipCargo,
      stationStock: toShip.value.stationStock,
      itemCode: 'ORE',
      quantity: 1,
      direction: 'to_station',
      fitting: emptyFitting,
      model,
      items
    })

    expect(toStation.ok).toBe(true)
    if (!toStation.ok) return
    expect(toStation.value.shipCargo).toEqual({ ORE: 0.1 })
    expect(toStation.value.stationStock).toEqual({ ORE: 2 })
  })

  it('limits cargo precision to three decimal places while keeping transfers integral', () => {
    const overPrecision = calculateMmoommShipOperationsCargo({
      cargo: { ORE: 0.0001 },
      fitting: emptyFitting,
      model,
      items
    })
    const fractionalTransfer = transferMmoommShipInventory({
      shipCargo: {},
      stationStock: { ORE: 1 },
      itemCode: 'ORE',
      quantity: 0.1,
      direction: 'to_ship',
      fitting: emptyFitting,
      model,
      items
    })

    expect(overPrecision).toEqual({ ok: false, code: 'INVALID_CATALOG' })
    expect(fractionalTransfer).toEqual({ ok: false, code: 'INVALID_QUANTITY' })
  })

  it('keeps fitted item counts integral while allowing fractional stackable cargo', () => {
    const fractionalFittedItem = validateMmoommShipFitting({
      cargo: { LASER: 0.5, ORE: 0.1 },
      currentFitting: emptyFitting,
      assignments: emptyFitting,
      model,
      items
    })

    expect(fractionalFittedItem).toEqual({ ok: false, code: 'INVALID_QUANTITY' })
  })
})
