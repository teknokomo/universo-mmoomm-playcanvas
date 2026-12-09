import { z } from 'zod';
export declare const MMOOMM_SHIP_INTEGRITY_UPDATED_MESSAGE_TYPE: "mmoomm_ship_integrity_updated";
export declare const mmoommShipIntegrityUpdatedMessageSchema: z.ZodObject<{
    operationId: z.ZodString;
    shipId: z.ZodString;
    revision: z.ZodNumber;
    integrity: z.ZodNumber;
    maxIntegrity: z.ZodNumber;
    disabled: z.ZodBoolean;
}, z.core.$strict>;
export type MmoommShipIntegrityUpdatedMessage = z.infer<typeof mmoommShipIntegrityUpdatedMessageSchema>;
//# sourceMappingURL=shipIntegrity.d.ts.map