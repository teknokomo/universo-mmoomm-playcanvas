import { economyUuidV7Schema } from '@teknokomo/mmoomm-contracts'
import * as z from 'zod'

export const MAX_MMOOMM_LOGISTICS_QUANTITY = 1_000_000_000
export const MAX_MMOOMM_LOGISTICS_CATALOG_ITEMS = 512
export const MAX_MMOOMM_LOGISTICS_INVENTORY_ENTRIES = 4_096
export const MAX_MMOOMM_LOGISTICS_CARGO_LINES = 64
export const MAX_MMOOMM_LOGISTICS_SHIPMENTS = 2_048
export const MAX_MMOOMM_LOGISTICS_ACTIVE_SHIPMENTS = 256
export const MAX_MMOOMM_LOGISTICS_OPERATIONS = 1_024
export const MAX_MMOOMM_LOGISTICS_RESERVATION_MS = 24 * 60 * 60 * 1_000
export const DEFAULT_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS = 60 * 1_000
export const MIN_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS = 1_000
export const MAX_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS = 7 * 24 * 60 * 60 * 1_000
export const MAX_MMOOMM_LOGISTICS_STATE_CHARACTERS = 4_194_304
export const MAX_MMOOMM_LOGISTICS_OPERATION_FINGERPRINT_LENGTH = 32_768

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER
const uuidV7Schema = economyUuidV7Schema
const userIdSchema = z.uuid()
const timestampSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER)
const quantitySchema = z.number().int().min(0).max(MAX_MMOOMM_LOGISTICS_QUANTITY)
const positiveQuantitySchema = z.number().int().min(1).max(MAX_MMOOMM_LOGISTICS_QUANTITY)
const transitDurationSchema = z.number().int().min(MIN_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS).max(MAX_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS)
const identifierSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u)

export const mmoommLogisticsItemDefinitionSchema = z.strictObject({
  itemId: identifierSchema,
  unitId: identifierSchema,
  capacityUnitsPerUnit: positiveQuantitySchema
})

const logisticsSnapshotInventoryLineSchema = z.strictObject({
  itemId: identifierSchema,
  unitId: identifierSchema,
  quantity: quantitySchema
})

export const mmoommLogisticsInventoryLineSchema = z.strictObject({
  itemId: identifierSchema,
  unitId: identifierSchema,
  quantity: positiveQuantitySchema
})

export const mmoommLogisticsCargoLineSchema = z.strictObject({
  itemId: identifierSchema,
  unitId: identifierSchema,
  quantity: positiveQuantitySchema,
  capacityUnitsPerUnit: positiveQuantitySchema
})

export const mmoommLogisticsPolicyConfigurationSchema = z.strictObject({ transitDurationMs: transitDurationSchema })
export type MmoommLogisticsPolicyConfiguration = z.infer<typeof mmoommLogisticsPolicyConfigurationSchema>

const logisticsShipmentSchema = z.strictObject({
  shipmentId: uuidV7Schema,
  sourceLocationId: uuidV7Schema,
  destinationLocationId: uuidV7Schema,
  cargo: z.array(mmoommLogisticsCargoLineSchema).min(1).max(MAX_MMOOMM_LOGISTICS_CARGO_LINES),
  capacityUnits: positiveQuantitySchema,
  status: z.enum(['reserved', 'in_transit', 'delivered', 'cancelled']),
  reservedAtMs: timestampSchema,
  reservationExpiresAtMs: timestampSchema,
  dispatchedAtMs: timestampSchema.optional(),
  deliveredAtMs: timestampSchema.optional(),
  cancelledAtMs: timestampSchema.optional()
})

export const mmoommLogisticsOperationReceiptSchema = z.strictObject({
  operationId: uuidV7Schema,
  requestFingerprint: z.string().min(1).max(MAX_MMOOMM_LOGISTICS_OPERATION_FINGERPRINT_LENGTH),
  shipmentId: uuidV7Schema,
  revision: timestampSchema.min(1)
})

const isActiveShipment = (shipment: z.infer<typeof logisticsShipmentSchema>): boolean =>
  shipment.status === 'reserved' || shipment.status === 'in_transit'

const storedDispatchTransitDuration = (
  operations: readonly z.infer<typeof mmoommLogisticsOperationReceiptSchema>[],
  shipmentId: string
): number | undefined => {
  for (let index = operations.length - 1; index >= 0; index -= 1) {
    const operation = operations[index]
    if (!operation || operation.shipmentId !== shipmentId) continue
    let fingerprint: unknown
    try {
      fingerprint = JSON.parse(operation.requestFingerprint)
    } catch {
      continue
    }
    if (
      !fingerprint ||
      typeof fingerprint !== 'object' ||
      Array.isArray(fingerprint) ||
      (fingerprint as Record<string, unknown>).type !== 'dispatch' ||
      (fingerprint as Record<string, unknown>).shipmentId !== shipmentId
    ) {
      continue
    }
    const duration = (fingerprint as Record<string, unknown>).transitDurationMs
    return transitDurationSchema.safeParse(duration).success ? (duration as number) : undefined
  }
  return undefined
}

const resourceKey = (itemId: string, unitId: string): string => itemId + '|' + unitId

const addExact = (left: number, right: number): number | null => {
  const total = left + right
  return Number.isSafeInteger(total) && total >= 0 ? total : null
}

const multiplyExact = (left: number, right: number): number | null => {
  const product = left * right
  return Number.isSafeInteger(product) && product >= 0 ? product : null
}

export const mmoommLogisticsStateSchema = z
  .strictObject({
    ownerUserId: userIdSchema,
    sourceLocationId: uuidV7Schema,
    carrierId: uuidV7Schema,
    revision: timestampSchema,
    lastUpdatedAtMs: timestampSchema,
    carrierCapacityUnits: positiveQuantitySchema,
    itemCatalog: z.array(mmoommLogisticsItemDefinitionSchema).max(MAX_MMOOMM_LOGISTICS_CATALOG_ITEMS),
    inventory: z.array(mmoommLogisticsInventoryLineSchema).max(MAX_MMOOMM_LOGISTICS_INVENTORY_ENTRIES),
    shipments: z.array(logisticsShipmentSchema).max(MAX_MMOOMM_LOGISTICS_SHIPMENTS),
    operations: z.array(mmoommLogisticsOperationReceiptSchema).max(MAX_MMOOMM_LOGISTICS_OPERATIONS)
  })
  .superRefine((state, context) => {
    const addIssue = (path: (string | number)[], message: string): void => {
      context.addIssue({ code: 'custom', path, message })
    }
    const catalogByItem = new Map<string, z.infer<typeof mmoommLogisticsItemDefinitionSchema>>()

    state.itemCatalog.forEach((definition, index) => {
      if (catalogByItem.has(definition.itemId)) {
        addIssue(['itemCatalog', index, 'itemId'], 'Item definitions must be unique.')
      }
      catalogByItem.set(definition.itemId, definition)
    })

    const inventoryByItem = new Map<string, z.infer<typeof mmoommLogisticsInventoryLineSchema>>()
    state.inventory.forEach((line, index) => {
      if (inventoryByItem.has(line.itemId)) addIssue(['inventory', index, 'itemId'], 'Inventory items must be unique.')
      inventoryByItem.set(line.itemId, line)
      const definition = catalogByItem.get(line.itemId)
      if (!definition) {
        addIssue(['inventory', index, 'itemId'], 'Inventory items must exist in the catalog.')
      } else if (definition.unitId !== line.unitId) {
        addIssue(['inventory', index, 'unitId'], 'Inventory units must match the item catalog.')
      }
    })

    const shipmentIds = new Set<string>()
    const activeReservations = new Map<string, number>()
    let activeCapacityUnits = 0
    let activeShipmentCount = 0

    state.shipments.forEach((shipment, shipmentIndex) => {
      if (shipmentIds.has(shipment.shipmentId)) {
        addIssue(['shipments', shipmentIndex, 'shipmentId'], 'Shipment IDs must be unique.')
      }
      shipmentIds.add(shipment.shipmentId)

      if (shipment.sourceLocationId !== state.sourceLocationId) {
        addIssue(['shipments', shipmentIndex, 'sourceLocationId'], 'Shipment source must match the logistics state.')
      }
      if (shipment.sourceLocationId === shipment.destinationLocationId) {
        addIssue(['shipments', shipmentIndex, 'destinationLocationId'], 'A shipment needs a different destination.')
      }
      if (
        shipment.reservationExpiresAtMs <= shipment.reservedAtMs ||
        shipment.reservationExpiresAtMs - shipment.reservedAtMs > MAX_MMOOMM_LOGISTICS_RESERVATION_MS
      ) {
        addIssue(['shipments', shipmentIndex, 'reservationExpiresAtMs'], 'Reservation expiry is outside the allowed window.')
      }

      const recordedTransitDurationMs = storedDispatchTransitDuration(state.operations, shipment.shipmentId)
      const deliveryAvailableAtMs =
        shipment.dispatchedAtMs === undefined || recordedTransitDurationMs === undefined
          ? shipment.dispatchedAtMs
          : addExact(shipment.dispatchedAtMs, recordedTransitDurationMs)
      const deliveryDeadlineValid =
        shipment.dispatchedAtMs === undefined || recordedTransitDurationMs === undefined || deliveryAvailableAtMs !== null
      const timeShapeValid =
        deliveryDeadlineValid &&
        ((shipment.status === 'reserved' &&
          shipment.dispatchedAtMs === undefined &&
          shipment.deliveredAtMs === undefined &&
          shipment.cancelledAtMs === undefined) ||
          (shipment.status === 'in_transit' &&
            shipment.dispatchedAtMs !== undefined &&
            shipment.dispatchedAtMs >= shipment.reservedAtMs &&
            shipment.dispatchedAtMs < shipment.reservationExpiresAtMs &&
            shipment.deliveredAtMs === undefined &&
            shipment.cancelledAtMs === undefined) ||
          (shipment.status === 'delivered' &&
            shipment.dispatchedAtMs !== undefined &&
            shipment.dispatchedAtMs >= shipment.reservedAtMs &&
            shipment.dispatchedAtMs < shipment.reservationExpiresAtMs &&
            shipment.deliveredAtMs !== undefined &&
            shipment.deliveredAtMs >= Math.max(shipment.dispatchedAtMs, deliveryAvailableAtMs ?? shipment.dispatchedAtMs) &&
            shipment.cancelledAtMs === undefined) ||
          (shipment.status === 'cancelled' &&
            shipment.deliveredAtMs === undefined &&
            shipment.cancelledAtMs !== undefined &&
            shipment.cancelledAtMs >= (shipment.dispatchedAtMs ?? shipment.reservedAtMs) &&
            (shipment.dispatchedAtMs === undefined ||
              (shipment.dispatchedAtMs >= shipment.reservedAtMs && shipment.dispatchedAtMs < shipment.reservationExpiresAtMs))))
      if (!timeShapeValid) addIssue(['shipments', shipmentIndex], 'Shipment timestamps do not match its status.')

      const cargoItems = new Set<string>()
      let shipmentCapacityUnits = 0
      shipment.cargo.forEach((line, lineIndex) => {
        if (cargoItems.has(line.itemId)) {
          addIssue(['shipments', shipmentIndex, 'cargo', lineIndex, 'itemId'], 'Cargo items must be unique per shipment.')
        }
        cargoItems.add(line.itemId)
        const capacityForLine = multiplyExact(line.quantity, line.capacityUnitsPerUnit)
        const nextCapacity = capacityForLine === null ? null : addExact(shipmentCapacityUnits, capacityForLine)
        if (nextCapacity === null) {
          addIssue(['shipments', shipmentIndex, 'cargo', lineIndex], 'Shipment capacity arithmetic overflowed.')
        } else {
          shipmentCapacityUnits = nextCapacity
        }
      })
      if (shipmentCapacityUnits !== shipment.capacityUnits) {
        addIssue(['shipments', shipmentIndex, 'capacityUnits'], 'Shipment capacity must match its cargo.')
      }

      const eventTimes = [shipment.reservedAtMs, shipment.dispatchedAtMs, shipment.deliveredAtMs, shipment.cancelledAtMs]
      if (eventTimes.some((time) => time !== undefined && time > state.lastUpdatedAtMs)) {
        addIssue(['shipments', shipmentIndex], 'Shipment timestamps cannot exceed the state watermark.')
      }

      if (!isActiveShipment(shipment)) return
      activeShipmentCount += 1
      const nextActiveCapacity = addExact(activeCapacityUnits, shipment.capacityUnits)
      if (nextActiveCapacity === null) {
        addIssue(['shipments', shipmentIndex, 'capacityUnits'], 'Active shipment capacity overflowed.')
      } else {
        activeCapacityUnits = nextActiveCapacity
      }

      shipment.cargo.forEach((line, lineIndex) => {
        const key = resourceKey(line.itemId, line.unitId)
        const reservedQuantity = activeReservations.get(key) ?? 0
        const nextReservedQuantity = addExact(reservedQuantity, line.quantity)
        if (nextReservedQuantity === null) {
          addIssue(['shipments', shipmentIndex, 'cargo', lineIndex, 'quantity'], 'Reserved cargo quantity overflowed.')
        } else {
          activeReservations.set(key, nextReservedQuantity)
        }
        const definition = catalogByItem.get(line.itemId)
        if (definition && definition.unitId !== line.unitId) {
          addIssue(['shipments', shipmentIndex, 'cargo', lineIndex, 'unitId'], 'Reserved cargo units must match the catalog.')
        }
        if (definition && isActiveShipment(shipment) && definition.capacityUnitsPerUnit !== line.capacityUnitsPerUnit) {
          addIssue(
            ['shipments', shipmentIndex, 'cargo', lineIndex, 'capacityUnitsPerUnit'],
            'Active reservation capacity must match the current item catalog.'
          )
        }
      })
    })

    if (activeShipmentCount > MAX_MMOOMM_LOGISTICS_ACTIVE_SHIPMENTS) {
      addIssue(['shipments'], 'Active shipment limit exceeded.')
    }
    if (activeCapacityUnits > state.carrierCapacityUnits) {
      addIssue(['shipments'], 'Active shipment reservations exceed carrier capacity.')
    }
    for (const [key, reservedQuantity] of activeReservations) {
      const separatorIndex = key.indexOf('|')
      const itemId = key.slice(0, separatorIndex)
      const unitId = key.slice(separatorIndex + 1)
      const inventoryLine = inventoryByItem.get(itemId)
      if (!inventoryLine || inventoryLine.unitId !== unitId || reservedQuantity > inventoryLine.quantity) {
        addIssue(['shipments'], 'Active reservations exceed available source inventory.')
      }
    }

    const operationIds = new Set<string>()
    const operationRevisions = new Set<number>()
    state.operations.forEach((operation, index) => {
      if (operationIds.has(operation.operationId)) {
        addIssue(['operations', index, 'operationId'], 'Operation IDs must be unique.')
      }
      if (operationRevisions.has(operation.revision) || operation.revision > state.revision) {
        addIssue(['operations', index, 'revision'], 'Operation revisions must be unique and no newer than the state.')
      }
      if (!shipmentIds.has(operation.shipmentId)) {
        addIssue(['operations', index, 'shipmentId'], 'Operation receipts must reference a retained shipment.')
      }
      try {
        const fingerprint = JSON.parse(operation.requestFingerprint) as unknown
        if (
          fingerprint &&
          typeof fingerprint === 'object' &&
          !Array.isArray(fingerprint) &&
          (fingerprint as Record<string, unknown>).type === 'dispatch' &&
          (fingerprint as Record<string, unknown>).shipmentId === operation.shipmentId &&
          (fingerprint as Record<string, unknown>).transitDurationMs !== undefined &&
          !transitDurationSchema.safeParse((fingerprint as Record<string, unknown>).transitDurationMs).success
        ) {
          addIssue(['operations', index, 'requestFingerprint'], 'Recorded transit duration is invalid.')
        }
      } catch {
        // Historical operation fingerprints are opaque; malformed JSON is not used as a transit deadline.
      }
      operationIds.add(operation.operationId)
      operationRevisions.add(operation.revision)
    })
  })

export const mmoommLogisticsSnapshotSchema = z.strictObject({
  ownerUserId: userIdSchema,
  sourceLocationId: uuidV7Schema,
  carrierId: uuidV7Schema,
  revision: timestampSchema.optional(),
  lastUpdatedAtMs: timestampSchema.optional(),
  carrierCapacityUnits: positiveQuantitySchema,
  itemCatalog: z.array(mmoommLogisticsItemDefinitionSchema).max(MAX_MMOOMM_LOGISTICS_CATALOG_ITEMS),
  inventory: z.array(logisticsSnapshotInventoryLineSchema).max(MAX_MMOOMM_LOGISTICS_INVENTORY_ENTRIES),
  shipments: z.array(logisticsShipmentSchema).max(MAX_MMOOMM_LOGISTICS_SHIPMENTS).optional(),
  operations: z.array(mmoommLogisticsOperationReceiptSchema).max(MAX_MMOOMM_LOGISTICS_OPERATIONS).optional()
})

const commandBaseShape = {
  operationId: uuidV7Schema,
  actorUserId: userIdSchema,
  carrierId: uuidV7Schema,
  expectedRevision: timestampSchema,
  nowMs: timestampSchema
}

const commandCargoLineSchema = z.strictObject({
  itemId: identifierSchema,
  unitId: identifierSchema,
  quantity: positiveQuantitySchema
})

export const mmoommLogisticsCommandSchema = z.discriminatedUnion('type', [
  z.strictObject({
    ...commandBaseShape,
    type: z.literal('reserve'),
    shipmentId: uuidV7Schema,
    destinationLocationId: uuidV7Schema,
    cargo: z.array(commandCargoLineSchema).min(1).max(MAX_MMOOMM_LOGISTICS_CARGO_LINES)
  }),
  z.strictObject({ ...commandBaseShape, type: z.literal('dispatch'), shipmentId: uuidV7Schema }),
  z.strictObject({ ...commandBaseShape, type: z.literal('deliver'), shipmentId: uuidV7Schema }),
  z.strictObject({ ...commandBaseShape, type: z.literal('cancel'), shipmentId: uuidV7Schema })
])

export type MmoommLogisticsItemDefinition = z.infer<typeof mmoommLogisticsItemDefinitionSchema>
export type MmoommLogisticsInventoryLine = z.infer<typeof mmoommLogisticsInventoryLineSchema>
export type MmoommLogisticsCargoLine = z.infer<typeof mmoommLogisticsCargoLineSchema>
export type MmoommLogisticsShipment = z.infer<typeof logisticsShipmentSchema>
export type MmoommLogisticsOperationReceipt = z.infer<typeof mmoommLogisticsOperationReceiptSchema>
export type MmoommLogisticsSnapshot = z.input<typeof mmoommLogisticsSnapshotSchema>
export type MmoommLogisticsState = z.infer<typeof mmoommLogisticsStateSchema>
export type MmoommLogisticsCommand = z.infer<typeof mmoommLogisticsCommandSchema>

export type MmoommLogisticsFailureCode =
  | 'INVALID_STATE'
  | 'INVALID_SNAPSHOT'
  | 'STATE_TOO_LARGE'
  | 'INVALID_COMMAND'
  | 'INVALID_POLICY_CONFIGURATION'
  | 'INVALID_TIMESTAMP'
  | 'OWNER_MISMATCH'
  | 'CARRIER_SCOPE_MISMATCH'
  | 'SAME_LOCATION'
  | 'ITEM_NOT_FOUND'
  | 'UNIT_MISMATCH'
  | 'DUPLICATE_CARGO_LINE'
  | 'INSUFFICIENT_STOCK'
  | 'CAPACITY_EXCEEDED'
  | 'ACTIVE_SHIPMENT_LIMIT_REACHED'
  | 'SHIPMENT_LIMIT_REACHED'
  | 'SHIPMENT_NOT_FOUND'
  | 'SHIPMENT_ID_CONFLICT'
  | 'INVALID_TRANSITION'
  | 'TRANSIT_NOT_COMPLETE'
  | 'RESERVATION_EXPIRED'
  | 'TIMESTAMP_OUT_OF_ORDER'
  | 'TIMESTAMP_OVERFLOW'
  | 'OPERATION_ID_CONFLICT'
  | 'STALE_REVISION'
  | 'REVISION_EXHAUSTED'
  | 'OPERATION_LOG_FULL'
  | 'QUANTITY_OVERFLOW'

export type MmoommLogisticsShipmentIntent = Readonly<{
  operationId: string
  shipmentId: string
  occurredAtMs: number
  ownerUserId: string
  carrierId: string
  sourceLocationId: string
  destinationLocationId: string
  cargo: readonly MmoommLogisticsCargoLine[]
  capacityUnits: number
}>

/** Apply all returned host commands atomically; operationId is the external-action idempotency key. */
export type MmoommLogisticsHostCommand =
  | Readonly<{
      type: 'compare_and_set_logistics_state'
      expectedRevision: number
      nextState: MmoommLogisticsState
    }>
  | (MmoommLogisticsShipmentIntent & Readonly<{ type: 'dispatch_logistics_shipment' }>)
  | (MmoommLogisticsShipmentIntent & Readonly<{ type: 'deliver_logistics_shipment' }>)
  | (MmoommLogisticsShipmentIntent & Readonly<{ type: 'cancel_logistics_shipment' }>)

export type MmoommLogisticsCreateResult =
  | Readonly<{ ok: true; state: MmoommLogisticsState }>
  | Readonly<{ ok: false; code: Extract<MmoommLogisticsFailureCode, 'INVALID_SNAPSHOT' | 'STATE_TOO_LARGE'> }>

export type MmoommLogisticsTransitionResult =
  | Readonly<{
      ok: true
      state: MmoommLogisticsState
      shipment: MmoommLogisticsShipment
      changed: boolean
      replayed: boolean
      hostCommands: readonly MmoommLogisticsHostCommand[]
    }>
  | Readonly<{ ok: false; code: MmoommLogisticsFailureCode; hostCommands: readonly [] }>

type ParsedCommand = z.infer<typeof mmoommLogisticsCommandSchema>
type StateUpdates = Partial<Pick<MmoommLogisticsState, 'inventory' | 'shipments'>>

const EMPTY_HOST_COMMANDS = Object.freeze([]) as readonly []

const compareText = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0)
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

const compareCargo = (
  left: Pick<MmoommLogisticsCargoLine, 'itemId' | 'unitId'>,
  right: Pick<MmoommLogisticsCargoLine, 'itemId' | 'unitId'>
): number => compareText(resourceKey(left.itemId, left.unitId), resourceKey(right.itemId, right.unitId))

const freezeShipment = (shipment: MmoommLogisticsShipment): MmoommLogisticsShipment =>
  Object.freeze({
    ...shipment,
    cargo: Object.freeze(shipment.cargo.map((line) => Object.freeze({ ...line })).sort(compareCargo))
  }) as unknown as MmoommLogisticsShipment

const freezeState = (state: MmoommLogisticsState): MmoommLogisticsState =>
  Object.freeze({
    ...state,
    itemCatalog: Object.freeze(
      state.itemCatalog.map((definition) => Object.freeze({ ...definition })).sort((left, right) => compareText(left.itemId, right.itemId))
    ),
    inventory: Object.freeze(state.inventory.map((line) => Object.freeze({ ...line })).sort((left, right) => compareCargo(left, right))),
    shipments: Object.freeze(state.shipments.map(freezeShipment).sort((left, right) => compareText(left.shipmentId, right.shipmentId))),
    operations: Object.freeze(
      state.operations
        .map((operation) => Object.freeze({ ...operation }))
        .sort((left, right) => left.revision - right.revision || compareText(left.operationId, right.operationId))
    )
  }) as unknown as MmoommLogisticsState

const serializedStateLength = (state: MmoommLogisticsState): number => (JSON.stringify(state) ?? '').length

const failure = (code: MmoommLogisticsFailureCode): MmoommLogisticsTransitionResult =>
  Object.freeze({ ok: false, code, hostCommands: EMPTY_HOST_COMMANDS })

const failedCreate = (code: 'INVALID_SNAPSHOT' | 'STATE_TOO_LARGE'): MmoommLogisticsCreateResult => Object.freeze({ ok: false, code })

const success = (
  state: MmoommLogisticsState,
  shipment: MmoommLogisticsShipment,
  changed: boolean,
  replayed: boolean,
  hostCommands: readonly MmoommLogisticsHostCommand[]
): MmoommLogisticsTransitionResult => Object.freeze({ ok: true, state, shipment, changed, replayed, hostCommands })

const maxShipmentEventTime = (shipments: readonly MmoommLogisticsShipment[]): number =>
  shipments.reduce((latest, shipment) => {
    const times = [shipment.reservedAtMs, shipment.dispatchedAtMs ?? 0, shipment.deliveredAtMs ?? 0, shipment.cancelledAtMs ?? 0]
    return Math.max(latest, ...times)
  }, 0)

const maxOperationRevision = (operations: readonly MmoommLogisticsOperationReceipt[]): number =>
  operations.reduce((latest, operation) => Math.max(latest, operation.revision), 0)

/** Creates a detached immutable logistics snapshot; it performs no persistence or transport work. */
export const createMmoommLogisticsState = (input: MmoommLogisticsSnapshot): MmoommLogisticsCreateResult => {
  const parsed = mmoommLogisticsSnapshotSchema.safeParse(input)
  if (!parsed.success) return failedCreate('INVALID_SNAPSHOT')
  const shipments = parsed.data.shipments ?? []
  const operations = parsed.data.operations ?? []
  const candidate = {
    ownerUserId: parsed.data.ownerUserId,
    sourceLocationId: parsed.data.sourceLocationId,
    carrierId: parsed.data.carrierId,
    revision: parsed.data.revision ?? maxOperationRevision(operations),
    lastUpdatedAtMs: parsed.data.lastUpdatedAtMs ?? maxShipmentEventTime(shipments),
    carrierCapacityUnits: parsed.data.carrierCapacityUnits,
    itemCatalog: parsed.data.itemCatalog,
    inventory: parsed.data.inventory.filter((line) => line.quantity > 0),
    shipments,
    operations
  }
  const validated = mmoommLogisticsStateSchema.safeParse(candidate)
  if (!validated.success) return failedCreate('INVALID_SNAPSHOT')
  const state = freezeState(validated.data)
  if (serializedStateLength(state) > MAX_MMOOMM_LOGISTICS_STATE_CHARACTERS) return failedCreate('STATE_TOO_LARGE')
  return Object.freeze({ ok: true, state })
}

const canonicalCargo = (cargo: readonly z.infer<typeof commandCargoLineSchema>[]) =>
  [...cargo].map((line) => ({ itemId: line.itemId, unitId: line.unitId, quantity: line.quantity })).sort(compareCargo)

const commandFingerprint = (command: ParsedCommand, transitDurationMs?: number): string =>
  JSON.stringify({
    type: command.type,
    operationId: command.operationId,
    actorUserId: command.actorUserId,
    carrierId: command.carrierId,
    expectedRevision: command.expectedRevision,
    nowMs: command.nowMs,
    shipmentId: command.shipmentId,
    ...(command.type === 'reserve' ? { destinationLocationId: command.destinationLocationId, cargo: canonicalCargo(command.cargo) } : {}),
    ...(command.type === 'dispatch' && transitDurationMs !== undefined ? { transitDurationMs } : {})
  })

const activeReservedQuantities = (shipments: readonly MmoommLogisticsShipment[]): Map<string, number> => {
  const reserved = new Map<string, number>()
  for (const shipment of shipments) {
    if (!isActiveShipment(shipment)) continue
    for (const line of shipment.cargo) {
      const key = resourceKey(line.itemId, line.unitId)
      reserved.set(key, (reserved.get(key) ?? 0) + line.quantity)
    }
  }
  return reserved
}

const activeCapacity = (shipments: readonly MmoommLogisticsShipment[]): number =>
  shipments.reduce((total, shipment) => total + (isActiveShipment(shipment) ? shipment.capacityUnits : 0), 0)

const intentForShipment = (
  type: 'dispatch_logistics_shipment' | 'deliver_logistics_shipment' | 'cancel_logistics_shipment',
  command: ParsedCommand,
  state: MmoommLogisticsState,
  shipment: MmoommLogisticsShipment
): MmoommLogisticsHostCommand =>
  Object.freeze({
    type,
    operationId: command.operationId,
    shipmentId: shipment.shipmentId,
    occurredAtMs: command.nowMs,
    ownerUserId: state.ownerUserId,
    carrierId: state.carrierId,
    sourceLocationId: shipment.sourceLocationId,
    destinationLocationId: shipment.destinationLocationId,
    cargo: shipment.cargo,
    capacityUnits: shipment.capacityUnits
  })

const commitTransition = (
  current: MmoommLogisticsState,
  command: ParsedCommand,
  fingerprint: string,
  shipmentId: string,
  updates: StateUpdates,
  additionalIntents: readonly MmoommLogisticsHostCommand[] = []
): MmoommLogisticsTransitionResult => {
  if (current.revision >= MAX_SAFE_INTEGER) return failure('REVISION_EXHAUSTED')
  if (current.operations.length >= MAX_MMOOMM_LOGISTICS_OPERATIONS) return failure('OPERATION_LOG_FULL')

  const nextRevision = current.revision + 1
  const receipt: MmoommLogisticsOperationReceipt = Object.freeze({
    operationId: command.operationId,
    requestFingerprint: fingerprint,
    shipmentId,
    revision: nextRevision
  })
  const nextState = freezeState({
    ...current,
    ...updates,
    revision: nextRevision,
    lastUpdatedAtMs: command.nowMs,
    operations: [...current.operations, receipt]
  })
  if (!mmoommLogisticsStateSchema.safeParse(nextState).success) return failure('INVALID_STATE')
  if (serializedStateLength(nextState) > MAX_MMOOMM_LOGISTICS_STATE_CHARACTERS) return failure('STATE_TOO_LARGE')
  const shipment = nextState.shipments.find((candidate) => candidate.shipmentId === shipmentId)
  if (!shipment) return failure('INVALID_STATE')

  const hostCommands: MmoommLogisticsHostCommand[] = [
    ...additionalIntents,
    Object.freeze({
      type: 'compare_and_set_logistics_state' as const,
      expectedRevision: current.revision,
      nextState
    })
  ]
  return success(nextState, shipment, true, false, Object.freeze(hostCommands))
}

const reserveShipment = (
  current: MmoommLogisticsState,
  command: Extract<ParsedCommand, { type: 'reserve' }>,
  fingerprint: string
): MmoommLogisticsTransitionResult => {
  if (command.destinationLocationId === current.sourceLocationId) return failure('SAME_LOCATION')
  if (current.shipments.some((shipment) => shipment.shipmentId === command.shipmentId)) {
    return failure('SHIPMENT_ID_CONFLICT')
  }
  if (current.shipments.length >= MAX_MMOOMM_LOGISTICS_SHIPMENTS) return failure('SHIPMENT_LIMIT_REACHED')
  const activeCount = current.shipments.filter(isActiveShipment).length
  if (activeCount >= MAX_MMOOMM_LOGISTICS_ACTIVE_SHIPMENTS) return failure('ACTIVE_SHIPMENT_LIMIT_REACHED')

  const catalogByItem = new Map(current.itemCatalog.map((definition) => [definition.itemId, definition]))
  const inventoryByKey = new Map(current.inventory.map((line) => [resourceKey(line.itemId, line.unitId), line.quantity]))
  const reserved = activeReservedQuantities(current.shipments)
  const seenItems = new Set<string>()
  const cargo: MmoommLogisticsCargoLine[] = []
  let capacityUnits = 0

  for (const requestedLine of command.cargo) {
    if (seenItems.has(requestedLine.itemId)) return failure('DUPLICATE_CARGO_LINE')
    seenItems.add(requestedLine.itemId)
    const definition = catalogByItem.get(requestedLine.itemId)
    if (!definition) return failure('ITEM_NOT_FOUND')
    if (definition.unitId !== requestedLine.unitId) return failure('UNIT_MISMATCH')

    const key = resourceKey(requestedLine.itemId, requestedLine.unitId)
    const available = (inventoryByKey.get(key) ?? 0) - (reserved.get(key) ?? 0)
    if (requestedLine.quantity > available) return failure('INSUFFICIENT_STOCK')

    const lineCapacity = multiplyExact(requestedLine.quantity, definition.capacityUnitsPerUnit)
    const nextCapacity = lineCapacity === null ? null : addExact(capacityUnits, lineCapacity)
    if (nextCapacity === null || nextCapacity > MAX_MMOOMM_LOGISTICS_QUANTITY) return failure('QUANTITY_OVERFLOW')
    capacityUnits = nextCapacity
    cargo.push({
      itemId: requestedLine.itemId,
      unitId: requestedLine.unitId,
      quantity: requestedLine.quantity,
      capacityUnitsPerUnit: definition.capacityUnitsPerUnit
    })
  }

  if (activeCapacity(current.shipments) + capacityUnits > current.carrierCapacityUnits) {
    return failure('CAPACITY_EXCEEDED')
  }
  const reservationExpiresAtMs = command.nowMs + MAX_MMOOMM_LOGISTICS_RESERVATION_MS
  if (!Number.isSafeInteger(reservationExpiresAtMs)) return failure('TIMESTAMP_OVERFLOW')
  const shipment: MmoommLogisticsShipment = freezeShipment({
    shipmentId: command.shipmentId,
    sourceLocationId: current.sourceLocationId,
    destinationLocationId: command.destinationLocationId,
    cargo,
    capacityUnits,
    status: 'reserved',
    reservedAtMs: command.nowMs,
    reservationExpiresAtMs
  })
  return commitTransition(current, command, fingerprint, shipment.shipmentId, { shipments: [...current.shipments, shipment] })
}

const updateInventoryForDelivery = (
  inventory: readonly MmoommLogisticsInventoryLine[],
  cargo: readonly MmoommLogisticsCargoLine[]
): MmoommLogisticsInventoryLine[] | null => {
  const quantities = new Map(inventory.map((line) => [resourceKey(line.itemId, line.unitId), line.quantity]))
  for (const line of cargo) {
    const key = resourceKey(line.itemId, line.unitId)
    const available = quantities.get(key) ?? 0
    if (available < line.quantity) return null
    const remaining = available - line.quantity
    if (remaining === 0) quantities.delete(key)
    else quantities.set(key, remaining)
  }
  const lines: MmoommLogisticsInventoryLine[] = []
  for (const [key, quantity] of quantities) {
    const separatorIndex = key.indexOf('|')
    lines.push({
      itemId: key.slice(0, separatorIndex),
      unitId: key.slice(separatorIndex + 1),
      quantity
    })
  }
  return lines
}

/** Applies one deterministic logistics transition and returns host intents without performing I/O. */
export const transitionMmoommLogisticsShipment = (
  inputState: MmoommLogisticsState,
  inputCommand: MmoommLogisticsCommand,
  inputPolicyConfiguration: unknown = { transitDurationMs: DEFAULT_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS }
): MmoommLogisticsTransitionResult => {
  const parsedState = mmoommLogisticsStateSchema.safeParse(inputState)
  if (!parsedState.success) return failure('INVALID_STATE')
  const current = freezeState(parsedState.data)
  if (serializedStateLength(current) > MAX_MMOOMM_LOGISTICS_STATE_CHARACTERS) return failure('STATE_TOO_LARGE')

  if (isRecord(inputCommand) && !timestampSchema.safeParse(inputCommand.nowMs).success) {
    return failure('INVALID_TIMESTAMP')
  }
  const parsedCommand = mmoommLogisticsCommandSchema.safeParse(inputCommand)
  if (!parsedCommand.success) return failure('INVALID_COMMAND')
  const command = parsedCommand.data
  const parsedPolicyConfiguration = mmoommLogisticsPolicyConfigurationSchema.safeParse(inputPolicyConfiguration)
  const transitDurationMs = parsedPolicyConfiguration.success ? parsedPolicyConfiguration.data.transitDurationMs : undefined

  if (command.actorUserId !== current.ownerUserId) return failure('OWNER_MISMATCH')
  if (command.carrierId !== current.carrierId) return failure('CARRIER_SCOPE_MISMATCH')

  const previousOperation = current.operations.find((operation) => operation.operationId === command.operationId)
  const fingerprintTransitDurationMs =
    command.type !== 'dispatch'
      ? undefined
      : previousOperation
      ? storedDispatchTransitDuration(current.operations, command.shipmentId)
      : transitDurationMs
  const fingerprint = commandFingerprint(command, fingerprintTransitDurationMs)
  if (previousOperation) {
    if (previousOperation.requestFingerprint !== fingerprint || previousOperation.shipmentId !== command.shipmentId) {
      return failure('OPERATION_ID_CONFLICT')
    }
    const shipment = current.shipments.find((candidate) => candidate.shipmentId === previousOperation.shipmentId)
    if (!shipment) return failure('INVALID_STATE')
    return success(current, shipment, false, true, EMPTY_HOST_COMMANDS)
  }

  if (fingerprint.length > MAX_MMOOMM_LOGISTICS_OPERATION_FINGERPRINT_LENGTH) return failure('INVALID_COMMAND')
  if (command.expectedRevision !== current.revision) return failure('STALE_REVISION')
  if (command.nowMs < current.lastUpdatedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
  if (current.operations.length >= MAX_MMOOMM_LOGISTICS_OPERATIONS) return failure('OPERATION_LOG_FULL')

  if (command.type === 'reserve') return reserveShipment(current, command, fingerprint)

  const shipment = current.shipments.find((candidate) => candidate.shipmentId === command.shipmentId)
  if (!shipment) return failure('SHIPMENT_NOT_FOUND')

  if (command.type === 'dispatch') {
    if (shipment.status !== 'reserved') return failure('INVALID_TRANSITION')
    if (command.nowMs < shipment.reservedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
    if (command.nowMs >= shipment.reservationExpiresAtMs) return failure('RESERVATION_EXPIRED')
    if (transitDurationMs === undefined) return failure('INVALID_POLICY_CONFIGURATION')
    if (addExact(command.nowMs, transitDurationMs) === null) return failure('TIMESTAMP_OVERFLOW')
    const dispatched: MmoommLogisticsShipment = freezeShipment({
      ...shipment,
      status: 'in_transit',
      dispatchedAtMs: command.nowMs
    })
    return commitTransition(
      current,
      command,
      fingerprint,
      shipment.shipmentId,
      { shipments: current.shipments.map((item) => (item.shipmentId === shipment.shipmentId ? dispatched : item)) },
      [intentForShipment('dispatch_logistics_shipment', command, current, dispatched)]
    )
  }

  if (command.type === 'deliver') {
    if (shipment.status !== 'in_transit' || shipment.dispatchedAtMs === undefined) return failure('INVALID_TRANSITION')
    if (command.nowMs < shipment.dispatchedAtMs) return failure('TIMESTAMP_OUT_OF_ORDER')
    const effectiveTransitDurationMs = storedDispatchTransitDuration(current.operations, shipment.shipmentId) ?? transitDurationMs
    if (effectiveTransitDurationMs === undefined) return failure('INVALID_POLICY_CONFIGURATION')
    const deliveryAvailableAtMs = addExact(shipment.dispatchedAtMs, effectiveTransitDurationMs)
    if (deliveryAvailableAtMs === null) return failure('TIMESTAMP_OVERFLOW')
    if (command.nowMs < deliveryAvailableAtMs) return failure('TRANSIT_NOT_COMPLETE')
    const inventory = updateInventoryForDelivery(current.inventory, shipment.cargo)
    if (!inventory) return failure('INSUFFICIENT_STOCK')
    const delivered: MmoommLogisticsShipment = freezeShipment({
      ...shipment,
      status: 'delivered',
      deliveredAtMs: command.nowMs
    })
    return commitTransition(
      current,
      command,
      fingerprint,
      shipment.shipmentId,
      {
        inventory,
        shipments: current.shipments.map((item) => (item.shipmentId === shipment.shipmentId ? delivered : item))
      },
      [intentForShipment('deliver_logistics_shipment', command, current, delivered)]
    )
  }

  if (shipment.status !== 'reserved' && shipment.status !== 'in_transit') return failure('INVALID_TRANSITION')
  const earliestCancelTime = shipment.dispatchedAtMs ?? shipment.reservedAtMs
  if (command.nowMs < earliestCancelTime) return failure('TIMESTAMP_OUT_OF_ORDER')
  const cancelled: MmoommLogisticsShipment = freezeShipment({
    ...shipment,
    status: 'cancelled',
    cancelledAtMs: command.nowMs
  })
  const cancellationIntents =
    shipment.status === 'in_transit' ? [intentForShipment('cancel_logistics_shipment', command, current, cancelled)] : []
  return commitTransition(
    current,
    command,
    fingerprint,
    shipment.shipmentId,
    { shipments: current.shipments.map((item) => (item.shipmentId === shipment.shipmentId ? cancelled : item)) },
    cancellationIntents
  )
}
