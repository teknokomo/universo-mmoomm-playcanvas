import * as pc from 'playcanvas';
import type { EconomyAsteroidState } from '@teknokomo/mmoomm-playcanvas/contracts';
import { type PlayCanvasVector3Like as Vector3Like } from '../playcanvas/engine.js';
import type { FlightControlRuntimeApi } from '../adapter/scripts.js';
interface MmoommMiningLayerOptions {
    app: pc.Application;
    canvas: HTMLCanvasElement;
    camera: pc.Entity;
    controlledObjectId: string;
    entities: Map<string, pc.Entity>;
    resolveFlightControl(): FlightControlRuntimeApi | null;
    resolveCanvasRay(clientX: number, clientY: number): {
        origin: pc.Vec3;
        direction: pc.Vec3;
    } | null;
}
export interface MmoommMiningLayer {
    pickAsteroidAt(clientX: number, clientY: number): {
        code: string;
        point: Vector3Like;
    } | null;
    playMiningFireEffect(detail: {
        asteroidCode: string;
        chunkMassesKg: number[];
        lifetimeMs: number;
        reducedMotion: boolean;
    }): void;
    updateFromState(asteroids: EconomyAsteroidState[], radiusMeters: number | null): void;
    setTarget(code: string | null, hoverCode: string | null): void;
    onTargetStateChange(listener: (state: {
        code: string;
        distanceMeters: number;
        inRange: boolean;
    } | null) => void): () => void;
    update(deltaSeconds: number): void;
    dispose(): void;
}
export declare const createMmoommMiningLayer: (options: MmoommMiningLayerOptions) => MmoommMiningLayer;
export {};
//# sourceMappingURL=layer.d.ts.map