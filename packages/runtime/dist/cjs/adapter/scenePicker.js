"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommScenePicker = void 0;
const movement_js_1 = require("./movement.js");
const scripts_js_1 = require("./scripts.js");
const intersectAabb = (origin, direction, center, halfExtents) => {
    let nearT = -Infinity;
    let farT = Infinity;
    for (const axis of ['x', 'y', 'z']) {
        const originValue = origin[axis];
        const directionValue = direction[axis];
        const min = center[axis] - halfExtents[axis];
        const max = center[axis] + halfExtents[axis];
        if (Math.abs(directionValue) < 0.000001) {
            if (originValue < min || originValue > max)
                return null;
            continue;
        }
        const first = (min - originValue) / directionValue;
        const second = (max - originValue) / directionValue;
        nearT = Math.max(nearT, Math.min(first, second));
        farT = Math.min(farT, Math.max(first, second));
        if (nearT > farT)
            return null;
    }
    return farT >= 0 ? Math.max(0, nearT) : null;
};
const createMmoommScenePicker = (options) => {
    const pickAt = (clientX, clientY, includeFlightPlane) => {
        if (!Number.isFinite(clientX) || !Number.isFinite(clientY))
            return null;
        const ray = options.resolveCameraRay(clientX, clientY);
        if (!ray)
            return null;
        let selected = null;
        for (const object of options.sceneObjects) {
            if (!object.selectable || object.id === options.controlledObjectId)
                continue;
            const hit = intersectAabb(ray.origin, ray.direction, object.position, {
                x: Math.abs(object.scale.x) / 2,
                y: Math.abs(object.scale.y) / 2,
                z: Math.abs(object.scale.z) / 2
            });
            if (hit !== null && (!selected || hit < selected.distance))
                selected = { objectId: object.id, distance: hit };
        }
        if (selected) {
            const object = options.sceneObjects.find((item) => item.id === selected?.objectId);
            return object ? { objectId: object.id, point: { ...object.position } } : null;
        }
        if (!includeFlightPlane)
            return null;
        const controlledPosition = options.resolveControlledPosition();
        if (!controlledPosition)
            return null;
        const rect = options.canvas.getBoundingClientRect();
        const distance = options.intentDistance ?? scripts_js_1.DEFAULT_INTENT_DISTANCE;
        const centerRay = options.resolveCameraRay(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const centerForward = (0, movement_js_1.normalizeMmoommVector)(centerRay ? { x: centerRay.direction.x, y: centerRay.direction.y, z: centerRay.direction.z } : options.resolveFlightForward());
        const worldUp = { x: 0, y: 1, z: 0 };
        const right = (0, movement_js_1.normalizeMmoommForward)((0, movement_js_1.crossMmoommVectors)(centerForward, worldUp), { x: 1, y: 0, z: 0 });
        const up = (0, movement_js_1.normalizeMmoommForward)((0, movement_js_1.crossMmoommVectors)(right, centerForward), worldUp);
        const horizontalOffset = rect.width > 0 ? ((clientX - rect.left) / rect.width - 0.5) * 1.5 : 0;
        const verticalOffset = rect.height > 0 ? (0.5 - (clientY - rect.top) / rect.height) * 1.5 : 0;
        const farFromShip = {
            x: ray.origin.x + ray.direction.x * distance - controlledPosition.x,
            y: ray.origin.y + ray.direction.y * distance - controlledPosition.y,
            z: ray.origin.z + ray.direction.z * distance - controlledPosition.z
        };
        const farDirection = (0, movement_js_1.normalizeMmoommVector)(farFromShip);
        const isBehindCameraForward = (0, movement_js_1.dotMmoommVectors)(farDirection, centerForward) < 0.05;
        const direction = (0, movement_js_1.normalizeMmoommVector)(isBehindCameraForward
            ? (0, movement_js_1.addMmoommVectors)((0, movement_js_1.addMmoommVectors)(centerForward, (0, movement_js_1.scaleMmoommVector)(right, horizontalOffset)), (0, movement_js_1.scaleMmoommVector)(up, verticalOffset))
            : farDirection);
        return {
            point: {
                x: controlledPosition.x + direction.x * distance,
                y: controlledPosition.y + direction.y * distance,
                z: controlledPosition.z + direction.z * distance
            }
        };
    };
    return { pickAt };
};
exports.createMmoommScenePicker = createMmoommScenePicker;
//# sourceMappingURL=scenePicker.js.map