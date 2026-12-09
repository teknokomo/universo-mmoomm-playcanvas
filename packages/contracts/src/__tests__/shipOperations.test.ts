import { describe, expect, it } from 'vitest'
import {
  MMOOMM_SHIP_OPERATIONS_COMMAND_NAMES,
  mmoommShipOperationsCommandSchema,
  mmoommShipOperationsSnapshotSchema
} from '../shipOperations.js'

const operationId = '018f0f86-5000-7000-8000-000000000001'
const shipId = '018f0f86-5000-7000-8000-000000000002'

describe('MMOOMM ship operations contract', () => {
  it('defines the read, transfer, fit preview, and named preset commands', () => {
    expect(MMOOMM_SHIP_OPERATIONS_COMMAND_NAMES).toEqual([
      'mmoomm.ship.operations.snapshot',
      'mmoomm.ship.inventory.transfer',
      'mmoomm.ship.fitting.preview',
      'mmoomm.ship.fitting.apply',
      'mmoomm.ship.fitting.preset.save',
      'mmoomm.ship.fitting.preset.apply'
    ])
  })

  it('accepts only UUIDv7 scoped commands with strict payloads', () => {
    expect(
      mmoommShipOperationsCommandSchema.safeParse({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.ship.operations.snapshot',
        payload: { shipId }
      }).success
    ).toBe(true)
    expect(
      mmoommShipOperationsCommandSchema.safeParse({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.ship.inventory.transfer',
        payload: { shipId, stationId: shipId, direction: 'to_ship', itemCode: 'ORE', quantity: 1, actorId: shipId }
      }).success
    ).toBe(false)
  })

  it('rejects duplicate slot assignments and invalid persisted snapshot shapes', () => {
    expect(
      mmoommShipOperationsCommandSchema.safeParse({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.ship.fitting.preview',
        payload: {
          shipId,
          assignments: [
            { slotCode: 'high-1', itemCode: null },
            { slotCode: 'high-1', itemCode: 'LASER' }
          ]
        }
      }).success
    ).toBe(false)
    expect(mmoommShipOperationsSnapshotSchema.safeParse({ shipId, items: [], cargo: [] }).success).toBe(false)
  })

  it('accepts a standalone fitting apply command without requiring a saved preset', () => {
    expect(
      mmoommShipOperationsCommandSchema.safeParse({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.ship.fitting.apply',
        payload: { shipId, assignments: [{ slotCode: 'high-1', itemCode: null }] }
      }).success
    ).toBe(true)
  })
})
