import * as z from 'zod';
import { mmoommOnboardingStateSchema } from './onboardingPolicy.d.ts';
export declare const mmoommPilotPreferencesTransferRecordSchema: z.ZodObject<{
    profileId: z.ZodUUID;
    ownerUserId: z.ZodUUID;
    settingsConfigured: z.ZodBoolean;
    locale: z.ZodEnum<{
        en: "en";
        ru: "ru";
    }>;
    theme: z.ZodEnum<{
        system: "system";
        light: "light";
        dark: "dark";
    }>;
    cameraSensitivity: z.ZodNumber;
}, z.core.$strict>;
export type MmoommPilotPreferencesTransferRecord = z.infer<typeof mmoommPilotPreferencesTransferRecordSchema>;
export type MmoommPilotPreferencesTransferResult<T> = Readonly<{
    ok: true;
    value: T;
    changed?: boolean;
}> | Readonly<{
    ok: false;
    code: 'INVALID_SOURCE_PROFILE' | 'SOURCE_PROFILE_OWNER_MISMATCH' | 'INVALID_TRANSFER_RECORD' | 'INVALID_TARGET_PROFILE';
}>;
/** Projects only non-sensitive pilot preferences from an authenticated user's persisted profile. */
export declare const projectMmoommPilotPreferencesTransferRecord: (input: unknown) => MmoommPilotPreferencesTransferResult<MmoommPilotPreferencesTransferRecord>;
/** Merges imported preferences while preserving target onboarding progress and operation receipts. */
export declare const mergeMmoommPilotPreferencesTransferRecord: (input: unknown) => MmoommPilotPreferencesTransferResult<ReturnType<typeof mmoommOnboardingStateSchema.parse>>;
//# sourceMappingURL=pilotPreferencesTransfer.d.ts.map