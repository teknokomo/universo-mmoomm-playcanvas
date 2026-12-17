export type MmoommShipOperationsFailureCode =
  | 'INVALID_CATALOG'
  | 'ITEM_UNAVAILABLE'
  | 'INSUFFICIENT_STOCK'
  | 'CARGO_MASS_LIMIT'
  | 'CARGO_VOLUME_LIMIT'
  | 'INVALID_SLOT'
  | 'INCOMPATIBLE_ITEM'
  | 'INSUFFICIENT_POWER'
  | 'INSUFFICIENT_SLOT_POWER'
  | 'INVALID_PRESET'
  | 'PRESET_NAME_TAKEN'
  | 'INVALID_QUANTITY'

export type MmoommShipOperationsResult<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; code: MmoommShipOperationsFailureCode }>

export type MmoommShipOperationsItem = Readonly<{
  itemCode: string
  category: 'ore' | 'component' | 'fuel' | 'goods' | 'equipment'
  unitCode: string
  massGrams: number
  volumeMilliliters: number
  isStackable: boolean
  compatibleSlotKinds: readonly string[]
  allowedShipModelCodes: readonly string[]
  powerDraw: number
  cargoMassBonusGrams: number
  cargoVolumeBonusMilliliters: number
}>

export type MmoommShipOperationsSlot = Readonly<{
  code: string
  kind: string
  maxPowerDraw: number
}>

export type MmoommShipOperationsModel = Readonly<{
  modelCode: string
  cargoMassCapacityGrams: number
  cargoVolumeCapacityMilliliters: number
  powerCapacity: number
  slots: readonly MmoommShipOperationsSlot[]
}>

export type MmoommShipCargo = Readonly<Record<string, number>>
export type MmoommShipFitting = Readonly<Record<string, string | null>>

export type MmoommShipOperationsCalculation = Readonly<{
  cargo: MmoommShipCargo
  fitting: MmoommShipFitting
  massGrams: number
  massCapacityGrams: number
  volumeMilliliters: number
  volumeCapacityMilliliters: number
  powerUsed: number
  powerCapacity: number
}>

export type MmoommShipOperationsPreset = Readonly<{
  presetId: string
  name: string
  assignments: MmoommShipFitting
  updatedAtMs: number
}>

export class MmoommShipOperationsPolicyError extends Error {
  constructor(readonly code: MmoommShipOperationsFailureCode) {
    super(code)
    this.name = 'MmoommShipOperationsPolicyError'
  }
}

const MAX_CATALOG_ITEMS = 500
const MAX_CARGO_ENTRIES = 500
const CARGO_QUANTITY_SCALE = 1000
const MAX_CARGO_QUANTITY = 1_000_000
const MAX_FITTING_SLOTS = 16
const MAX_PRESETS = 20
const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/u
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

const isSafeInteger = (value: unknown, min = 0): value is number => Number.isSafeInteger(value) && (value as number) >= min
const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

const fail = (code: MmoommShipOperationsFailureCode): never => {
  throw new MmoommShipOperationsPolicyError(code)
}

const isValidPresetName = (value: string): boolean => {
  let length = 0
  for (const character of value) {
    const code = character.codePointAt(0)
    if (code !== undefined && (code <= 0x1f || code === 0x7f)) return false
    length += 1
    if (length > 80) return false
  }
  return length > 0
}

const readCatalog = (items: readonly MmoommShipOperationsItem[]): Map<string, MmoommShipOperationsItem> => {
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_CATALOG_ITEMS) fail('INVALID_CATALOG')
  const catalog = new Map<string, MmoommShipOperationsItem>()
  for (const item of items) {
    if (
      !item ||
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
      catalog.has(item.itemCode)
    ) {
      fail('INVALID_CATALOG')
    }
    catalog.set(item.itemCode, item)
  }
  return catalog
}

const toScaledCargoQuantity = (quantity: unknown): number | null => {
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_CARGO_QUANTITY) {
    return null
  }

  const match = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/iu.exec(quantity.toString())
  if (!match) return null
  const fraction = match[2] ?? ''
  const exponent = Number(match[3] ?? 0)
  const digits = BigInt(`${match[1]}${fraction}`)
  const scaleExponent = exponent + 3 - fraction.length
  let scaled: bigint
  if (scaleExponent >= 0) scaled = digits * 10n ** BigInt(scaleExponent)
  else {
    const divisor = 10n ** BigInt(-scaleExponent)
    if (digits % divisor !== 0n) return null
    scaled = digits / divisor
  }
  if (scaled < 1n || scaled > BigInt(MAX_CARGO_QUANTITY * CARGO_QUANTITY_SCALE)) return null
  return Number(scaled)
}

const readCargo = (cargo: MmoommShipCargo): Map<string, number> => {
  if (!isPlainRecord(cargo) || Object.keys(cargo).length > MAX_CARGO_ENTRIES) fail('INVALID_CATALOG')
  const values = new Map<string, number>()
  for (const [code, quantity] of Object.entries(cargo)) {
    const scaledQuantity = toScaledCargoQuantity(quantity)
    if (!CODE_PATTERN.test(code)) fail('INVALID_CATALOG')
    values.set(code, scaledQuantity ?? fail('INVALID_CATALOG'))
  }
  return values
}

const readModel = (model: MmoommShipOperationsModel): Map<string, MmoommShipOperationsSlot> => {
  if (
    !model ||
    !CODE_PATTERN.test(model.modelCode) ||
    !isSafeInteger(model.cargoMassCapacityGrams) ||
    !isSafeInteger(model.cargoVolumeCapacityMilliliters) ||
    !isSafeInteger(model.powerCapacity) ||
    !Array.isArray(model.slots) ||
    model.slots.length === 0 ||
    model.slots.length > MAX_FITTING_SLOTS
  ) {
    fail('INVALID_CATALOG')
  }
  const slots = new Map<string, MmoommShipOperationsSlot>()
  for (const slot of model.slots) {
    if (
      !slot ||
      !CODE_PATTERN.test(slot.code) ||
      !CODE_PATTERN.test(slot.kind) ||
      !isSafeInteger(slot.maxPowerDraw) ||
      slots.has(slot.code)
    ) {
      fail('INVALID_CATALOG')
    }
    slots.set(slot.code, slot)
  }
  return slots
}

const requireCatalogItem = (catalog: ReadonlyMap<string, MmoommShipOperationsItem>, itemCode: string): MmoommShipOperationsItem => {
  const item = catalog.get(itemCode)
  if (!item) throw new MmoommShipOperationsPolicyError('ITEM_UNAVAILABLE')
  return item
}

const safeAdd = (left: number, right: number): number => {
  const value = left + right
  if (!Number.isSafeInteger(value)) fail('INVALID_CATALOG')
  return value
}

const addScaledQuantities = (left: number, right: number): number => {
  const value = BigInt(left) + BigInt(right)
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) fail('INVALID_CATALOG')
  return Number(value)
}

const countFittedItems = (fitting: MmoommShipFitting, slots: ReadonlyMap<string, MmoommShipOperationsSlot>): Map<string, number> => {
  if (!isPlainRecord(fitting) || Object.keys(fitting).length !== slots.size) fail('INVALID_SLOT')
  const counts = new Map<string, number>()
  for (const slotCode of slots.keys()) {
    if (!Object.prototype.hasOwnProperty.call(fitting, slotCode)) fail('INVALID_SLOT')
    const itemCode = fitting[slotCode]
    if (itemCode === undefined) throw new MmoommShipOperationsPolicyError('INVALID_SLOT')
    if (itemCode === null) continue
    if (typeof itemCode !== 'string' || !CODE_PATTERN.test(itemCode)) {
      throw new MmoommShipOperationsPolicyError('INVALID_SLOT')
    }
    counts.set(itemCode, (counts.get(itemCode) ?? 0) + 1)
  }
  for (const key of Object.keys(fitting)) if (!slots.has(key)) fail('INVALID_SLOT')
  return counts
}

const addItems = (target: Map<string, number>, source: ReadonlyMap<string, number>, multiplier: 1 | -1): void => {
  for (const [itemCode, quantity] of source) {
    const current = target.get(itemCode) ?? 0
    const scaledQuantity = quantity * CARGO_QUANTITY_SCALE
    const next = multiplier === 1 ? addScaledQuantities(current, scaledQuantity) : Number(BigInt(current) - BigInt(scaledQuantity))
    if (next < 0) fail('INSUFFICIENT_STOCK')
    if (next === 0) target.delete(itemCode)
    else target.set(itemCode, next)
  }
}

const cargoSnapshot = (cargo: ReadonlyMap<string, number>): MmoommShipCargo => {
  const result: Record<string, number> = Object.create(null)
  for (const [itemCode, quantity] of [...cargo.entries()].sort(([left], [right]) => left.localeCompare(right)))
    result[itemCode] = quantity / CARGO_QUANTITY_SCALE
  return result
}

const fittingSnapshot = (fitting: ReadonlyMap<string, string | null>): MmoommShipFitting => {
  const result: Record<string, string | null> = Object.create(null)
  for (const [slotCode, itemCode] of [...fitting.entries()].sort(([left], [right]) => left.localeCompare(right)))
    result[slotCode] = itemCode
  return result
}

const calculateCargo = (
  cargo: ReadonlyMap<string, number>,
  catalog: ReadonlyMap<string, MmoommShipOperationsItem>,
  massCapacityGrams: number,
  volumeCapacityMilliliters: number
): { massGrams: number; volumeMilliliters: number } => {
  let mass = 0n
  let volume = 0n
  for (const [itemCode, quantity] of cargo) {
    const item = requireCatalogItem(catalog, itemCode)
    if (!isSafeInteger(quantity, 1) || (!item.isStackable && (quantity > CARGO_QUANTITY_SCALE || quantity % CARGO_QUANTITY_SCALE !== 0))) {
      fail('INVALID_QUANTITY')
    }
    mass += BigInt(item.massGrams) * BigInt(quantity)
    volume += BigInt(item.volumeMilliliters) * BigInt(quantity)
  }
  if (mass > BigInt(Number.MAX_SAFE_INTEGER) || volume > BigInt(Number.MAX_SAFE_INTEGER)) fail('INVALID_CATALOG')
  if (mass > BigInt(massCapacityGrams) * BigInt(CARGO_QUANTITY_SCALE)) fail('CARGO_MASS_LIMIT')
  if (volume > BigInt(volumeCapacityMilliliters) * BigInt(CARGO_QUANTITY_SCALE)) fail('CARGO_VOLUME_LIMIT')
  return {
    massGrams: Number(mass) / CARGO_QUANTITY_SCALE,
    volumeMilliliters: Number(volume) / CARGO_QUANTITY_SCALE
  }
}

const evaluateFitting = (input: {
  cargo: MmoommShipCargo
  currentFitting: MmoommShipFitting
  assignments: MmoommShipFitting
  model: MmoommShipOperationsModel
  items: readonly MmoommShipOperationsItem[]
}): MmoommShipOperationsCalculation => {
  const catalog = readCatalog(input.items)
  const slots = readModel(input.model)
  const cargo = readCargo(input.cargo)
  const priorFitted = countFittedItems(input.currentFitting, slots)
  const desiredFitted = countFittedItems(input.assignments, slots)
  addItems(cargo, priorFitted, 1)
  addItems(cargo, desiredFitted, -1)

  let powerUsed = 0
  let extraMass = 0
  let extraVolume = 0
  const fitting = new Map<string, string | null>()
  for (const [slotCode, slot] of slots) {
    const itemCode = input.assignments[slotCode]
    if (itemCode === undefined) throw new MmoommShipOperationsPolicyError('INVALID_SLOT')
    if (itemCode === null) {
      fitting.set(slotCode, null)
      continue
    }
    if (typeof itemCode !== 'string') throw new MmoommShipOperationsPolicyError('INVALID_SLOT')
    const item = requireCatalogItem(catalog, itemCode)
    if (
      item.category !== 'equipment' ||
      !item.compatibleSlotKinds.includes(slot.kind) ||
      (item.allowedShipModelCodes.length > 0 && !item.allowedShipModelCodes.includes(input.model.modelCode))
    ) {
      fail('INCOMPATIBLE_ITEM')
    }
    if (item.powerDraw > slot.maxPowerDraw) fail('INSUFFICIENT_SLOT_POWER')
    powerUsed = safeAdd(powerUsed, item.powerDraw)
    extraMass = safeAdd(extraMass, item.cargoMassBonusGrams)
    extraVolume = safeAdd(extraVolume, item.cargoVolumeBonusMilliliters)
    fitting.set(slotCode, itemCode)
  }
  if (powerUsed > input.model.powerCapacity) fail('INSUFFICIENT_POWER')
  const massCapacity = safeAdd(input.model.cargoMassCapacityGrams, extraMass)
  const volumeCapacity = safeAdd(input.model.cargoVolumeCapacityMilliliters, extraVolume)
  const metrics = calculateCargo(cargo, catalog, massCapacity, volumeCapacity)
  return {
    cargo: cargoSnapshot(cargo),
    fitting: fittingSnapshot(fitting),
    massGrams: metrics.massGrams,
    massCapacityGrams: massCapacity,
    volumeMilliliters: metrics.volumeMilliliters,
    volumeCapacityMilliliters: volumeCapacity,
    powerUsed,
    powerCapacity: input.model.powerCapacity
  }
}

const result = <T>(work: () => T): MmoommShipOperationsResult<T> => {
  try {
    return { ok: true, value: work() }
  } catch (error) {
    return {
      ok: false,
      code: error instanceof MmoommShipOperationsPolicyError ? error.code : 'INVALID_CATALOG'
    }
  }
}

export const calculateMmoommShipOperationsCargo = (input: {
  cargo: MmoommShipCargo
  fitting: MmoommShipFitting
  model: MmoommShipOperationsModel
  items: readonly MmoommShipOperationsItem[]
}): MmoommShipOperationsResult<MmoommShipOperationsCalculation> =>
  result(() =>
    evaluateFitting({
      cargo: input.cargo,
      currentFitting: input.fitting,
      assignments: input.fitting,
      model: input.model,
      items: input.items
    })
  )

export const transferMmoommShipInventory = (input: {
  shipCargo: MmoommShipCargo
  stationStock: MmoommShipCargo
  itemCode: string
  quantity: number
  direction: 'to_ship' | 'to_station'
  fitting: MmoommShipFitting
  model: MmoommShipOperationsModel
  items: readonly MmoommShipOperationsItem[]
}): MmoommShipOperationsResult<
  Readonly<{ shipCargo: MmoommShipCargo; stationStock: MmoommShipCargo; calculation: MmoommShipOperationsCalculation }>
> =>
  result(() => {
    const catalog = readCatalog(input.items)
    if (!CODE_PATTERN.test(input.itemCode) || !isSafeInteger(input.quantity, 1) || input.quantity > MAX_CARGO_QUANTITY) {
      fail('INVALID_QUANTITY')
    }
    const item = requireCatalogItem(catalog, input.itemCode)
    if (!item.isStackable && input.quantity !== 1) fail('INVALID_QUANTITY')
    const shipCargo = readCargo(input.shipCargo)
    const stationStock = readCargo(input.stationStock)
    const source = input.direction === 'to_ship' ? stationStock : shipCargo
    const destination = input.direction === 'to_ship' ? shipCargo : stationStock
    const transferQuantity = input.quantity * CARGO_QUANTITY_SCALE
    const available = source.get(input.itemCode) ?? 0
    if (available < transferQuantity) fail('INSUFFICIENT_STOCK')
    const remaining = Number(BigInt(available) - BigInt(transferQuantity))
    if (remaining === 0) source.delete(input.itemCode)
    else source.set(input.itemCode, remaining)
    const nextQuantity = addScaledQuantities(destination.get(input.itemCode) ?? 0, transferQuantity)
    if (!item.isStackable && nextQuantity > CARGO_QUANTITY_SCALE) fail('INVALID_QUANTITY')
    destination.set(input.itemCode, nextQuantity)
    const shipState = input.direction === 'to_ship' ? shipCargo : source
    const calculation = evaluateFitting({
      cargo: cargoSnapshot(shipState),
      currentFitting: input.fitting,
      assignments: input.fitting,
      model: input.model,
      items: input.items
    })
    return { shipCargo: cargoSnapshot(shipCargo), stationStock: cargoSnapshot(stationStock), calculation }
  })

export const validateMmoommShipFitting = (input: {
  cargo: MmoommShipCargo
  currentFitting: MmoommShipFitting
  assignments: MmoommShipFitting
  model: MmoommShipOperationsModel
  items: readonly MmoommShipOperationsItem[]
}): MmoommShipOperationsResult<MmoommShipOperationsCalculation> => result(() => evaluateFitting(input))

export const saveMmoommShipFittingPreset = (input: {
  presetId: string
  name: string
  assignments: MmoommShipFitting
  existingPresets: readonly MmoommShipOperationsPreset[]
  cargo: MmoommShipCargo
  currentFitting: MmoommShipFitting
  model: MmoommShipOperationsModel
  items: readonly MmoommShipOperationsItem[]
  nowMs: number
}): MmoommShipOperationsResult<MmoommShipOperationsPreset> =>
  result(() => {
    const name = input.name.trim()
    if (!isValidPresetName(name) || !isSafeInteger(input.nowMs)) fail('INVALID_PRESET')
    if (!UUID_V7_PATTERN.test(input.presetId)) fail('INVALID_PRESET')
    if (input.existingPresets.length >= MAX_PRESETS) fail('INVALID_PRESET')
    if (input.existingPresets.some((preset) => preset.name.trim().toLocaleLowerCase('en-US') === name.toLocaleLowerCase('en-US'))) {
      fail('PRESET_NAME_TAKEN')
    }
    evaluateFitting({
      cargo: input.cargo,
      currentFitting: input.currentFitting,
      assignments: input.assignments,
      model: input.model,
      items: input.items
    })
    return {
      presetId: input.presetId,
      name,
      assignments: fittingSnapshot(new Map(Object.entries(input.assignments))),
      updatedAtMs: input.nowMs
    }
  })

export const applyMmoommShipFittingPreset = (input: {
  preset: MmoommShipOperationsPreset
  cargo: MmoommShipCargo
  currentFitting: MmoommShipFitting
  model: MmoommShipOperationsModel
  items: readonly MmoommShipOperationsItem[]
}): MmoommShipOperationsResult<MmoommShipOperationsCalculation> =>
  result(() => {
    if (!input.preset || typeof input.preset.name !== 'string' || input.preset.name.trim().length === 0) fail('INVALID_PRESET')
    return evaluateFitting({
      cargo: input.cargo,
      currentFitting: input.currentFitting,
      assignments: input.preset.assignments,
      model: input.model,
      items: input.items
    })
  })

export const mmoommShipOperationsPolicy = Object.freeze({
  calculateMmoommShipOperationsCargo,
  transferMmoommShipInventory,
  validateMmoommShipFitting,
  saveMmoommShipFittingPreset,
  applyMmoommShipFittingPreset
})

export type MmoommShipOperationsPolicy = typeof mmoommShipOperationsPolicy
