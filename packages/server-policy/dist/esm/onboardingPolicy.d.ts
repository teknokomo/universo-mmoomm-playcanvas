import * as z from 'zod';
export declare const MMOOMM_ONBOARDING_MAX_STEPS = 64;
export declare const MMOOMM_ONBOARDING_MAX_OPERATIONS = 256;
export declare const mmoommOnboardingSettingsSchema: z.ZodObject<{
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
export declare const mmoommOnboardingStateSchema: z.ZodObject<{
    ownerUserId: z.ZodUUID;
    revision: z.ZodNumber;
    selection: z.ZodObject<{
        avatarCode: z.ZodNullable<z.ZodString>;
        shipModelCode: z.ZodNullable<z.ZodString>;
        worldCode: z.ZodNullable<z.ZodString>;
    }, z.core.$strict>;
    training: z.ZodObject<{
        status: z.ZodEnum<{
            completed: "completed";
            not_started: "not_started";
            in_progress: "in_progress";
            skipped: "skipped";
        }>;
        currentStepId: z.ZodNullable<z.ZodString>;
        completedStepIds: z.ZodArray<z.ZodString>;
    }, z.core.$strict>;
    settingsConfigured: z.ZodBoolean;
    settings: z.ZodObject<{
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
    operations: z.ZodArray<z.ZodObject<{
        operationId: z.ZodUUID;
        requestFingerprint: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommOnboardingSettings = z.infer<typeof mmoommOnboardingSettingsSchema>;
export type MmoommOnboardingState = z.infer<typeof mmoommOnboardingStateSchema>;
declare const operationSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    type: z.ZodLiteral<"select-start">;
    avatarCode: z.ZodString;
    shipModelCode: z.ZodString;
    worldCode: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    type: z.ZodLiteral<"training-resume">;
}, z.core.$strict>, z.ZodObject<{
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    type: z.ZodLiteral<"training-skip">;
}, z.core.$strict>, z.ZodObject<{
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    type: z.ZodLiteral<"training-replay">;
}, z.core.$strict>, z.ZodObject<{
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    type: z.ZodLiteral<"training-complete-step">;
    stepId: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    type: z.ZodLiteral<"settings-update">;
    settings: z.ZodObject<{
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
}, z.core.$strict>], "type">;
export type MmoommOnboardingOperation = z.infer<typeof operationSchema>;
export declare const mmoommOnboardingCatalogSchema: z.ZodObject<{
    avatarCodes: z.ZodArray<z.ZodString>;
    shipModelCodes: z.ZodArray<z.ZodString>;
    worldCodes: z.ZodArray<z.ZodString>;
    trainingStepIds: z.ZodArray<z.ZodString>;
}, z.core.$strict>;
export type MmoommOnboardingCatalog = z.infer<typeof mmoommOnboardingCatalogSchema>;
export type MmoommOnboardingTransition = Readonly<{
    ok: true;
    changed: boolean;
    state: MmoommOnboardingState;
    hostCommands: readonly Readonly<{
        type: 'compare_and_set_onboarding_state';
        expectedRevision: number;
        nextState: MmoommOnboardingState;
    }>[];
}> | Readonly<{
    ok: false;
    reason: 'forbidden' | 'conflict' | 'invalid_catalog' | 'invalid_state' | 'ledger_full';
}>;
export declare const createMmoommOnboardingState: (input: {
    ownerUserId: string;
    locale?: "en" | "ru";
    theme?: "system" | "light" | "dark";
    cameraSensitivity?: number;
}) => MmoommOnboardingState;
/** Pure player-owned onboarding transition. Host catalogs and actor identity must be resolved by Platformo. */
export declare const transitionMmoommOnboarding: (input: {
    state: unknown;
    actorUserId: string;
    catalog: unknown;
    operation: unknown;
}) => MmoommOnboardingTransition;
export {};
//# sourceMappingURL=onboardingPolicy.d.ts.map