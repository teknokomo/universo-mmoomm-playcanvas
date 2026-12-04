"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.rotateMmoommFollowCamera = exports.zoomMmoommFollowCamera = exports.resolveMmoommFollowCameraPosition = exports.resizeMmoommCanvas = exports.applyMmoommSceneFog = exports.createMmoommLowPolySphereEntity = exports.createMmoommBoxEntity = exports.createMmoommPrimitiveEntity = exports.createMmoommTranslucentMaterial = exports.createMmoommStandardMaterial = void 0;
const pc = __importStar(require("playcanvas"));
const createMmoommStandardMaterial = (color) => {
    const material = new pc.StandardMaterial();
    material.diffuse = color;
    material.update();
    return material;
};
exports.createMmoommStandardMaterial = createMmoommStandardMaterial;
const createMmoommTranslucentMaterial = (options) => {
    const material = new pc.StandardMaterial();
    material.diffuse = options.color;
    if (options.emissive) {
        material.emissive = options.emissive;
        material.emissiveIntensity = Math.max(0, options.emissiveIntensity ?? 1);
    }
    const opacity = Math.min(1, Math.max(0, options.opacity ?? 1));
    material.opacity = opacity;
    if (opacity < 1) {
        material.blendType = options.additive ? pc.BLEND_ADDITIVE : pc.BLEND_NORMAL;
        material.depthWrite = false;
    }
    material.update();
    return material;
};
exports.createMmoommTranslucentMaterial = createMmoommTranslucentMaterial;
const createMmoommPrimitiveEntity = (options) => {
    const entity = new pc.Entity(options.name);
    entity.addComponent('render', {
        type: options.primitive ?? 'box',
        material: options.material
    });
    entity.setLocalPosition(options.position.x, options.position.y, options.position.z);
    entity.setLocalScale(options.scale.x, options.scale.y, options.scale.z);
    return entity;
};
exports.createMmoommPrimitiveEntity = createMmoommPrimitiveEntity;
const createMmoommBoxEntity = (options) => (0, exports.createMmoommPrimitiveEntity)({ ...options, primitive: 'box' });
exports.createMmoommBoxEntity = createMmoommBoxEntity;
const createMmoommLowPolySphereEntity = (app, options) => {
    const clampBands = (value) => Math.min(16, Math.max(3, Math.floor(value ?? 8)));
    const geometry = new pc.SphereGeometry({
        radius: 0.5,
        latitudeBands: clampBands(options.latitudeBands),
        longitudeBands: clampBands(options.longitudeBands)
    });
    const material = options.material ?? (0, exports.createMmoommStandardMaterial)(new pc.Color(1, 1, 1));
    const mesh = pc.Mesh.fromGeometry(app.graphicsDevice, geometry);
    const entity = new pc.Entity(options.name);
    entity.addComponent('render');
    if (entity.render)
        entity.render.meshInstances = [new pc.MeshInstance(mesh, material)];
    entity.setLocalPosition(options.position.x, options.position.y, options.position.z);
    entity.setLocalScale(options.scale.x, options.scale.y, options.scale.z);
    return entity;
};
exports.createMmoommLowPolySphereEntity = createMmoommLowPolySphereEntity;
const applyMmoommSceneFog = (scene, options) => {
    scene.fog.type = options.type ?? 'none';
    if (options.color)
        scene.fog.color = options.color;
    if (Number.isFinite(options.density))
        scene.fog.density = Math.max(0, Number(options.density));
};
exports.applyMmoommSceneFog = applyMmoommSceneFog;
const resizeMmoommCanvas = (app, width, height) => {
    app.resizeCanvas(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)));
};
exports.resizeMmoommCanvas = resizeMmoommCanvas;
const resolveMmoommFollowCameraPosition = (options) => {
    const distance = Math.min(options.maxDistance, Math.max(options.minDistance, options.distance));
    const pitch = Math.min(Math.PI / 2 - 0.01, Math.max(-Math.PI / 2 + 0.01, options.pitch));
    const horizontal = Math.cos(pitch) * distance;
    return {
        x: options.target.x + Math.sin(options.yaw) * horizontal,
        y: options.target.y + Math.sin(pitch) * distance,
        z: options.target.z + Math.cos(options.yaw) * horizontal
    };
};
exports.resolveMmoommFollowCameraPosition = resolveMmoommFollowCameraPosition;
const zoomMmoommFollowCamera = (distance, delta, minDistance, maxDistance) => Math.min(maxDistance, Math.max(minDistance, distance + delta));
exports.zoomMmoommFollowCamera = zoomMmoommFollowCamera;
const rotateMmoommFollowCamera = (yaw, pitch, deltaYaw, deltaPitch, minPitch = -Math.PI / 3, maxPitch = Math.PI / 3) => ({
    yaw: yaw + deltaYaw,
    pitch: Math.min(maxPitch, Math.max(minPitch, pitch + deltaPitch))
});
exports.rotateMmoommFollowCamera = rotateMmoommFollowCamera;
//# sourceMappingURL=engine.js.map