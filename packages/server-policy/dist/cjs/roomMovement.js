"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommRoomMovementPrimitives = exports.stepFixedTickMovement = exports.applyStopIntent = exports.applyMoveToPointIntent = exports.createStoppedMovementState = exports.resolveSafeTargetOutsideOccupiedEntities = exports.resolveSafeTargetOutsideGuards = exports.rayAabbEntryDistance = exports.segmentIntersectsAabb = exports.findFreeSpawnPosition = exports.isSpawnPositionFree = exports.segmentIntersectsOccupiedEntity = exports.distancePointToSegment = exports.isBodyClearOfOccupiedEntity = exports.isBodyClearOfAabb = exports.resolveOccupiedEntityAabb = exports.expandAabbForOrientedBody = exports.resolveSweptOrientedBodyContact = exports.orientedBodyBoxesOverlap = exports.resolveOrientedBodyHalfExtents = exports.expandAabb = exports.distanceToAabbSurface = exports.isPointInsideAabb = exports.distanceVector3 = exports.normalizeVector3 = exports.vector3BoundingRadius = exports.vector3Length = exports.crossVector3 = exports.dotVector3 = exports.scaleVector3 = exports.subtractVector3 = exports.addVector3 = exports.createVector3 = exports.cloneVector3 = void 0;
const EPSILON = 1e-6;
const CONTACT_EPSILON = 0.02;
const DEFAULT_GUARD_CLEARANCE = CONTACT_EPSILON;
const GOLDEN_ANGLE = 2.399963229728653;
const cloneVector3 = (value) => ({ x: value.x, y: value.y, z: value.z });
exports.cloneVector3 = cloneVector3;
const createVector3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
exports.createVector3 = createVector3;
const addVector3 = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
exports.addVector3 = addVector3;
const subtractVector3 = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
exports.subtractVector3 = subtractVector3;
const scaleVector3 = (value, scale) => ({
    x: value.x * scale,
    y: value.y * scale,
    z: value.z * scale
});
exports.scaleVector3 = scaleVector3;
const dotVector3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
exports.dotVector3 = dotVector3;
const crossVector3 = (a, b) => ({
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
});
exports.crossVector3 = crossVector3;
const vector3Length = (value) => Math.hypot(value.x, value.y, value.z);
exports.vector3Length = vector3Length;
const vector3BoundingRadius = (value) => Math.hypot(Math.max(0, Math.abs(value.x)), Math.max(0, Math.abs(value.y)), Math.max(0, Math.abs(value.z)));
exports.vector3BoundingRadius = vector3BoundingRadius;
const normalizeVector3 = (value) => {
    const length = (0, exports.vector3Length)(value);
    return length > EPSILON ? (0, exports.scaleVector3)(value, 1 / length) : (0, exports.createVector3)();
};
exports.normalizeVector3 = normalizeVector3;
const distanceVector3 = (a, b) => (0, exports.vector3Length)((0, exports.subtractVector3)(a, b));
exports.distanceVector3 = distanceVector3;
const isPointInsideAabb = (point, box) => Math.abs(point.x - box.center.x) <= box.halfExtents.x &&
    Math.abs(point.y - box.center.y) <= box.halfExtents.y &&
    Math.abs(point.z - box.center.z) <= box.halfExtents.z;
exports.isPointInsideAabb = isPointInsideAabb;
const distanceToAabbSurface = (point, box) => {
    const dx = Math.max(Math.abs(point.x - box.center.x) - box.halfExtents.x, 0);
    const dy = Math.max(Math.abs(point.y - box.center.y) - box.halfExtents.y, 0);
    const dz = Math.max(Math.abs(point.z - box.center.z) - box.halfExtents.z, 0);
    if (dx > 0 || dy > 0 || dz > 0) {
        return Math.hypot(dx, dy, dz);
    }
    return -Math.min(box.halfExtents.x - Math.abs(point.x - box.center.x), box.halfExtents.y - Math.abs(point.y - box.center.y), box.halfExtents.z - Math.abs(point.z - box.center.z));
};
exports.distanceToAabbSurface = distanceToAabbSurface;
const expandAabb = (box, halfExtents) => halfExtents
    ? {
        center: (0, exports.cloneVector3)(box.center),
        halfExtents: {
            x: box.halfExtents.x + Math.max(0, Math.abs(halfExtents.x)),
            y: box.halfExtents.y + Math.max(0, Math.abs(halfExtents.y)),
            z: box.halfExtents.z + Math.max(0, Math.abs(halfExtents.z))
        }
    }
    : box;
exports.expandAabb = expandAabb;
const resolveOrientedBodyHalfExtents = (halfExtents, direction) => {
    if (!halfExtents) {
        return undefined;
    }
    const forward = direction ? (0, exports.normalizeVector3)(direction) : (0, exports.createVector3)();
    if ((0, exports.vector3Length)(forward) <= EPSILON) {
        return {
            x: Math.max(0, Math.abs(halfExtents.x)),
            y: Math.max(0, Math.abs(halfExtents.y)),
            z: Math.max(0, Math.abs(halfExtents.z))
        };
    }
    const referenceUp = Math.abs((0, exports.dotVector3)(forward, { x: 0, y: 1, z: 0 })) > 0.95 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
    const right = (0, exports.normalizeVector3)((0, exports.crossVector3)(referenceUp, forward));
    const up = (0, exports.normalizeVector3)((0, exports.crossVector3)(forward, right));
    const hx = Math.max(0, Math.abs(halfExtents.x));
    const hy = Math.max(0, Math.abs(halfExtents.y));
    const hz = Math.max(0, Math.abs(halfExtents.z));
    return {
        x: Math.abs(forward.x) * hx + Math.abs(up.x) * hy + Math.abs(right.x) * hz,
        y: Math.abs(forward.y) * hx + Math.abs(up.y) * hy + Math.abs(right.y) * hz,
        z: Math.abs(forward.z) * hx + Math.abs(up.z) * hy + Math.abs(right.z) * hz
    };
};
exports.resolveOrientedBodyHalfExtents = resolveOrientedBodyHalfExtents;
const resolveBodyAxes = (direction) => {
    const forward = direction ? (0, exports.normalizeVector3)(direction) : (0, exports.createVector3)(1, 0, 0);
    const safeForward = (0, exports.vector3Length)(forward) > EPSILON ? forward : (0, exports.createVector3)(1, 0, 0);
    const referenceUp = Math.abs((0, exports.dotVector3)(safeForward, { x: 0, y: 1, z: 0 })) > 0.95 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
    const right = (0, exports.normalizeVector3)((0, exports.crossVector3)(referenceUp, safeForward));
    const up = (0, exports.normalizeVector3)((0, exports.crossVector3)(safeForward, right));
    return [safeForward, up, right];
};
const createOrientedBox = (center, halfExtents, direction) => ({
    center,
    halfExtents: {
        x: Math.max(0, Math.abs(halfExtents.x)),
        y: Math.max(0, Math.abs(halfExtents.y)),
        z: Math.max(0, Math.abs(halfExtents.z))
    },
    axes: resolveBodyAxes(direction)
});
const createAabbBox = (box) => ({
    center: box.center,
    halfExtents: {
        x: Math.max(0, Math.abs(box.halfExtents.x)),
        y: Math.max(0, Math.abs(box.halfExtents.y)),
        z: Math.max(0, Math.abs(box.halfExtents.z))
    },
    axes: [(0, exports.createVector3)(1, 0, 0), (0, exports.createVector3)(0, 1, 0), (0, exports.createVector3)(0, 0, 1)]
});
const boxRadiusOnAxis = (box, axis) => box.halfExtents.x * Math.abs((0, exports.dotVector3)(box.axes[0], axis)) +
    box.halfExtents.y * Math.abs((0, exports.dotVector3)(box.axes[1], axis)) +
    box.halfExtents.z * Math.abs((0, exports.dotVector3)(box.axes[2], axis));
const orientedBoxesOverlap = (left, right) => {
    const axes = [...left.axes, ...right.axes];
    for (const leftAxis of left.axes) {
        for (const rightAxis of right.axes) {
            const cross = (0, exports.crossVector3)(leftAxis, rightAxis);
            if ((0, exports.vector3Length)(cross) > EPSILON) {
                axes.push((0, exports.normalizeVector3)(cross));
            }
        }
    }
    const centerDelta = (0, exports.subtractVector3)(right.center, left.center);
    return axes.every((axis) => Math.abs((0, exports.dotVector3)(centerDelta, axis)) <= boxRadiusOnAxis(left, axis) + boxRadiusOnAxis(right, axis));
};
const resolveSeparatingAxes = (left, right) => {
    const axes = [...left.axes, ...right.axes];
    for (const leftAxis of left.axes) {
        for (const rightAxis of right.axes) {
            const cross = (0, exports.crossVector3)(leftAxis, rightAxis);
            if ((0, exports.vector3Length)(cross) > EPSILON) {
                axes.push((0, exports.normalizeVector3)(cross));
            }
        }
    }
    return axes;
};
const orientedBodyBoxesOverlap = (leftCenter, leftHalfExtents, leftHeading, rightCenter, rightHalfExtents, rightHeading) => orientedBoxesOverlap(createOrientedBox(leftCenter, leftHalfExtents, leftHeading), createOrientedBox(rightCenter, rightHalfExtents, rightHeading));
exports.orientedBodyBoxesOverlap = orientedBodyBoxesOverlap;
const resolveSweptOrientedBodyContact = (options) => {
    const leftDelta = (0, exports.subtractVector3)(options.leftTo, options.leftFrom);
    const rightDelta = (0, exports.subtractVector3)(options.rightTo, options.rightFrom);
    const relativeDelta = (0, exports.subtractVector3)(leftDelta, rightDelta);
    const relativeLength = (0, exports.vector3Length)(relativeDelta);
    if (relativeLength <= EPSILON) {
        return null;
    }
    const contactDistance = findFirstOverlapDistance(options.leftFrom, (0, exports.addVector3)(options.leftFrom, relativeDelta), options.leftHalfExtents, options.leftHeading, createOrientedBox(options.rightFrom, options.rightHalfExtents, options.rightHeading));
    if (contactDistance === null) {
        return null;
    }
    const safeContactTime = Math.max(0, Math.min(1, (contactDistance - Math.max(0, options.clearance ?? CONTACT_EPSILON)) / relativeLength));
    return {
        left: (0, exports.addVector3)(options.leftFrom, (0, exports.scaleVector3)(leftDelta, safeContactTime)),
        right: (0, exports.addVector3)(options.rightFrom, (0, exports.scaleVector3)(rightDelta, safeContactTime)),
        contactTime: safeContactTime
    };
};
exports.resolveSweptOrientedBodyContact = resolveSweptOrientedBodyContact;
const findFirstOverlapDistance = (from, to, controlledHalfExtents, controlledHeading, blocker) => {
    const movement = (0, exports.subtractVector3)(to, from);
    const movementLength = (0, exports.vector3Length)(movement);
    if (movementLength <= EPSILON) {
        return null;
    }
    const movingBox = createOrientedBox(from, controlledHalfExtents, controlledHeading);
    if (orientedBoxesOverlap(movingBox, blocker)) {
        return 0;
    }
    let enter = 0;
    let exit = 1;
    const centerDelta = (0, exports.subtractVector3)(blocker.center, from);
    for (const axis of resolveSeparatingAxes(movingBox, blocker)) {
        const radius = boxRadiusOnAxis(movingBox, axis) + boxRadiusOnAxis(blocker, axis);
        const projectedStart = (0, exports.dotVector3)(centerDelta, axis);
        const projectedVelocity = -(0, exports.dotVector3)(movement, axis);
        if (Math.abs(projectedVelocity) <= EPSILON) {
            if (Math.abs(projectedStart) > radius) {
                return null;
            }
            continue;
        }
        const first = (-radius - projectedStart) / projectedVelocity;
        const second = (radius - projectedStart) / projectedVelocity;
        const axisEnter = Math.min(first, second);
        const axisExit = Math.max(first, second);
        enter = Math.max(enter, axisEnter);
        exit = Math.min(exit, axisExit);
        if (enter > exit) {
            return null;
        }
    }
    return exit >= 0 && enter <= 1 ? Math.max(0, enter) * movementLength : null;
};
const expandAabbForOrientedBody = (box, halfExtents, direction) => (0, exports.expandAabb)(box, (0, exports.resolveOrientedBodyHalfExtents)(halfExtents, direction));
exports.expandAabbForOrientedBody = expandAabbForOrientedBody;
const resolveOccupiedEntityAabb = (occupied) => occupied.halfExtents
    ? (0, exports.expandAabbForOrientedBody)({
        center: occupied.position,
        halfExtents: (0, exports.createVector3)()
    }, occupied.halfExtents, occupied.heading)
    : null;
exports.resolveOccupiedEntityAabb = resolveOccupiedEntityAabb;
const isBodyClearOfAabb = (position, bodyRadius, blocker, safetyMargin = 0) => {
    const radius = Math.max(0, bodyRadius) + Math.max(0, safetyMargin);
    const dx = Math.max(Math.abs(position.x - blocker.center.x) - blocker.halfExtents.x, 0);
    const dy = Math.max(Math.abs(position.y - blocker.center.y) - blocker.halfExtents.y, 0);
    const dz = Math.max(Math.abs(position.z - blocker.center.z) - blocker.halfExtents.z, 0);
    return Math.hypot(dx, dy, dz) > radius;
};
exports.isBodyClearOfAabb = isBodyClearOfAabb;
const isBodyClearOfOccupiedEntity = (position, bodyRadius, occupied, safetyMargin = 0) => {
    if (occupied.halfExtents) {
        const expandedHalfExtents = {
            x: Math.max(0, Math.abs(occupied.halfExtents.x)) + Math.max(0, bodyRadius) + Math.max(0, safetyMargin),
            y: Math.max(0, Math.abs(occupied.halfExtents.y)) + Math.max(0, safetyMargin),
            z: Math.max(0, Math.abs(occupied.halfExtents.z)) + Math.max(0, bodyRadius) + Math.max(0, safetyMargin)
        };
        return !orientedBoxesOverlap(createOrientedBox(position, (0, exports.createVector3)(Math.max(0, bodyRadius), Math.max(0, bodyRadius), Math.max(0, bodyRadius))), createOrientedBox(occupied.position, expandedHalfExtents, occupied.heading));
    }
    return (0, exports.distanceVector3)(position, occupied.position) > Math.max(0, bodyRadius) + Math.max(0, occupied.radius) + Math.max(0, safetyMargin);
};
exports.isBodyClearOfOccupiedEntity = isBodyClearOfOccupiedEntity;
const distancePointToSegment = (point, from, to) => {
    const segment = (0, exports.subtractVector3)(to, from);
    const segmentLengthSq = segment.x * segment.x + segment.y * segment.y + segment.z * segment.z;
    if (segmentLengthSq <= EPSILON) {
        return (0, exports.distanceVector3)(point, from);
    }
    const pointOffset = (0, exports.subtractVector3)(point, from);
    const t = Math.max(0, Math.min(1, (pointOffset.x * segment.x + pointOffset.y * segment.y + pointOffset.z * segment.z) / segmentLengthSq));
    const closest = (0, exports.addVector3)(from, (0, exports.scaleVector3)(segment, t));
    return (0, exports.distanceVector3)(point, closest);
};
exports.distancePointToSegment = distancePointToSegment;
const segmentIntersectsOccupiedEntity = (from, to, bodyRadius, occupied, safetyMargin = 0, bodyHalfExtents) => {
    if (occupied.halfExtents && bodyHalfExtents) {
        const movementDirection = (0, exports.subtractVector3)(to, from);
        const occupiedAabb = (0, exports.resolveOccupiedEntityAabb)(occupied);
        if (!occupiedAabb) {
            return false;
        }
        const expandedOccupied = (0, exports.expandAabbForOrientedBody)(occupiedAabb, {
            x: Math.max(0, Math.abs(bodyHalfExtents.x)) + safetyMargin,
            y: Math.max(0, Math.abs(bodyHalfExtents.y)) + safetyMargin,
            z: Math.max(0, Math.abs(bodyHalfExtents.z)) + safetyMargin
        }, movementDirection);
        return (0, exports.segmentIntersectsAabb)(from, to, expandedOccupied) || (0, exports.isPointInsideAabb)(to, expandedOccupied);
    }
    return ((0, exports.distancePointToSegment)(occupied.position, from, to) <=
        Math.max(0, bodyRadius) + Math.max(0, occupied.radius) + Math.max(0, safetyMargin));
};
exports.segmentIntersectsOccupiedEntity = segmentIntersectsOccupiedEntity;
const isSpawnPositionFree = (position, options) => {
    const blockers = options.blockers ?? [];
    const occupiedEntities = options.occupiedEntities ?? [];
    return (blockers.every((blocker) => (0, exports.isBodyClearOfAabb)(position, options.bodyRadius, blocker, options.safetyMargin)) &&
        occupiedEntities.every((occupied) => (0, exports.isBodyClearOfOccupiedEntity)(position, options.bodyRadius, occupied, options.safetyMargin)));
};
exports.isSpawnPositionFree = isSpawnPositionFree;
const findFreeSpawnPosition = (options) => {
    const maxAttempts = Math.max(0, Math.floor(options.maxAttempts));
    const ringSpacing = Math.max(0, options.ringSpacing);
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const ring = Math.floor(Math.sqrt(attempt));
        const distance = ring * ringSpacing;
        const angle = attempt * GOLDEN_ANGLE;
        const candidate = {
            x: options.origin.x + Math.cos(angle) * distance,
            y: options.origin.y,
            z: options.origin.z + Math.sin(angle) * distance
        };
        if ((0, exports.isSpawnPositionFree)(candidate, options)) {
            return candidate;
        }
    }
    return null;
};
exports.findFreeSpawnPosition = findFreeSpawnPosition;
const segmentIntersectsAabb = (from, to, box) => {
    let tMin = 0;
    let tMax = 1;
    for (const axis of ['x', 'y', 'z']) {
        const start = from[axis];
        const delta = to[axis] - start;
        const min = box.center[axis] - box.halfExtents[axis];
        const max = box.center[axis] + box.halfExtents[axis];
        if (Math.abs(delta) < EPSILON) {
            if (start < min || start > max) {
                return false;
            }
            continue;
        }
        const inverse = 1 / delta;
        let near = (min - start) * inverse;
        let far = (max - start) * inverse;
        if (near > far) {
            const swap = near;
            near = far;
            far = swap;
        }
        tMin = Math.max(tMin, near);
        tMax = Math.min(tMax, far);
        if (tMin > tMax) {
            return false;
        }
    }
    return true;
};
exports.segmentIntersectsAabb = segmentIntersectsAabb;
const moveSpeedToward = (current, target, maxDelta) => {
    if (Math.abs(target - current) <= maxDelta) {
        return target;
    }
    return current + Math.sign(target - current) * maxDelta;
};
const clampMovementBeforeBlockedContact = (from, to, guards, controlledHalfExtents, occupiedEntities, bodyRadius = 0, collisionSafetyMargin = 0) => {
    const movement = (0, exports.subtractVector3)(to, from);
    const movementLength = (0, exports.vector3Length)(movement);
    if (movementLength <= EPSILON) {
        return { position: (0, exports.cloneVector3)(from), blocked: false };
    }
    const direction = (0, exports.scaleVector3)(movement, 1 / movementLength);
    let nearestContactDistance = null;
    const registerContact = (distance) => {
        if (distance === null) {
            return;
        }
        const clampedDistance = Math.max(0, Math.min(movementLength, distance));
        nearestContactDistance = nearestContactDistance === null ? clampedDistance : Math.min(nearestContactDistance, clampedDistance);
    };
    for (const guard of guards ?? []) {
        if (controlledHalfExtents) {
            registerContact(findFirstOverlapDistance(from, to, controlledHalfExtents, direction, createAabbBox(guard)));
        }
        else if ((0, exports.segmentIntersectsAabb)(from, to, guard) || (0, exports.isPointInsideAabb)(to, guard)) {
            registerContact((0, exports.rayAabbEntryDistance)(from, to, guard));
        }
    }
    for (const occupied of occupiedEntities ?? []) {
        if (occupied.halfExtents && controlledHalfExtents) {
            const occupiedHalfExtents = {
                x: Math.max(0, Math.abs(occupied.halfExtents.x)) + collisionSafetyMargin,
                y: Math.max(0, Math.abs(occupied.halfExtents.y)) + collisionSafetyMargin,
                z: Math.max(0, Math.abs(occupied.halfExtents.z)) + collisionSafetyMargin
            };
            registerContact(findFirstOverlapDistance(from, to, controlledHalfExtents, direction, createOrientedBox(occupied.position, occupiedHalfExtents, occupied.heading)));
            continue;
        }
        if ((0, exports.segmentIntersectsOccupiedEntity)(from, to, bodyRadius, occupied, collisionSafetyMargin, controlledHalfExtents)) {
            registerContact(0);
        }
    }
    if (nearestContactDistance === null) {
        return { position: (0, exports.cloneVector3)(to), blocked: false };
    }
    const safeDistance = Math.max(0, nearestContactDistance - CONTACT_EPSILON);
    return {
        position: (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, safeDistance)),
        blocked: true
    };
};
const rayAabbEntryDistance = (from, target, box) => {
    const delta = (0, exports.subtractVector3)(target, from);
    const segmentLength = (0, exports.vector3Length)(delta);
    if (segmentLength <= EPSILON) {
        return (0, exports.isPointInsideAabb)(from, box) ? 0 : null;
    }
    let nearT = 0;
    let farT = 1;
    for (const axis of ['x', 'y', 'z']) {
        const start = from[axis];
        const axisDelta = delta[axis];
        const min = box.center[axis] - box.halfExtents[axis];
        const max = box.center[axis] + box.halfExtents[axis];
        if (Math.abs(axisDelta) < EPSILON) {
            if (start < min || start > max) {
                return null;
            }
            continue;
        }
        const inverse = 1 / axisDelta;
        let near = (min - start) * inverse;
        let far = (max - start) * inverse;
        if (near > far) {
            const swap = near;
            near = far;
            far = swap;
        }
        nearT = Math.max(nearT, near);
        farT = Math.min(farT, far);
        if (nearT > farT) {
            return null;
        }
    }
    return farT >= 0 ? Math.max(0, nearT) * segmentLength : null;
};
exports.rayAabbEntryDistance = rayAabbEntryDistance;
const resolveSurfaceClearanceDistance = (from, direction, entryDistance, box, clearance) => {
    if (clearance <= 0) {
        return Math.max(0, entryDistance);
    }
    if ((0, exports.distanceToAabbSurface)(from, box) <= clearance) {
        return 0;
    }
    let low = 0;
    let high = Math.max(0, entryDistance);
    for (let iteration = 0; iteration < 24; iteration += 1) {
        const mid = (low + high) / 2;
        const candidate = (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, mid));
        if ((0, exports.distanceToAabbSurface)(candidate, box) >= clearance) {
            low = mid;
        }
        else {
            high = mid;
        }
    }
    return low;
};
const resolveSafeTargetOutsideGuards = (from, target, guards, controlledHalfExtents, clearance = DEFAULT_GUARD_CLEARANCE) => {
    if (!guards?.length) {
        return (0, exports.cloneVector3)(target);
    }
    const direction = (0, exports.normalizeVector3)((0, exports.subtractVector3)(target, from));
    const safeClearance = Math.max(0, clearance);
    let resolved = (0, exports.cloneVector3)(target);
    for (const guard of guards) {
        if (controlledHalfExtents) {
            const entryDistance = findFirstOverlapDistance(from, resolved, controlledHalfExtents, direction, createAabbBox(guard));
            if (entryDistance !== null) {
                const safeDistance = Math.max(0, entryDistance - safeClearance);
                resolved = (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, safeDistance));
            }
        }
        else if ((0, exports.segmentIntersectsAabb)(from, resolved, guard) || (0, exports.isPointInsideAabb)(resolved, guard)) {
            const entryDistance = (0, exports.rayAabbEntryDistance)(from, resolved, guard);
            if (entryDistance === null) {
                continue;
            }
            const safeDistance = resolveSurfaceClearanceDistance(from, direction, entryDistance, guard, safeClearance);
            resolved = (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, safeDistance));
        }
    }
    return resolved;
};
exports.resolveSafeTargetOutsideGuards = resolveSafeTargetOutsideGuards;
const resolveSafeTargetOutsideOccupiedEntities = (from, target, occupiedEntities, controlledHalfExtents, bodyRadius = 0, clearance = DEFAULT_GUARD_CLEARANCE) => {
    if (!occupiedEntities?.length) {
        return (0, exports.cloneVector3)(target);
    }
    const movement = (0, exports.subtractVector3)(target, from);
    const movementLength = (0, exports.vector3Length)(movement);
    if (movementLength <= EPSILON) {
        return (0, exports.cloneVector3)(target);
    }
    const direction = (0, exports.scaleVector3)(movement, 1 / movementLength);
    const safeClearance = Math.max(0, clearance);
    let resolved = (0, exports.cloneVector3)(target);
    for (const occupied of occupiedEntities) {
        if (occupied.halfExtents && controlledHalfExtents) {
            const targetWouldOverlap = orientedBoxesOverlap(createOrientedBox(resolved, controlledHalfExtents, direction), createOrientedBox(occupied.position, occupied.halfExtents, occupied.heading));
            if (!targetWouldOverlap) {
                continue;
            }
            const entryDistance = findFirstOverlapDistance(from, resolved, controlledHalfExtents, direction, createOrientedBox(occupied.position, occupied.halfExtents, occupied.heading));
            if (entryDistance !== null) {
                resolved = (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, Math.max(0, entryDistance - safeClearance)));
            }
            continue;
        }
        if ((0, exports.distanceVector3)(resolved, occupied.position) <= Math.max(0, bodyRadius) + Math.max(0, occupied.radius) + safeClearance) {
            const radius = Math.max(0, bodyRadius) + Math.max(0, occupied.radius) + safeClearance;
            let low = 0;
            let high = (0, exports.distanceVector3)(from, resolved);
            for (let iteration = 0; high > 0 && iteration < 24; iteration += 1) {
                const mid = (low + high) / 2;
                const candidate = (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, mid));
                if ((0, exports.distanceVector3)(candidate, occupied.position) > radius) {
                    low = mid;
                }
                else {
                    high = mid;
                }
            }
            if (high > 0) {
                resolved = (0, exports.addVector3)(from, (0, exports.scaleVector3)(direction, low));
            }
        }
    }
    return resolved;
};
exports.resolveSafeTargetOutsideOccupiedEntities = resolveSafeTargetOutsideOccupiedEntities;
const createStoppedMovementState = (position) => ({
    position: (0, exports.cloneVector3)(position),
    velocity: (0, exports.createVector3)(),
    target: null,
    speed: 0
});
exports.createStoppedMovementState = createStoppedMovementState;
const applyMoveToPointIntent = (state, target) => ({
    ...state,
    position: (0, exports.cloneVector3)(state.position),
    velocity: (0, exports.cloneVector3)(state.velocity),
    target: (0, exports.cloneVector3)(target)
});
exports.applyMoveToPointIntent = applyMoveToPointIntent;
const applyStopIntent = (state) => ({
    ...state,
    position: (0, exports.cloneVector3)(state.position),
    velocity: (0, exports.cloneVector3)(state.velocity),
    target: null
});
exports.applyStopIntent = applyStopIntent;
const stepFixedTickMovement = (state, deltaSeconds, options) => {
    const safeDelta = Math.max(0, deltaSeconds);
    const currentPosition = (0, exports.cloneVector3)(state.position);
    if (!state.target) {
        const nextSpeed = moveSpeedToward(state.speed, 0, options.deceleration * safeDelta);
        const direction = (0, exports.normalizeVector3)(state.velocity);
        const nextVelocity = (0, exports.scaleVector3)(direction, nextSpeed);
        const nextPosition = (0, exports.addVector3)(currentPosition, (0, exports.scaleVector3)(nextVelocity, safeDelta));
        const clamp = clampMovementBeforeBlockedContact(currentPosition, nextPosition, options.guards, options.controlledHalfExtents, options.occupiedEntities, options.bodyRadius, options.collisionSafetyMargin);
        if (clamp.blocked) {
            return {
                state: { position: clamp.position, velocity: (0, exports.createVector3)(), target: null, speed: 0 },
                arrived: false,
                blocked: true
            };
        }
        return {
            state: { position: nextPosition, velocity: nextVelocity, target: null, speed: nextSpeed },
            arrived: false,
            blocked: false
        };
    }
    const target = (0, exports.cloneVector3)(state.target);
    const remaining = (0, exports.distanceVector3)(currentPosition, target);
    if (remaining <= options.arrivalRadius) {
        const clamp = clampMovementBeforeBlockedContact(currentPosition, target, options.guards, options.controlledHalfExtents, options.occupiedEntities, options.bodyRadius, options.collisionSafetyMargin);
        if (clamp.blocked) {
            return {
                state: { position: clamp.position, velocity: (0, exports.createVector3)(), target: null, speed: 0 },
                arrived: false,
                blocked: true
            };
        }
        return {
            state: { position: target, velocity: (0, exports.createVector3)(), target: null, speed: 0 },
            arrived: true,
            blocked: false
        };
    }
    const direction = (0, exports.normalizeVector3)((0, exports.subtractVector3)(target, currentPosition));
    const brakingDistance = state.speed > 0 && options.deceleration > EPSILON ? (state.speed * state.speed) / (2 * options.deceleration) : 0;
    const desiredSpeed = remaining <= Math.max(options.arrivalRadius, brakingDistance) ? 0 : options.cruiseSpeed;
    const rate = desiredSpeed > state.speed ? options.acceleration : options.deceleration;
    const nextSpeed = moveSpeedToward(state.speed, desiredSpeed, rate * safeDelta);
    const stepDistance = Math.min(remaining, nextSpeed * safeDelta);
    const nextPosition = (0, exports.addVector3)(currentPosition, (0, exports.scaleVector3)(direction, stepDistance));
    const clamp = clampMovementBeforeBlockedContact(currentPosition, nextPosition, options.guards, options.controlledHalfExtents, options.occupiedEntities, options.bodyRadius, options.collisionSafetyMargin);
    if (clamp.blocked) {
        return {
            state: { position: clamp.position, velocity: (0, exports.createVector3)(), target: null, speed: 0 },
            arrived: false,
            blocked: true
        };
    }
    const arrived = (0, exports.distanceVector3)(nextPosition, target) <= options.arrivalRadius;
    return {
        state: {
            position: arrived ? target : nextPosition,
            velocity: arrived ? (0, exports.createVector3)() : (0, exports.scaleVector3)(direction, nextSpeed),
            target: arrived ? null : target,
            speed: arrived ? 0 : nextSpeed
        },
        arrived,
        blocked: false
    };
};
exports.stepFixedTickMovement = stepFixedTickMovement;
/** Product-owned movement, spawn, and collision primitives used by the room policy. */
const createMmoommRoomMovementPrimitives = () => ({
    applyMoveToPointIntent: exports.applyMoveToPointIntent,
    applyStopIntent: exports.applyStopIntent,
    createStoppedMovementState: exports.createStoppedMovementState,
    findFreeSpawnPosition: exports.findFreeSpawnPosition,
    resolveSafeTargetOutsideGuards: exports.resolveSafeTargetOutsideGuards,
    resolveSafeTargetOutsideOccupiedEntities: exports.resolveSafeTargetOutsideOccupiedEntities,
    stepFixedTickMovement: exports.stepFixedTickMovement,
    orientedBodyBoxesOverlap: exports.orientedBodyBoxesOverlap,
    resolveSweptOrientedBodyContact: exports.resolveSweptOrientedBodyContact
});
exports.createMmoommRoomMovementPrimitives = createMmoommRoomMovementPrimitives;
//# sourceMappingURL=roomMovement.js.map