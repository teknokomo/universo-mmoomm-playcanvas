import type { MmoommMovementIntent, MmoommVector3 } from '@teknokomo/mmoomm-contracts/colyseus'

export type MmoommSequencedMovementIntent = MmoommMovementIntent
export type MmoommControlCredential = Readonly<{ controllerId: string; fencingToken: number }>

const MAX_INTENT_SEQ = 2147483647

const resolveIntentSeq = (seq: number): number => {
  if (Number.isInteger(seq) && seq > 0 && seq <= MAX_INTENT_SEQ) return seq
  throw new RangeError(`Movement intent seq must be an integer between 1 and ${MAX_INTENT_SEQ}`)
}

const resolveControlCredential = (credential: MmoommControlCredential): MmoommControlCredential => {
  if (
    !credential ||
    typeof credential.controllerId !== 'string' ||
    credential.controllerId.trim().length === 0 ||
    credential.controllerId.length > 128 ||
    !Number.isSafeInteger(credential.fencingToken) ||
    credential.fencingToken < 1
  ) {
    throw new TypeError('Movement intents require an active server-issued control lease')
  }
  return { controllerId: credential.controllerId, fencingToken: credential.fencingToken }
}

export const createMmoommMoveToPointIntent = (
  target: MmoommVector3,
  seq: number,
  credential: MmoommControlCredential
): MmoommSequencedMovementIntent => ({
  type: 'move_to_point',
  target: { x: target.x, y: target.y, z: target.z },
  seq: resolveIntentSeq(seq),
  ...resolveControlCredential(credential)
})

export const createMmoommMoveToObjectIntent = (
  objectId: string,
  seq: number,
  credential: MmoommControlCredential
): MmoommSequencedMovementIntent => ({
  type: 'move_to_object',
  objectId,
  seq: resolveIntentSeq(seq),
  ...resolveControlCredential(credential)
})

export const createMmoommStopIntent = (seq: number, credential: MmoommControlCredential): MmoommSequencedMovementIntent => ({
  type: 'stop',
  seq: resolveIntentSeq(seq),
  ...resolveControlCredential(credential)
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
