import { describe, expect, it } from 'vitest'
import {
  MAX_MMOOMM_LOGISTICS_OPERATIONS,
  MAX_MMOOMM_LOGISTICS_RESERVATION_MS,
  MAX_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS,
  MIN_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS,
  createMmoommLogisticsState,
  mmoommLogisticsStateSchema,
  transitionMmoommLogisticsShipment,
  type MmoommLogisticsCommand,
  type MmoommLogisticsSnapshot,
  type MmoommLogisticsState
} from '../index'

const uuidV7 = (suffix: number): string => '019f47f2-5c42-7c9a-8f11-' + suffix.toString(16).padStart(12, '0')

const ownerUserId = '550e8400-e29b-41d4-a716-44665544000d'
const sourceLocationId = uuidV7(2)
const carrierId = uuidV7(3)
const destinationLocationId = uuidV7(4)

const makeSnapshot = (overrides: Partial<MmoommLogisticsSnapshot> = {}): MmoommLogisticsSnapshot => ({
  ownerUserId,
  sourceLocationId,
  carrierId,
  lastUpdatedAtMs: 100,
  carrierCapacityUnits: 10,
  itemCatalog: [
    { itemId: 'ore', unitId: 'kg', capacityUnitsPerUnit: 2 },
    { itemId: 'alloy', unitId: 'kg', capacityUnitsPerUnit: 1 }
  ],
  inventory: [
    { itemId: 'ore', unitId: 'kg', quantity: 20 },
    { itemId: 'alloy', unitId: 'kg', quantity: 5 }
  ],
  ...overrides
})

const makeState = (overrides: Partial<MmoommLogisticsSnapshot> = {}): MmoommLogisticsState => {
  const result = createMmoommLogisticsState(makeSnapshot(overrides))
  if (!result.ok) throw new Error('Expected a valid logistics snapshot, received ' + result.code)
  return result.state
}

const successful = (result: ReturnType<typeof transitionMmoommLogisticsShipment>) => {
  if (!result.ok) throw new Error('Expected a successful logistics transition, received ' + result.code)
  return result
}

const reserveCommand = (
  state: MmoommLogisticsState,
  shipmentId: string,
  operationId: string,
  cargo: Array<{ itemId: string; unitId: string; quantity: number }> = [{ itemId: 'ore', unitId: 'kg', quantity: 3 }],
  nowMs = state.lastUpdatedAtMs
): Extract<MmoommLogisticsCommand, { type: 'reserve' }> => ({
  type: 'reserve',
  operationId,
  actorUserId: ownerUserId,
  carrierId,
  expectedRevision: state.revision,
  nowMs,
  shipmentId,
  destinationLocationId,
  cargo
})

const shipmentCommand = <T extends 'dispatch' | 'deliver' | 'cancel'>(
  state: MmoommLogisticsState,
  type: T,
  shipmentId: string,
  operationId: string,
  nowMs: number
): Extract<MmoommLogisticsCommand, { type: T }> =>
  ({
    type,
    operationId,
    actorUserId: ownerUserId,
    carrierId,
    expectedRevision: state.revision,
    nowMs,
    shipmentId
  } as Extract<MmoommLogisticsCommand, { type: T }>)

describe('MMOOMM logistics policy', () => {
  it('creates a normalized, immutable strict snapshot and requires UUID v7 scope IDs', () => {
    const state = makeState({
      inventory: [
        { itemId: 'ore', unitId: 'kg', quantity: 0 },
        { itemId: 'alloy', unitId: 'kg', quantity: 5 },
        { itemId: 'ore', unitId: 'kg', quantity: 20 }
      ]
    })

    expect(state.inventory.map((line) => line.itemId)).toEqual(['alloy', 'ore'])
    expect(Object.isFrozen(state)).toBe(true)
    expect(Object.isFrozen(state.inventory)).toBe(true)
    expect(mmoommLogisticsStateSchema.safeParse({ ...state, unexpected: true }).success).toBe(false)
    expect(createMmoommLogisticsState(makeSnapshot({ carrierId: 'not-a-v7-uuid' }))).toMatchObject({ ok: false, code: 'INVALID_SNAPSHOT' })
  })

  it('reserves source stock and computed carrier capacity without mutating inventory', () => {
    const initial = makeState()
    const command = reserveCommand(initial, uuidV7(10), uuidV7(20), [
      { itemId: 'alloy', unitId: 'kg', quantity: 2 },
      { itemId: 'ore', unitId: 'kg', quantity: 3 }
    ])
    const reserved = successful(transitionMmoommLogisticsShipment(initial, command))

    expect(reserved.shipment).toMatchObject({ status: 'reserved', capacityUnits: 8 })
    expect(reserved.shipment.cargo.map((line) => line.itemId)).toEqual(['alloy', 'ore'])
    expect(reserved.state.inventory).toEqual(initial.inventory)
    expect(reserved.hostCommands).toMatchObject([
      { type: 'compare_and_set_logistics_state', expectedRevision: 0, nextState: { revision: 1 } }
    ])

    expect(
      transitionMmoommLogisticsShipment(
        reserved.state,
        reserveCommand(reserved.state, uuidV7(11), uuidV7(21), [{ itemId: 'ore', unitId: 'kg', quantity: 2 }])
      )
    ).toMatchObject({ ok: false, code: 'CAPACITY_EXCEEDED', hostCommands: [] })
    expect(
      transitionMmoommLogisticsShipment(
        reserved.state,
        reserveCommand(reserved.state, uuidV7(12), uuidV7(22), [{ itemId: 'ore', unitId: 'kg', quantity: 18 }])
      )
    ).toMatchObject({ ok: false, code: 'INSUFFICIENT_STOCK', hostCommands: [] })

    expect(
      transitionMmoommLogisticsShipment(reserved.state, {
        ...command,
        cargo: [...command.cargo].reverse()
      })
    ).toMatchObject({ ok: true, changed: false, replayed: true, hostCommands: [] })
  })

  it('dispatches and delivers once, debits inventory, and replays without repeating host intents', () => {
    const initial = makeState()
    const shipmentId = uuidV7(30)
    const reserved = successful(transitionMmoommLogisticsShipment(initial, reserveCommand(initial, shipmentId, uuidV7(40))))
    const dispatchCommand = shipmentCommand(reserved.state, 'dispatch', shipmentId, uuidV7(41), 101)
    const policyConfiguration = { transitDurationMs: 5_000 }
    const dispatched = successful(transitionMmoommLogisticsShipment(reserved.state, dispatchCommand, policyConfiguration))

    expect(dispatched.shipment).toMatchObject({ status: 'in_transit', dispatchedAtMs: 101 })
    expect(dispatched.shipment).not.toHaveProperty('deliveryAvailableAtMs')
    expect(JSON.parse(dispatched.state.operations[1]!.requestFingerprint)).toMatchObject({
      type: 'dispatch',
      shipmentId,
      transitDurationMs: 5_000
    })
    expect(dispatched.hostCommands.map((intent) => intent.type)).toEqual(['dispatch_logistics_shipment', 'compare_and_set_logistics_state'])

    const earlyDeliveryCommand = shipmentCommand(dispatched.state, 'deliver', shipmentId, uuidV7(42), 5_100)
    expect(transitionMmoommLogisticsShipment(dispatched.state, earlyDeliveryCommand, policyConfiguration)).toMatchObject({
      ok: false,
      code: 'TRANSIT_NOT_COMPLETE',
      hostCommands: []
    })
    expect(dispatched.state.revision).toBe(2)

    const deliveryCommand = shipmentCommand(dispatched.state, 'deliver', shipmentId, uuidV7(43), 5_101)
    const delivered = successful(transitionMmoommLogisticsShipment(dispatched.state, deliveryCommand, { transitDurationMs: 10_000 }))
    expect(delivered.shipment).toMatchObject({ status: 'delivered', deliveredAtMs: 5_101 })
    expect(delivered.shipment).not.toHaveProperty('deliveryAvailableAtMs')
    expect(delivered.state.inventory).toEqual([
      { itemId: 'alloy', unitId: 'kg', quantity: 5 },
      { itemId: 'ore', unitId: 'kg', quantity: 17 }
    ])
    expect(delivered.hostCommands[0]).toMatchObject({
      type: 'deliver_logistics_shipment',
      operationId: deliveryCommand.operationId,
      shipmentId,
      occurredAtMs: 5_101,
      sourceLocationId,
      destinationLocationId,
      cargo: [{ itemId: 'ore', unitId: 'kg', quantity: 3, capacityUnitsPerUnit: 2 }]
    })

    expect(transitionMmoommLogisticsShipment(delivered.state, deliveryCommand, policyConfiguration)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      hostCommands: []
    })
    expect(
      transitionMmoommLogisticsShipment(
        delivered.state,
        shipmentCommand(delivered.state, 'deliver', shipmentId, uuidV7(44), 5_102),
        policyConfiguration
      )
    ).toMatchObject({ ok: false, code: 'INVALID_TRANSITION', hostCommands: [] })
    expect(transitionMmoommLogisticsShipment(delivered.state, { ...deliveryCommand, nowMs: 5_102 }, policyConfiguration)).toMatchObject({
      ok: false,
      code: 'OPERATION_ID_CONFLICT',
      hostCommands: []
    })

    const legacyTransitState = mmoommLogisticsStateSchema.parse({
      ...dispatched.state,
      operations: dispatched.state.operations.map((operation) => {
        const fingerprint = JSON.parse(operation.requestFingerprint) as Record<string, unknown>
        if (fingerprint.type !== 'dispatch') return operation
        delete fingerprint.transitDurationMs
        return { ...operation, requestFingerprint: JSON.stringify(fingerprint) }
      })
    })
    expect(
      transitionMmoommLogisticsShipment(
        legacyTransitState,
        shipmentCommand(legacyTransitState, 'deliver', shipmentId, uuidV7(45), 5_100),
        policyConfiguration
      )
    ).toMatchObject({ ok: false, code: 'TRANSIT_NOT_COMPLETE', hostCommands: [] })
    const legacyDelivered = successful(
      transitionMmoommLogisticsShipment(
        legacyTransitState,
        shipmentCommand(legacyTransitState, 'deliver', shipmentId, uuidV7(46), 5_101),
        policyConfiguration
      )
    )
    expect(legacyDelivered.shipment).toMatchObject({ status: 'delivered', dispatchedAtMs: 101, deliveredAtMs: 5_101 })
  })

  it('rejects invalid server transit policy configuration', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommLogisticsShipment(initial, reserveCommand(initial, uuidV7(32), uuidV7(42))))
    const dispatchCommand = shipmentCommand(reserved.state, 'dispatch', reserved.shipment.shipmentId, uuidV7(43), 101)

    expect(
      transitionMmoommLogisticsShipment(reserved.state, dispatchCommand, {
        transitDurationMs: MIN_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS - 1
      })
    ).toMatchObject({ ok: false, code: 'INVALID_POLICY_CONFIGURATION', hostCommands: [] })
    expect(
      transitionMmoommLogisticsShipment(reserved.state, dispatchCommand, {
        transitDurationMs: MAX_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS + 1
      })
    ).toMatchObject({ ok: false, code: 'INVALID_POLICY_CONFIGURATION', hostCommands: [] })
  })

  it('rejects dispatch when the configured transit deadline would overflow', () => {
    const initial = makeState()
    const reservationTime = Number.MAX_SAFE_INTEGER - MAX_MMOOMM_LOGISTICS_RESERVATION_MS
    const reserved = successful(
      transitionMmoommLogisticsShipment(initial, reserveCommand(initial, uuidV7(35), uuidV7(45), undefined, reservationTime))
    )
    expect(reserved.shipment.reservationExpiresAtMs).toBe(Number.MAX_SAFE_INTEGER)

    expect(
      transitionMmoommLogisticsShipment(
        reserved.state,
        shipmentCommand(reserved.state, 'dispatch', reserved.shipment.shipmentId, uuidV7(46), Number.MAX_SAFE_INTEGER - 1),
        { transitDurationMs: 5_000 }
      )
    ).toMatchObject({ ok: false, code: 'TIMESTAMP_OVERFLOW', hostCommands: [] })
    expect(reserved.shipment.status).toBe('reserved')
  })

  it('rejects persisted shipments whose recorded delivery deadline overflows', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommLogisticsShipment(initial, reserveCommand(initial, uuidV7(36), uuidV7(47))))
    const dispatched = successful(
      transitionMmoommLogisticsShipment(
        reserved.state,
        shipmentCommand(reserved.state, 'dispatch', reserved.shipment.shipmentId, uuidV7(48), 101),
        { transitDurationMs: 5_000 }
      )
    )
    const invalidState = {
      ...dispatched.state,
      lastUpdatedAtMs: Number.MAX_SAFE_INTEGER,
      shipments: dispatched.state.shipments.map((shipment) => ({
        ...shipment,
        status: 'delivered' as const,
        reservedAtMs: Number.MAX_SAFE_INTEGER - MAX_MMOOMM_LOGISTICS_RESERVATION_MS,
        reservationExpiresAtMs: Number.MAX_SAFE_INTEGER,
        dispatchedAtMs: Number.MAX_SAFE_INTEGER - 1,
        deliveredAtMs: Number.MAX_SAFE_INTEGER
      }))
    }

    expect(mmoommLogisticsStateSchema.safeParse(invalidState).success).toBe(false)
  })

  it('rejects an invalid persisted transit duration in dispatch receipts', () => {
    const initial = makeState()
    const reserved = successful(transitionMmoommLogisticsShipment(initial, reserveCommand(initial, uuidV7(33), uuidV7(44))))
    const dispatched = successful(
      transitionMmoommLogisticsShipment(
        reserved.state,
        shipmentCommand(reserved.state, 'dispatch', reserved.shipment.shipmentId, uuidV7(45), 101),
        { transitDurationMs: 5_000 }
      )
    )
    for (const transitDurationMs of [MIN_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS - 1, MAX_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS + 1]) {
      const parsedState = mmoommLogisticsStateSchema.safeParse({
        ...dispatched.state,
        operations: dispatched.state.operations.map((operation) => {
          const fingerprint = JSON.parse(operation.requestFingerprint) as Record<string, unknown>
          return fingerprint.type === 'dispatch'
            ? { ...operation, requestFingerprint: JSON.stringify({ ...fingerprint, transitDurationMs }) }
            : operation
        })
      })
      expect(parsedState.success).toBe(false)
    }
  })

  it('cancels reservations exactly once and emits a host cancellation intent for dispatched cargo', () => {
    const initial = makeState()
    const firstShipmentId = uuidV7(50)
    const reserved = successful(transitionMmoommLogisticsShipment(initial, reserveCommand(initial, firstShipmentId, uuidV7(60))))
    const cancelCommand = shipmentCommand(reserved.state, 'cancel', firstShipmentId, uuidV7(61), 101)
    const cancelled = successful(transitionMmoommLogisticsShipment(reserved.state, cancelCommand))

    expect(cancelled.shipment.status).toBe('cancelled')
    expect(cancelled.state.inventory).toEqual(initial.inventory)
    expect(cancelled.hostCommands.map((intent) => intent.type)).toEqual(['compare_and_set_logistics_state'])
    expect(transitionMmoommLogisticsShipment(cancelled.state, cancelCommand)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      hostCommands: []
    })
    expect(transitionMmoommLogisticsShipment(cancelled.state, reserveCommand(cancelled.state, firstShipmentId, uuidV7(62)))).toMatchObject({
      ok: false,
      code: 'SHIPMENT_ID_CONFLICT'
    })

    const secondShipmentId = uuidV7(51)
    const secondReserved = successful(
      transitionMmoommLogisticsShipment(cancelled.state, reserveCommand(cancelled.state, secondShipmentId, uuidV7(63)))
    )
    const dispatched = successful(
      transitionMmoommLogisticsShipment(
        secondReserved.state,
        shipmentCommand(secondReserved.state, 'dispatch', secondShipmentId, uuidV7(64), 102)
      )
    )
    const transitCancelCommand = shipmentCommand(dispatched.state, 'cancel', secondShipmentId, uuidV7(65), 103)
    const transitCancelled = successful(transitionMmoommLogisticsShipment(dispatched.state, transitCancelCommand))
    expect(transitCancelled.hostCommands.map((intent) => intent.type)).toEqual([
      'cancel_logistics_shipment',
      'compare_and_set_logistics_state'
    ])
    expect(transitionMmoommLogisticsShipment(transitCancelled.state, transitCancelCommand)).toMatchObject({
      ok: true,
      changed: false,
      replayed: true,
      hostCommands: []
    })
    expect(
      transitionMmoommLogisticsShipment(
        transitCancelled.state,
        shipmentCommand(transitCancelled.state, 'deliver', secondShipmentId, uuidV7(66), 104)
      )
    ).toMatchObject({ ok: false, code: 'INVALID_TRANSITION', hostCommands: [] })
  })

  it('rejects stale, conflicting, expired, and out-of-order commands without host intents', () => {
    const initial = makeState()
    const command = reserveCommand(initial, uuidV7(70), uuidV7(80))
    const reserved = successful(transitionMmoommLogisticsShipment(initial, command))

    expect(
      transitionMmoommLogisticsShipment(reserved.state, {
        ...command,
        cargo: [{ itemId: 'ore', unitId: 'kg', quantity: 4 }]
      })
    ).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT', hostCommands: [] })
    expect(transitionMmoommLogisticsShipment(reserved.state, reserveCommand(initial, uuidV7(71), uuidV7(81)))).toMatchObject({
      ok: false,
      code: 'STALE_REVISION',
      hostCommands: []
    })
    expect(
      transitionMmoommLogisticsShipment(reserved.state, shipmentCommand(reserved.state, 'dispatch', command.shipmentId, uuidV7(82), 99))
    ).toMatchObject({ ok: false, code: 'TIMESTAMP_OUT_OF_ORDER', hostCommands: [] })

    const expiryTime = reserved.shipment.reservationExpiresAtMs
    expect(
      transitionMmoommLogisticsShipment(
        reserved.state,
        shipmentCommand(reserved.state, 'dispatch', command.shipmentId, uuidV7(83), expiryTime)
      )
    ).toMatchObject({ ok: false, code: 'RESERVATION_EXPIRED', hostCommands: [] })
    const expiredReservationCancelled = successful(
      transitionMmoommLogisticsShipment(
        reserved.state,
        shipmentCommand(reserved.state, 'cancel', command.shipmentId, uuidV7(85), expiryTime)
      )
    )
    expect(expiredReservationCancelled.shipment.status).toBe('cancelled')
    expect(expiredReservationCancelled.state.inventory).toEqual(initial.inventory)
    expect(
      transitionMmoommLogisticsShipment(reserved.state, {
        ...shipmentCommand(reserved.state, 'dispatch', command.shipmentId, uuidV7(84), 101),
        actorUserId: uuidV7(99)
      })
    ).toMatchObject({ ok: false, code: 'OWNER_MISMATCH', hostCommands: [] })
  })

  it('bounds the receipt journal and guards timestamp overflow', () => {
    const initial = makeState()
    const shipmentId = uuidV7(90)
    const fullJournal = makeState({
      revision: MAX_MMOOMM_LOGISTICS_OPERATIONS,
      lastUpdatedAtMs: 0,
      shipments: [
        {
          shipmentId,
          sourceLocationId,
          destinationLocationId,
          cargo: [{ itemId: 'ore', unitId: 'kg', quantity: 1, capacityUnitsPerUnit: 2 }],
          capacityUnits: 2,
          status: 'cancelled',
          reservedAtMs: 0,
          reservationExpiresAtMs: MAX_MMOOMM_LOGISTICS_RESERVATION_MS,
          cancelledAtMs: 0
        }
      ],
      operations: Array.from({ length: MAX_MMOOMM_LOGISTICS_OPERATIONS }, (_, index) => ({
        operationId: uuidV7(10_000 + index),
        requestFingerprint: 'receipt-' + index,
        shipmentId,
        revision: index + 1
      }))
    })
    expect(
      transitionMmoommLogisticsShipment(
        fullJournal,
        reserveCommand(fullJournal, uuidV7(91), uuidV7(92), [{ itemId: 'ore', unitId: 'kg', quantity: 1 }], 0)
      )
    ).toMatchObject({ ok: false, code: 'OPERATION_LOG_FULL', hostCommands: [] })

    const nearTimestampLimit = makeState({ lastUpdatedAtMs: Number.MAX_SAFE_INTEGER })
    expect(
      transitionMmoommLogisticsShipment(
        nearTimestampLimit,
        reserveCommand(nearTimestampLimit, uuidV7(93), uuidV7(94), [{ itemId: 'ore', unitId: 'kg', quantity: 1 }], Number.MAX_SAFE_INTEGER)
      )
    ).toMatchObject({ ok: false, code: 'TIMESTAMP_OVERFLOW', hostCommands: [] })
    expect(initial.revision).toBe(0)
  })
})
