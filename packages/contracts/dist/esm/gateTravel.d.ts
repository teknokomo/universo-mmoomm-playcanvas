import { z } from 'zod';
export declare const MMOOMM_GATE_TRAVEL_COMMAND_NAMES: readonly ["mmoomm.gate.reserve", "mmoomm.gate.commit", "mmoomm.gate.arrive", "mmoomm.gate.cancel", "mmoomm.gate.recover"];
export declare const MMOOMM_GATE_TRANSFER_STATUSES: readonly ["reserved", "committed", "recovering", "arrived", "cancelled"];
export declare const mmoommGateTravelUuidV7Schema: z.ZodString;
export declare const mmoommGateTransferStatusSchema: z.ZodEnum<{
    reserved: "reserved";
    committed: "committed";
    recovering: "recovering";
    arrived: "arrived";
    cancelled: "cancelled";
}>;
export declare const mmoommGateTravelCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.gate.reserve">;
    payload: z.ZodObject<{
        sourceGateId: z.ZodString;
        destinationGateId: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.gate.commit">;
    payload: z.ZodObject<{
        transferId: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.gate.arrive">;
    payload: z.ZodObject<{
        transferId: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.gate.cancel">;
    payload: z.ZodObject<{
        transferId: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.gate.recover">;
    payload: z.ZodObject<{
        transferId: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>], "commandName">;
export type MmoommGateTravelCommand = z.infer<typeof mmoommGateTravelCommandSchema>;
export type MmoommGateTransferStatus = z.infer<typeof mmoommGateTransferStatusSchema>;
export type MmoommGateTravelCommandResult = z.infer<typeof mmoommGateTravelCommandResultSchema>;
export declare const mmoommGateTravelCommandResultSchema: z.ZodObject<{
    transferId: z.ZodString;
    shipId: z.ZodString;
    status: z.ZodEnum<{
        reserved: "reserved";
        committed: "committed";
        recovering: "recovering";
        arrived: "arrived";
        cancelled: "cancelled";
    }>;
    sourceWorldId: z.ZodOptional<z.ZodString>;
    sourceGateId: z.ZodOptional<z.ZodString>;
    destinationWorldId: z.ZodOptional<z.ZodString>;
    destinationGateId: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const mmoommGateTravelCommandResponseSchema: z.ZodObject<{
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    status: z.ZodLiteral<"completed">;
    result: z.ZodObject<{
        transferId: z.ZodString;
        shipId: z.ZodString;
        status: z.ZodEnum<{
            reserved: "reserved";
            committed: "committed";
            recovering: "recovering";
            arrived: "arrived";
            cancelled: "cancelled";
        }>;
        sourceWorldId: z.ZodOptional<z.ZodString>;
        sourceGateId: z.ZodOptional<z.ZodString>;
        destinationWorldId: z.ZodOptional<z.ZodString>;
        destinationGateId: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>;
}, z.core.$strict>;
export declare const mmoommGateDirectoryWorldSchema: z.ZodObject<{
    worldId: z.ZodString;
    code: z.ZodString;
    nameEn: z.ZodString;
    nameRu: z.ZodString;
}, z.core.$strict>;
export declare const mmoommGateDirectoryGateSchema: z.ZodObject<{
    gateId: z.ZodString;
    code: z.ZodString;
    nameEn: z.ZodString;
    nameRu: z.ZodString;
    routeCode: z.ZodString;
    worldId: z.ZodString;
    destinationWorldId: z.ZodString;
}, z.core.$strict>;
export type MmoommGateDirectoryWorld = z.infer<typeof mmoommGateDirectoryWorldSchema>;
export type MmoommGateDirectoryGate = z.infer<typeof mmoommGateDirectoryGateSchema>;
export interface MmoommGateTravelDestination {
    sourceGateId: string;
    destinationGateId: string;
    sourceWorldId: string;
    destinationWorldId: string;
    routeCode: string;
    sourceWorldCode: string;
    destinationWorldCode: string;
    sourceWorldNameEn: string;
    sourceWorldNameRu: string;
    destinationWorldNameEn: string;
    destinationWorldNameRu: string;
    sourceGateNameEn: string;
    sourceGateNameRu: string;
    destinationGateNameEn: string;
    destinationGateNameRu: string;
}
/** Pairs only reciprocal, authorized gate rows and keeps the first travel loop scoped to Sol/Frontier. */
export declare const buildMmoommGateTravelDestinations: (gates: readonly MmoommGateDirectoryGate[], worlds: readonly MmoommGateDirectoryWorld[]) => MmoommGateTravelDestination[];
//# sourceMappingURL=gateTravel.d.ts.map