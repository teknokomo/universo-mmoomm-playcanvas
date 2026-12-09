import { describe, expect, it } from 'vitest'
import {
  createMmoommMoveToPointIntent,
  createMmoommStopIntent,
  dropAcknowledgedMmoommPredictions,
  mmoommVectorLength,
  normalizeMmoommVector
} from '../adapter/movement.js'
import { isFiniteMmoommVector3, isMmoommRealtimeMovementEnabled } from '../realtime/contract.js'

describe('MMOOMM runtime contracts', () => {
  const credential = { controllerId: 'controller-a', fencingToken: 2 }

  it('validates movement intents with an active server-issued lease and sequence number', () => {
    expect(createMmoommMoveToPointIntent({ x: 1, y: 2, z: 3 }, 7, credential)).toEqual({
      type: 'move_to_point',
      target: { x: 1, y: 2, z: 3 },
      seq: 7,
      ...credential
    })
    expect(() => createMmoommMoveToPointIntent({ x: 1, y: 0, z: 0 }, 0, credential)).toThrow(RangeError)
    expect(() => createMmoommStopIntent(2147483648, credential)).toThrow(RangeError)
    expect(() => createMmoommStopIntent(1, { controllerId: '', fencingToken: 1 })).toThrow(TypeError)
  })

  it('drops only acknowledged predictions and preserves future inputs', () => {
    expect(dropAcknowledgedMmoommPredictions([{ seq: 1 }, { seq: 2 }, { seq: 4 }], 2)).toEqual([{ seq: 4 }])
  })

  it('normalizes vectors and gates movement by connection/control', () => {
    expect(normalizeMmoommVector({ x: 0, y: 0, z: 0 })).toEqual({ x: 1, y: 0, z: 0 })
    expect(mmoommVectorLength({ x: 3, y: 4, z: 0 })).toBe(5)
    expect(isMmoommRealtimeMovementEnabled('connected', true)).toBe(true)
    expect(isMmoommRealtimeMovementEnabled('connected', false)).toBe(false)
    expect(isMmoommRealtimeMovementEnabled('reconnecting', true)).toBe(false)
  })

  it('accepts only finite vector3 state from the room', () => {
    expect(isFiniteMmoommVector3({ x: 1, y: 0, z: -1 })).toBe(true)
    expect(isFiniteMmoommVector3({ x: Number.NaN, y: 0, z: 0 })).toBe(false)
  })
})
