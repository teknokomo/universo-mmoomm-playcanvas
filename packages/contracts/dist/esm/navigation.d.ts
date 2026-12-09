import { z } from 'zod';
export declare const MMOOMM_NAVIGATION_COMMAND_NAME: "mmoomm.navigation.snapshot";
export declare const mmoommNavigationUuidV7Schema: z.ZodString;
export declare const mmoommNavigationCommandSchema: z.ZodObject<{
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
    commandName: z.ZodLiteral<"mmoomm.navigation.snapshot">;
    payload: z.ZodObject<{}, z.core.$strict>;
}, z.core.$strict>;
export declare const mmoommNavigationWorldSchema: z.ZodObject<{
    id: z.ZodString;
    code: z.ZodString;
    name: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    isCurrent: z.ZodBoolean;
}, z.core.$strict>;
export declare const mmoommNavigationTransferSchema: z.ZodObject<{
    id: z.ZodString;
    sourceGateId: z.ZodString;
    destinationGateId: z.ZodString;
    status: z.ZodEnum<{
        reserved: "reserved";
        committed: "committed";
        recovering: "recovering";
    }>;
}, z.core.$strict>;
export declare const mmoommNavigationGateSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    routeCode: z.ZodString;
    destinationGateId: z.ZodString;
    destinationWorldId: z.ZodString;
    destinationWorldName: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    distance: z.ZodNumber;
    interactionRange: z.ZodNumber;
    inRange: z.ZodBoolean;
}, z.core.$strict>;
export declare const mmoommNavigationSnapshotResultSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    status: z.ZodLiteral<"ship_required">;
    worlds: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        code: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        isCurrent: z.ZodBoolean;
    }, z.core.$strict>>;
    gates: z.ZodTuple<[], null>;
}, z.core.$strict>, z.ZodObject<{
    status: z.ZodLiteral<"session_unavailable">;
    gates: z.ZodTuple<[], null>;
    shipName: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    currentWorld: z.ZodObject<{
        id: z.ZodString;
        code: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        isCurrent: z.ZodBoolean;
    }, z.core.$strict>;
    worlds: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        code: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        isCurrent: z.ZodBoolean;
    }, z.core.$strict>>;
    activeTransfer: z.ZodNullable<z.ZodObject<{
        id: z.ZodString;
        sourceGateId: z.ZodString;
        destinationGateId: z.ZodString;
        status: z.ZodEnum<{
            reserved: "reserved";
            committed: "committed";
            recovering: "recovering";
        }>;
    }, z.core.$strict>>;
    hasPilotControl: z.ZodBoolean;
}, z.core.$strict>, z.ZodObject<{
    status: z.ZodLiteral<"ready">;
    gates: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        routeCode: z.ZodString;
        destinationGateId: z.ZodString;
        destinationWorldId: z.ZodString;
        destinationWorldName: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        distance: z.ZodNumber;
        interactionRange: z.ZodNumber;
        inRange: z.ZodBoolean;
    }, z.core.$strict>>;
    shipName: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    currentWorld: z.ZodObject<{
        id: z.ZodString;
        code: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        isCurrent: z.ZodBoolean;
    }, z.core.$strict>;
    worlds: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        code: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        isCurrent: z.ZodBoolean;
    }, z.core.$strict>>;
    activeTransfer: z.ZodNullable<z.ZodObject<{
        id: z.ZodString;
        sourceGateId: z.ZodString;
        destinationGateId: z.ZodString;
        status: z.ZodEnum<{
            reserved: "reserved";
            committed: "committed";
            recovering: "recovering";
        }>;
    }, z.core.$strict>>;
    hasPilotControl: z.ZodBoolean;
}, z.core.$strict>], "status">;
export declare const mmoommNavigationSnapshotResponseSchema: z.ZodObject<{
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    status: z.ZodLiteral<"completed">;
    result: z.ZodDiscriminatedUnion<[z.ZodObject<{
        status: z.ZodLiteral<"ship_required">;
        worlds: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            code: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            isCurrent: z.ZodBoolean;
        }, z.core.$strict>>;
        gates: z.ZodTuple<[], null>;
    }, z.core.$strict>, z.ZodObject<{
        status: z.ZodLiteral<"session_unavailable">;
        gates: z.ZodTuple<[], null>;
        shipName: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        currentWorld: z.ZodObject<{
            id: z.ZodString;
            code: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            isCurrent: z.ZodBoolean;
        }, z.core.$strict>;
        worlds: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            code: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            isCurrent: z.ZodBoolean;
        }, z.core.$strict>>;
        activeTransfer: z.ZodNullable<z.ZodObject<{
            id: z.ZodString;
            sourceGateId: z.ZodString;
            destinationGateId: z.ZodString;
            status: z.ZodEnum<{
                reserved: "reserved";
                committed: "committed";
                recovering: "recovering";
            }>;
        }, z.core.$strict>>;
        hasPilotControl: z.ZodBoolean;
    }, z.core.$strict>, z.ZodObject<{
        status: z.ZodLiteral<"ready">;
        gates: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            routeCode: z.ZodString;
            destinationGateId: z.ZodString;
            destinationWorldId: z.ZodString;
            destinationWorldName: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            distance: z.ZodNumber;
            interactionRange: z.ZodNumber;
            inRange: z.ZodBoolean;
        }, z.core.$strict>>;
        shipName: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        currentWorld: z.ZodObject<{
            id: z.ZodString;
            code: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            isCurrent: z.ZodBoolean;
        }, z.core.$strict>;
        worlds: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            code: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            isCurrent: z.ZodBoolean;
        }, z.core.$strict>>;
        activeTransfer: z.ZodNullable<z.ZodObject<{
            id: z.ZodString;
            sourceGateId: z.ZodString;
            destinationGateId: z.ZodString;
            status: z.ZodEnum<{
                reserved: "reserved";
                committed: "committed";
                recovering: "recovering";
            }>;
        }, z.core.$strict>>;
        hasPilotControl: z.ZodBoolean;
    }, z.core.$strict>], "status">;
}, z.core.$strict>;
export type MmoommNavigationWorld = z.infer<typeof mmoommNavigationWorldSchema>;
export type MmoommNavigationTransfer = z.infer<typeof mmoommNavigationTransferSchema>;
export type MmoommNavigationGate = z.infer<typeof mmoommNavigationGateSchema>;
export type MmoommNavigationSnapshotResult = z.infer<typeof mmoommNavigationSnapshotResultSchema>;
export type MmoommNavigationActiveTransfer = MmoommNavigationTransfer;
export type MmoommNavigationSnapshot = MmoommNavigationSnapshotResult;
//# sourceMappingURL=navigation.d.ts.map