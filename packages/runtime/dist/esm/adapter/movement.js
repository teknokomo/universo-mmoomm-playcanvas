const MAX_INTENT_SEQ = 2147483647;
const resolveIntentSeq = (seq) => {
    if (Number.isInteger(seq) && seq > 0 && seq <= MAX_INTENT_SEQ)
        return seq;
    throw new RangeError(`Movement intent seq must be an integer between 1 and ${MAX_INTENT_SEQ}`);
};
export const createMmoommMoveToPointIntent = (target, seq) => ({
    type: 'move_to_point',
    target: { x: target.x, y: target.y, z: target.z },
    seq: resolveIntentSeq(seq)
});
export const createMmoommMoveToObjectIntent = (objectId, seq) => ({
    type: 'move_to_object',
    objectId,
    seq: resolveIntentSeq(seq)
});
export const createMmoommStopIntent = (seq) => ({
    type: 'stop',
    seq: resolveIntentSeq(seq)
});
export const dropAcknowledgedMmoommPredictions = (predictions, lastProcessedInputSeq) => predictions.filter((prediction) => prediction.seq > lastProcessedInputSeq);
const EPSILON = 0.000001;
export const mmoommVectorLength = (value) => Math.hypot(value.x, value.y, value.z);
export const normalizeMmoommVector = (value) => {
    const length = mmoommVectorLength(value);
    return length <= EPSILON ? { x: 1, y: 0, z: 0 } : { x: value.x / length, y: value.y / length, z: value.z / length };
};
export const normalizeMmoommForward = (value, fallback = { x: 1, y: 0, z: 0 }) => {
    const length = mmoommVectorLength(value);
    if (length > EPSILON)
        return { x: value.x / length, y: value.y / length, z: value.z / length };
    const fallbackLength = mmoommVectorLength(fallback);
    return fallbackLength > EPSILON
        ? { x: fallback.x / fallbackLength, y: fallback.y / fallbackLength, z: fallback.z / fallbackLength }
        : { x: 1, y: 0, z: 0 };
};
export const addMmoommVectors = (a, b) => ({
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z
});
export const scaleMmoommVector = (value, scale) => ({
    x: value.x * scale,
    y: value.y * scale,
    z: value.z * scale
});
export const dotMmoommVectors = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const crossMmoommVectors = (a, b) => ({
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
});
//# sourceMappingURL=movement.js.map