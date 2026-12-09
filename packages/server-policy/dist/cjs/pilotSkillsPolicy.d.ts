import * as z from 'zod';
export declare const MAX_MMOOMM_PILOT_SKILLS = 64;
export declare const MAX_MMOOMM_PILOT_SKILL_OPERATION_RECEIPTS = 1024;
export declare const MAX_MMOOMM_PILOT_SKILL_TRAINING_MS: number;
export declare const MAX_MMOOMM_PILOT_SKILL_BONUS_BPS = 10000;
declare const skillDefinitionSchema: z.ZodObject<{
    skillCode: z.ZodString;
    name: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    description: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    trainingMsByLevel: z.ZodArray<z.ZodNumber>;
    prerequisites: z.ZodArray<z.ZodObject<{
        skillCode: z.ZodString;
        level: z.ZodNumber;
    }, z.core.$strict>>;
    miningYieldBonusBpsPerLevel: z.ZodNumber;
    productionSpeedBonusBpsPerLevel: z.ZodNumber;
}, z.core.$strict>;
export declare const mmoommPilotSkillCatalogSchema: z.ZodObject<{
    catalogVersion: z.ZodNumber;
    skills: z.ZodArray<z.ZodObject<{
        skillCode: z.ZodString;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        description: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        trainingMsByLevel: z.ZodArray<z.ZodNumber>;
        prerequisites: z.ZodArray<z.ZodObject<{
            skillCode: z.ZodString;
            level: z.ZodNumber;
        }, z.core.$strict>>;
        miningYieldBonusBpsPerLevel: z.ZodNumber;
        productionSpeedBonusBpsPerLevel: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommPilotSkillCatalog = z.infer<typeof mmoommPilotSkillCatalogSchema>;
export type MmoommPilotSkillDefinition = z.infer<typeof skillDefinitionSchema>;
export declare const mmoommPilotSkillsStateSchema: z.ZodObject<{
    pilotId: z.ZodUUID;
    catalogVersion: z.ZodNumber;
    revision: z.ZodNumber;
    updatedAtMs: z.ZodNumber;
    skills: z.ZodReadonly<z.ZodArray<z.ZodObject<{
        skillCode: z.ZodString;
        level: z.ZodNumber;
    }, z.core.$strict>>>;
    training: z.ZodNullable<z.ZodObject<{
        skillCode: z.ZodString;
        targetLevel: z.ZodNumber;
        startedAtMs: z.ZodNumber;
        completesAtMs: z.ZodNumber;
    }, z.core.$strict>>;
    operations: z.ZodReadonly<z.ZodArray<z.ZodObject<{
        operationId: z.ZodUUID;
        requestFingerprint: z.ZodString;
        revision: z.ZodNumber;
    }, z.core.$strict>>>;
}, z.core.$strict>;
export type MmoommPilotSkillsState = z.infer<typeof mmoommPilotSkillsStateSchema>;
export declare const mmoommPilotSkillOperationSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"start">;
    skillCode: z.ZodString;
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"complete">;
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"cancel">;
    operationId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    nowMs: z.ZodNumber;
}, z.core.$strict>], "type">;
export type MmoommPilotSkillOperation = z.infer<typeof mmoommPilotSkillOperationSchema>;
export type MmoommPilotSkillEffects = Readonly<{
    catalogVersion: number;
    stateRevision: number;
    miningYieldBonusBps: number;
    productionSpeedBonusBps: number;
}>;
export type MmoommPilotSkillFailureCode = 'INVALID_CATALOG' | 'INVALID_STATE' | 'INVALID_OPERATION' | 'CATALOG_VERSION_MISMATCH' | 'REVISION_CONFLICT' | 'REVISION_EXHAUSTED' | 'OPERATION_ID_CONFLICT' | 'OPERATION_LOG_FULL' | 'SKILL_NOT_FOUND' | 'SKILL_MAX_LEVEL' | 'PREREQUISITE_NOT_MET' | 'TRAINING_ALREADY_ACTIVE' | 'TRAINING_NOT_ACTIVE' | 'TRAINING_NOT_READY' | 'TIMESTAMP_OUT_OF_ORDER' | 'TIMESTAMP_OVERFLOW';
export type MmoommPilotSkillPolicyResult<T> = Readonly<{
    ok: true;
    value: T;
}> | Readonly<{
    ok: false;
    code: MmoommPilotSkillFailureCode;
}>;
export type MmoommPilotSkillHostCommand = Readonly<{
    type: 'compare_and_set_pilot_skills_state';
    expectedRevision: number;
    nextState: MmoommPilotSkillsState;
}>;
export type MmoommPilotSkillTransitionResult = Readonly<{
    ok: true;
    state: MmoommPilotSkillsState;
    changed: boolean;
    replayed: boolean;
    hostCommands: readonly MmoommPilotSkillHostCommand[];
}> | Readonly<{
    ok: false;
    code: MmoommPilotSkillFailureCode;
}>;
export declare const createMmoommPilotSkillsState: (input: Readonly<{
    pilotId: string;
    catalog: unknown;
    nowMs: number;
    initialLevels?: Readonly<Record<string, number>>;
}>) => MmoommPilotSkillPolicyResult<MmoommPilotSkillsState>;
export declare const transitionMmoommPilotSkills: (input: Readonly<{
    state: unknown;
    catalog: unknown;
    operation: unknown;
}>) => MmoommPilotSkillTransitionResult;
export declare const calculateMmoommPilotSkillEffects: (input: Readonly<{
    state: unknown;
    catalog: unknown;
}>) => MmoommPilotSkillPolicyResult<MmoommPilotSkillEffects>;
export {};
//# sourceMappingURL=pilotSkillsPolicy.d.ts.map