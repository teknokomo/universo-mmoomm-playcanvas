"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.crossMmoommVectors = exports.dotMmoommVectors = exports.scaleMmoommVector = exports.addMmoommVectors = exports.normalizeMmoommForward = exports.normalizeMmoommVector = exports.mmoommVectorLength = exports.dropAcknowledgedMmoommPredictions = exports.createMmoommStopIntent = exports.createMmoommMoveToObjectIntent = exports.createMmoommMoveToPointIntent = void 0;
const MAX_INTENT_SEQ = 2147483647;
const resolveIntentSeq = (seq) => {
    if (Number.isInteger(seq) && seq > 0 && seq <= MAX_INTENT_SEQ)
        return seq;
    throw new RangeError(`Movement intent seq must be an integer between 1 and ${MAX_INTENT_SEQ}`);
};
const resolveControlCredential = (credential) => {
    if (!credential ||
        typeof credential.controllerId !== 'string' ||
        credential.controllerId.trim().length === 0 ||
        credential.controllerId.length > 128 ||
        !Number.isSafeInteger(credential.fencingToken) ||
        credential.fencingToken < 1) {
        throw new TypeError('Movement intents require an active server-issued control lease');
    }
    return { controllerId: credential.controllerId, fencingToken: credential.fencingToken };
};
const createMmoommMoveToPointIntent = (target, seq, credential) => ({
    type: 'move_to_point',
    target: { x: target.x, y: target.y, z: target.z },
    seq: resolveIntentSeq(seq),
    ...resolveControlCredential(credential)
});
exports.createMmoommMoveToPointIntent = createMmoommMoveToPointIntent;
const createMmoommMoveToObjectIntent = (objectId, seq, credential) => ({
    type: 'move_to_object',
    objectId,
    seq: resolveIntentSeq(seq),
    ...resolveControlCredential(credential)
});
exports.createMmoommMoveToObjectIntent = createMmoommMoveToObjectIntent;
const createMmoommStopIntent = (seq, credential) => ({
    type: 'stop',
    seq: resolveIntentSeq(seq),
    ...resolveControlCredential(credential)
});
exports.createMmoommStopIntent = createMmoommStopIntent;
const dropAcknowledgedMmoommPredictions = (predictions, lastProcessedInputSeq) => predictions.filter((prediction) => prediction.seq > lastProcessedInputSeq);
exports.dropAcknowledgedMmoommPredictions = dropAcknowledgedMmoommPredictions;
const EPSILON = 0.000001;
const mmoommVectorLength = (value) => Math.hypot(value.x, value.y, value.z);
exports.mmoommVectorLength = mmoommVectorLength;
const normalizeMmoommVector = (value) => {
    const length = (0, exports.mmoommVectorLength)(value);
    return length <= EPSILON ? { x: 1, y: 0, z: 0 } : { x: value.x / length, y: value.y / length, z: value.z / length };
};
exports.normalizeMmoommVector = normalizeMmoommVector;
const normalizeMmoommForward = (value, fallback = { x: 1, y: 0, z: 0 }) => {
    const length = (0, exports.mmoommVectorLength)(value);
    if (length > EPSILON)
        return { x: value.x / length, y: value.y / length, z: value.z / length };
    const fallbackLength = (0, exports.mmoommVectorLength)(fallback);
    return fallbackLength > EPSILON
        ? { x: fallback.x / fallbackLength, y: fallback.y / fallbackLength, z: fallback.z / fallbackLength }
        : { x: 1, y: 0, z: 0 };
};
exports.normalizeMmoommForward = normalizeMmoommForward;
const addMmoommVectors = (a, b) => ({
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z
});
exports.addMmoommVectors = addMmoommVectors;
const scaleMmoommVector = (value, scale) => ({
    x: value.x * scale,
    y: value.y * scale,
    z: value.z * scale
});
exports.scaleMmoommVector = scaleMmoommVector;
const dotMmoommVectors = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
exports.dotMmoommVectors = dotMmoommVectors;
const crossMmoommVectors = (a, b) => ({
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
});
exports.crossMmoommVectors = crossMmoommVectors;
//# sourceMappingURL=movement.js.map