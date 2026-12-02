import type { EconomyAsteroidState } from '@teknokomo/mmoomm-playcanvas/contracts';
import type { MmoommVector3 } from '../adapter/contract.js';
export interface MmoommMiningUpdateDetail {
    asteroids?: EconomyAsteroidState[];
    radiusMeters?: number | null;
}
export interface MmoommMiningTargetDetail {
    code?: string | null;
    hoverCode?: string | null;
}
export interface MmoommMiningTargetState {
    code: string | null;
    distanceMeters?: number;
    inRange?: boolean;
}
export interface MmoommMiningEffectDetail {
    asteroidCode: string;
    chunkMassesKg: number[];
    lifetimeMs: number;
    reducedMotion: boolean;
}
export type MmoommControlCanvas = HTMLCanvasElement & {
    __playcanvasMoveToTarget?: (target: MmoommVector3 | null, objectId?: string) => void;
    __playcanvasPickAt?: (clientX: number, clientY: number, includeFlightPlane: boolean) => {
        point: MmoommVector3;
        objectId?: string;
    } | null;
    __playcanvasPickAsteroid?: (clientX: number, clientY: number) => {
        code: string;
        point: MmoommVector3;
    } | null;
    __playcanvasPlayMiningEffect?: (detail: MmoommMiningEffectDetail) => void;
};
//# sourceMappingURL=contract.d.ts.map