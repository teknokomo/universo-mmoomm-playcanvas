import * as z from 'zod';
export declare const MAX_MMOOMM_LOGISTICS_QUANTITY = 1000000000;
export declare const MAX_MMOOMM_LOGISTICS_CATALOG_ITEMS = 512;
export declare const MAX_MMOOMM_LOGISTICS_INVENTORY_ENTRIES = 4096;
export declare const MAX_MMOOMM_LOGISTICS_CARGO_LINES = 64;
export declare const MAX_MMOOMM_LOGISTICS_SHIPMENTS = 2048;
export declare const MAX_MMOOMM_LOGISTICS_ACTIVE_SHIPMENTS = 256;
export declare const MAX_MMOOMM_LOGISTICS_OPERATIONS = 1024;
export declare const MAX_MMOOMM_LOGISTICS_RESERVATION_MS: number;
export declare const DEFAULT_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS: number;
export declare const MIN_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS = 1000;
export declare const MAX_MMOOMM_LOGISTICS_TRANSIT_DURATION_MS: number;
export declare const MAX_MMOOMM_LOGISTICS_STATE_CHARACTERS = 4194304;
export declare const MAX_MMOOMM_LOGISTICS_OPERATION_FINGERPRINT_LENGTH = 32768;
export declare const mmoommLogisticsItemDefinitionSchema: z.ZodObject<{
    itemId: z.ZodString;
    unitId: z.ZodString;
    capacityUnitsPerUnit: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommLogisticsInventoryLineSchema: z.ZodObject<{
    itemId: z.ZodString;
    unitId: z.ZodString;
    quantity: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommLogisticsCargoLineSchema: z.ZodObject<{
    itemId: z.ZodString;
    unitId: z.ZodString;
    quantity: z.ZodNumber;
    capacityUnitsPerUnit: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommLogisticsPolicyConfigurationSchema: z.ZodObject<{
    transitDurationMs: z.ZodNumber;
}, z.core.$strict>;
export type MmoommLogisticsPolicyConfiguration = z.infer<typeof mmoommLogisticsPolicyConfigurationSchema>;
declare const logisticsShipmentSchema: z.ZodObject<{
    shipmentId: z.ZodString;
    sourceLocationId: z.ZodString;
    destinationLocationId: z.ZodString;
    cargo: z.ZodArray<z.ZodObject<{
        itemId: z.ZodString;
        unitId: z.ZodString;
        quantity: z.ZodNumber;
        capacityUnitsPerUnit: z.ZodNumber;
    }, z.core.$strict>>;
    capacityUnits: z.ZodNumber;
    status: z.ZodEnum<{
        reserved: "reserved";
        cancelled: "cancelled";
        in_transit: "in_transit";
        delivered: "delivered";
    }>;
    reservedAtMs: z.ZodNumber;
    reservationExpiresAtMs: z.ZodNumber;
    dispatchedAtMs: z.ZodOptional<z.ZodNumber>;
    deliveryAvailableAtMs: z.ZodOptional<z.ZodNumber>;
    deliveredAtMs: z.ZodOptional<z.ZodNumber>;
    cancelledAtMs: z.ZodOptional<z.ZodNumber>;
}, z.core.$strict>;
export declare const mmoommLogisticsOperationReceiptSchema: z.ZodObject<{
    operationId: z.ZodString;
    requestFingerprint: z.ZodString;
    shipmentId: z.ZodString;
    revision: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommLogisticsStateSchema: z.ZodObject<{
    ownerUserId: z.ZodUUID;
    sourceLocationId: z.ZodString;
    carrierId: z.ZodString;
    revision: z.ZodNumber;
    lastUpdatedAtMs: z.ZodNumber;
    carrierCapacityUnits: z.ZodNumber;
    itemCatalog: z.ZodArray<z.ZodObject<{
        itemId: z.ZodString;
        unitId: z.ZodString;
        capacityUnitsPerUnit: z.ZodNumber;
    }, z.core.$strict>>;
    inventory: z.ZodArray<z.ZodObject<{
        itemId: z.ZodString;
        unitId: z.ZodString;
        quantity: z.ZodNumber;
    }, z.core.$strict>>;
    shipments: z.ZodArray<z.ZodObject<{
        shipmentId: z.ZodString;
        sourceLocationId: z.ZodString;
        destinationLocationId: z.ZodString;
        cargo: z.ZodArray<z.ZodObject<{
            itemId: z.ZodString;
            unitId: z.ZodString;
            quantity: z.ZodNumber;
            capacityUnitsPerUnit: z.ZodNumber;
        }, z.core.$strict>>;
        capacityUnits: z.ZodNumber;
        status: z.ZodEnum<{
            reserved: "reserved";
            cancelled: "cancelled";
            in_transit: "in_transit";
            delivered: "delivered";
        }>;
        reservedAtMs: z.ZodNumber;
        reservationExpiresAtMs: z.ZodNumber;
        dispatchedAtMs: z.ZodOptional<z.ZodNumber>;
        deliveryAvailableAtMs: z.ZodOptional<z.ZodNumber>;
        deliveredAtMs: z.ZodOptional<z.ZodNumber>;
        cancelledAtMs: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>>;
    operations: z.ZodArray<z.ZodObject<{
        operationId: z.ZodString;
        requestFingerprint: z.ZodString;
        shipmentId: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const mmoommLogisticsSnapshotSchema: z.ZodObject<{
    ownerUserId: z.ZodUUID;
    sourceLocationId: z.ZodString;
    carrierId: z.ZodString;
    revision: z.ZodOptional<z.ZodNumber>;
    lastUpdatedAtMs: z.ZodOptional<z.ZodNumber>;
    carrierCapacityUnits: z.ZodNumber;
    itemCatalog: z.ZodArray<z.ZodObject<{
        itemId: z.ZodString;
        unitId: z.ZodString;
        capacityUnitsPerUnit: z.ZodNumber;
    }, z.core.$strict>>;
    inventory: z.ZodArray<z.ZodObject<{
        itemId: z.ZodString;
        unitId: z.ZodString;
        quantity: z.ZodNumber;
    }, z.core.$strict>>;
    shipments: z.ZodOptional<z.ZodArray<z.ZodObject<{
        shipmentId: z.ZodString;
        sourceLocationId: z.ZodString;
        destinationLocationId: z.ZodString;
        cargo: z.ZodArray<z.ZodObject<{
            itemId: z.ZodString;
            unitId: z.ZodString;
            quantity: z.ZodNumber;
            capacityUnitsPerUnit: z.ZodNumber;
        }, z.core.$strict>>;
        capacityUnits: z.ZodNumber;
        status: z.ZodEnum<{
            reserved: "reserved";
            cancelled: "cancelled";
            in_transit: "in_transit";
            delivered: "delivered";
        }>;
        reservedAtMs: z.ZodNumber;
        reservationExpiresAtMs: z.ZodNumber;
        dispatchedAtMs: z.ZodOptional<z.ZodNumber>;
        deliveryAvailableAtMs: z.ZodOptional<z.ZodNumber>;
        deliveredAtMs: z.ZodOptional<z.ZodNumber>;
        cancelledAtMs: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>>>;
    operations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        operationId: z.ZodString;
        requestFingerprint: z.ZodString;
        shipmentId: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>>;
}, z.core.$strict>;
export declare const mmoommLogisticsCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"reserve">;
    shipmentId: z.ZodString;
    destinationLocationId: z.ZodString;
    cargo: z.ZodArray<z.ZodObject<{
        itemId: z.ZodString;
        unitId: z.ZodString;
        quantity: z.ZodNumber;
    }, z.core.$strict>>;
    operationId: z.ZodString;
    actorUserId: z.ZodUUID;
    carrierId: z.ZodString;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"dispatch">;
    shipmentId: z.ZodString;
    operationId: z.ZodString;
    actorUserId: z.ZodUUID;
    carrierId: z.ZodString;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"deliver">;
    shipmentId: z.ZodString;
    operationId: z.ZodString;
    actorUserId: z.ZodUUID;
    carrierId: z.ZodString;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    shipmentId: z.ZodString;
    operationId: z.ZodString;
    actorUserId: z.ZodUUID;
    carrierId: z.ZodString;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>], "type">;
export type MmoommLogisticsItemDefinition = z.infer<typeof mmoommLogisticsItemDefinitionSchema>;
export type MmoommLogisticsInventoryLine = z.infer<typeof mmoommLogisticsInventoryLineSchema>;
export type MmoommLogisticsCargoLine = z.infer<typeof mmoommLogisticsCargoLineSchema>;
export type MmoommLogisticsShipment = z.infer<typeof logisticsShipmentSchema>;
export type MmoommLogisticsOperationReceipt = z.infer<typeof mmoommLogisticsOperationReceiptSchema>;
export type MmoommLogisticsSnapshot = z.input<typeof mmoommLogisticsSnapshotSchema>;
export type MmoommLogisticsState = z.infer<typeof mmoommLogisticsStateSchema>;
export type MmoommLogisticsCommand = z.infer<typeof mmoommLogisticsCommandSchema>;
export type MmoommLogisticsFailureCode = 'INVALID_STATE' | 'INVALID_SNAPSHOT' | 'STATE_TOO_LARGE' | 'INVALID_COMMAND' | 'INVALID_POLICY_CONFIGURATION' | 'INVALID_TIMESTAMP' | 'OWNER_MISMATCH' | 'CARRIER_SCOPE_MISMATCH' | 'SAME_LOCATION' | 'ITEM_NOT_FOUND' | 'UNIT_MISMATCH' | 'DUPLICATE_CARGO_LINE' | 'INSUFFICIENT_STOCK' | 'CAPACITY_EXCEEDED' | 'ACTIVE_SHIPMENT_LIMIT_REACHED' | 'SHIPMENT_LIMIT_REACHED' | 'SHIPMENT_NOT_FOUND' | 'SHIPMENT_ID_CONFLICT' | 'INVALID_TRANSITION' | 'TRANSIT_NOT_COMPLETE' | 'RESERVATION_EXPIRED' | 'TIMESTAMP_OUT_OF_ORDER' | 'TIMESTAMP_OVERFLOW' | 'OPERATION_ID_CONFLICT' | 'STALE_REVISION' | 'REVISION_EXHAUSTED' | 'OPERATION_LOG_FULL' | 'QUANTITY_OVERFLOW';
export type MmoommLogisticsShipmentIntent = Readonly<{
    operationId: string;
    shipmentId: string;
    occurredAtMs: number;
    ownerUserId: string;
    carrierId: string;
    sourceLocationId: string;
    destinationLocationId: string;
    cargo: readonly MmoommLogisticsCargoLine[];
    capacityUnits: number;
}>;
/** Apply all returned host commands atomically; operationId is the external-action idempotency key. */
export type MmoommLogisticsHostCommand = Readonly<{
    type: 'compare_and_set_logistics_state';
    expectedRevision: number;
    nextState: MmoommLogisticsState;
}> | (MmoommLogisticsShipmentIntent & Readonly<{
    type: 'dispatch_logistics_shipment';
}>) | (MmoommLogisticsShipmentIntent & Readonly<{
    type: 'deliver_logistics_shipment';
}>) | (MmoommLogisticsShipmentIntent & Readonly<{
    type: 'cancel_logistics_shipment';
}>);
export type MmoommLogisticsCreateResult = Readonly<{
    ok: true;
    state: MmoommLogisticsState;
}> | Readonly<{
    ok: false;
    code: Extract<MmoommLogisticsFailureCode, 'INVALID_SNAPSHOT' | 'STATE_TOO_LARGE'>;
}>;
export type MmoommLogisticsTransitionResult = Readonly<{
    ok: true;
    state: MmoommLogisticsState;
    shipment: MmoommLogisticsShipment;
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly MmoommLogisticsHostCommand[];
}> | Readonly<{
    ok: false;
    code: MmoommLogisticsFailureCode;
    hostCommands: readonly [];
}>;
/** Creates a detached immutable logistics snapshot; it performs no persistence or transport work. */
export declare const createMmoommLogisticsState: (input: MmoommLogisticsSnapshot) => MmoommLogisticsCreateResult;
/** Applies one deterministic logistics transition and returns host intents without performing I/O. */
export declare const transitionMmoommLogisticsShipment: (inputState: MmoommLogisticsState, inputCommand: MmoommLogisticsCommand, inputPolicyConfiguration?: unknown) => MmoommLogisticsTransitionResult;
export {};
//# sourceMappingURL=logisticsPolicy.d.ts.map