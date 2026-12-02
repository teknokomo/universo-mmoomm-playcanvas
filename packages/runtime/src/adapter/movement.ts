import type { MmoommVector3 } from './contract.js'

export type MmoommSequencedMovementIntent =
  | {
      type: 'move_to_point'
      target: MmoommVector3
      seq: number
    }
  | {
      type: 'move_to_object'
      objectId: string
      seq: number
    }
  | {
      type: 'stop'
      seq: number
    }

const MAX_INTENT_SEQ = 2147483647

const resolveIntentSeq = (seq: number): number => {
  if (Number.isInteger(seq) && seq > 0 && seq <= MAX_INTENT_SEQ) return seq
  throw new RangeError(`Movement intent seq must be an integer between 1 and ${MAX_INTENT_SEQ}`)
}

export const createMmoommMoveToPointIntent = (target: MmoommVector3, seq: number): MmoommSequencedMovementIntent => ({
  type: 'move_to_point',
  target: { x: target.x, y: target.y, z: target.z },
  seq: resolveIntentSeq(seq)
})

export const createMmoommMoveToObjectIntent = (objectId: string, seq: number): MmoommSequencedMovementIntent => ({
  type: 'move_to_object',
  objectId,
  seq: resolveIntentSeq(seq)
})

export const createMmoommStopIntent = (seq: number): MmoommSequencedMovementIntent => ({
  type: 'stop',
  seq: resolveIntentSeq(seq)
})

export const dropAcknowledgedMmoommPredictions = <TPrediction extends { seq: number }>(
  predictions: readonly TPrediction[],
  lastProcessedInputSeq: number
): TPrediction[] => predictions.filter((prediction) => prediction.seq > lastProcessedInputSeq)

const EPSILON = 0.000001

export const mmoommVectorLength = (value: MmoommVector3): number => Math.hypot(value.x, value.y, value.z)

export const normalizeMmoommVector = (value: MmoommVector3): MmoommVector3 => {
  const length = mmoommVectorLength(value)
  return length <= EPSILON ? { x: 1, y: 0, z: 0 } : { x: value.x / length, y: value.y / length, z: value.z / length }
}

export const normalizeMmoommForward = (value: MmoommVector3, fallback: MmoommVector3 = { x: 1, y: 0, z: 0 }): MmoommVector3 => {
  const length = mmoommVectorLength(value)
  if (length > EPSILON) return { x: value.x / length, y: value.y / length, z: value.z / length }
  const fallbackLength = mmoommVectorLength(fallback)
  return fallbackLength > EPSILON
    ? { x: fallback.x / fallbackLength, y: fallback.y / fallbackLength, z: fallback.z / fallbackLength }
    : { x: 1, y: 0, z: 0 }
}

export const addMmoommVectors = (a: MmoommVector3, b: MmoommVector3): MmoommVector3 => ({
  x: a.x + b.x,
  y: a.y + b.y,
  z: a.z + b.z
})

export const scaleMmoommVector = (value: MmoommVector3, scale: number): MmoommVector3 => ({
  x: value.x * scale,
  y: value.y * scale,
  z: value.z * scale
})

export const dotMmoommVectors = (a: MmoommVector3, b: MmoommVector3): number => a.x * b.x + a.y * b.y + a.z * b.z

export const crossMmoommVectors = (a: MmoommVector3, b: MmoommVector3): MmoommVector3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x
})
