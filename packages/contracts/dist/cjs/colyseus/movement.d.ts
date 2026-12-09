import { z } from 'zod';
export declare const mmoommMovementCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"move_to_point">;
    target: z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"move_to_object">;
    objectId: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"stop">;
}, z.core.$strict>], "type">;
export type MmoommMovementCommand = z.infer<typeof mmoommMovementCommandSchema>;
export declare const mmoommMovementIntentSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"move_to_point">;
    target: z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, z.core.$strict>;
    seq: z.ZodNumber;
    controllerId: z.ZodString;
    fencingToken: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"move_to_object">;
    objectId: z.ZodString;
    seq: z.ZodNumber;
    controllerId: z.ZodString;
    fencingToken: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"stop">;
    seq: z.ZodNumber;
    controllerId: z.ZodString;
    fencingToken: z.ZodNumber;
}, z.core.$strict>], "type">;
export type MmoommMovementIntent = z.infer<typeof mmoommMovementIntentSchema>;
//# sourceMappingURL=movement.d.ts.map