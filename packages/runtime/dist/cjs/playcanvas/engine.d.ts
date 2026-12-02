import * as pc from 'playcanvas';
export type PlayCanvasVector3Like = {
    x: number;
    y: number;
    z: number;
};
export interface PrimitiveEntityOptions {
    name: string;
    position: PlayCanvasVector3Like;
    scale: PlayCanvasVector3Like;
    material?: pc.Material;
    primitive?: 'box' | 'sphere';
}
export interface TranslucentMaterialOptions {
    color: pc.Color;
    opacity?: number;
    emissive?: pc.Color;
    emissiveIntensity?: number;
    additive?: boolean;
}
export declare const createMmoommStandardMaterial: (color: pc.Color) => pc.StandardMaterial;
export declare const createMmoommTranslucentMaterial: (options: TranslucentMaterialOptions) => pc.StandardMaterial;
export declare const createMmoommPrimitiveEntity: (options: PrimitiveEntityOptions) => pc.Entity;
export declare const createMmoommBoxEntity: (options: PrimitiveEntityOptions) => pc.Entity;
export declare const createMmoommLowPolySphereEntity: (app: pc.Application, options: PrimitiveEntityOptions & {
    latitudeBands?: number;
    longitudeBands?: number;
}) => pc.Entity;
export declare const applyMmoommSceneFog: (scene: pc.Scene, options: {
    type?: "none" | "linear" | "exp" | "exp2";
    color?: pc.Color;
    density?: number;
}) => void;
export declare const resizeMmoommCanvas: (app: pc.Application, width: number, height: number) => void;
export interface FollowCameraOptions {
    target: PlayCanvasVector3Like;
    yaw: number;
    pitch: number;
    distance: number;
    minDistance: number;
    maxDistance: number;
}
export declare const resolveMmoommFollowCameraPosition: (options: FollowCameraOptions) => PlayCanvasVector3Like;
export declare const zoomMmoommFollowCamera: (distance: number, delta: number, minDistance: number, maxDistance: number) => number;
export declare const rotateMmoommFollowCamera: (yaw: number, pitch: number, deltaYaw: number, deltaPitch: number, minPitch?: number, maxPitch?: number) => {
    yaw: number;
    pitch: number;
};
//# sourceMappingURL=engine.d.ts.map