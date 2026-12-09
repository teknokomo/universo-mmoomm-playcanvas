import type { PlayCanvasRuntimeRoomCapabilities, PlayCanvasRuntimeRoomContext, PlayCanvasRuntimeRoomPolicy } from './roomContractSeam.d.ts';
export type { MmoommAabbBox, MmoommFixedTickMovementOptions, MmoommFixedTickMovementResult, MmoommMovementState, MmoommOccupiedEntity, MmoommOccupiedSphere, MmoommRoomMovementPrimitives, MmoommRoomSimulationOptions, MmoommRoomSimulationShipRuntime, MmoommRoomSimulationShipState, MmoommRoomSimulationState, MmoommRoomSimulationTick, MmoommSpawnSearchOptions, MmoommSweptBodyContact, MmoommSweptBodyContactOptions, MmoommVector3 } from './roomSimulation.d.ts';
export type { MmoommMovementCommand, MmoommMovementIntent } from '@teknokomo/mmoomm-contracts/colyseus';
export type { MmoommRoomState } from './roomSchema.d.ts';
export type { PlayCanvasRuntimeRoomCapabilities, PlayCanvasRuntimeRoomClient, PlayCanvasRuntimeRoomContext, PlayCanvasRuntimeRoomIdentityResolver, PlayCanvasRuntimeRoomPolicy } from './roomContractSeam.d.ts';
type MmoommRoomPolicyWithHostEvents = PlayCanvasRuntimeRoomPolicy & {
    onHostEvent(event: unknown, trustedActorId?: string): void;
};
/** Builds the complete MMOOMM room behavior using only the neutral host contract. */
export declare const createMmoommRoomPolicy: (context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities) => MmoommRoomPolicyWithHostEvents;
export declare const createRoomPolicy: (context: PlayCanvasRuntimeRoomContext, capabilities: PlayCanvasRuntimeRoomCapabilities) => MmoommRoomPolicyWithHostEvents;
/** Preserves MMOOMM room sharing while excluding volatile asteroid collider state from identity. */
export declare const resolveRoomIdentityConfiguration: (productConfiguration: unknown) => unknown;
//# sourceMappingURL=roomPolicy.d.ts.map