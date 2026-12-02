import type * as pc from 'playcanvas';
import type { MmoommCanvasPickResult, MmoommSceneObjectConfig, MmoommVector3 } from './contract.js';
interface ScenePickerOptions {
    canvas: HTMLCanvasElement;
    sceneObjects: MmoommSceneObjectConfig[];
    controlledObjectId: string;
    intentDistance?: number;
    resolveCameraRay(clientX: number, clientY: number): {
        origin: pc.Vec3;
        direction: pc.Vec3;
    } | null;
    resolveControlledPosition(): MmoommVector3 | null;
    resolveFlightForward(): MmoommVector3;
}
export declare const createMmoommScenePicker: (options: ScenePickerOptions) => {
    pickAt: (clientX: number, clientY: number, includeFlightPlane: boolean) => MmoommCanvasPickResult | null;
};
export {};
//# sourceMappingURL=scenePicker.d.ts.map