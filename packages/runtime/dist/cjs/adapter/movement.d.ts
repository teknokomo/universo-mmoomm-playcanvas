import type { MmoommMovementIntent, MmoommVector3 } from '@teknokomo/mmoomm-contracts/colyseus';
export type MmoommSequencedMovementIntent = MmoommMovementIntent;
export declare const createMmoommMoveToPointIntent: (target: MmoommVector3, seq: number) => MmoommSequencedMovementIntent;
export declare const createMmoommMoveToObjectIntent: (objectId: string, seq: number) => MmoommSequencedMovementIntent;
export declare const createMmoommStopIntent: (seq: number) => MmoommSequencedMovementIntent;
export declare const dropAcknowledgedMmoommPredictions: <TPrediction extends {
    seq: number;
}>(predictions: readonly TPrediction[], lastProcessedInputSeq: number) => TPrediction[];
export declare const mmoommVectorLength: (value: MmoommVector3) => number;
export declare const normalizeMmoommVector: (value: MmoommVector3) => MmoommVector3;
export declare const normalizeMmoommForward: (value: MmoommVector3, fallback?: MmoommVector3) => MmoommVector3;
export declare const addMmoommVectors: (a: MmoommVector3, b: MmoommVector3) => MmoommVector3;
export declare const scaleMmoommVector: (value: MmoommVector3, scale: number) => MmoommVector3;
export declare const dotMmoommVectors: (a: MmoommVector3, b: MmoommVector3) => number;
export declare const crossMmoommVectors: (a: MmoommVector3, b: MmoommVector3) => MmoommVector3;
//# sourceMappingURL=movement.d.ts.map