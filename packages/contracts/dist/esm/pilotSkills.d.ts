import { z } from 'zod';
export declare const MMOOMM_PILOT_SKILL_COMMAND_NAMES: readonly ["mmoomm.pilot-skills.snapshot", "mmoomm.pilot-skills.training.start", "mmoomm.pilot-skills.training.complete", "mmoomm.pilot-skills.training.cancel"];
export declare const mmoommPilotSkillPayloadByCommand: {
    readonly 'mmoomm.pilot-skills.snapshot': z.ZodObject<{}, z.core.$strict>;
    readonly 'mmoomm.pilot-skills.training.start': z.ZodObject<{
        skillCode: z.ZodString;
    }, z.core.$strict>;
    readonly 'mmoomm.pilot-skills.training.complete': z.ZodObject<{}, z.core.$strict>;
    readonly 'mmoomm.pilot-skills.training.cancel': z.ZodObject<{}, z.core.$strict>;
};
export declare const mmoommPilotSkillRuntimeCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.pilot-skills.snapshot">;
    payload: z.ZodObject<{}, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.pilot-skills.training.start">;
    payload: z.ZodObject<{
        skillCode: z.ZodString;
    }, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.pilot-skills.training.complete">;
    payload: z.ZodObject<{}, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.pilot-skills.training.cancel">;
    payload: z.ZodObject<{}, z.core.$strict>;
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
}, z.core.$strict>], "commandName">;
export type MmoommPilotSkillRuntimeCommand = z.infer<typeof mmoommPilotSkillRuntimeCommandSchema>;
export declare const mmoommPilotSkillsSnapshotSchema: z.ZodObject<{
    catalogVersion: z.ZodNumber;
    revision: z.ZodNumber;
    serverNowMs: z.ZodNumber;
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
        level: z.ZodNumber;
        maxLevel: z.ZodLiteral<5>;
        prerequisites: z.ZodArray<z.ZodObject<{
            skillCode: z.ZodString;
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            requiredLevel: z.ZodNumber;
            currentLevel: z.ZodNumber;
            met: z.ZodBoolean;
        }, z.core.$strict>>;
        miningYieldBonusBpsPerLevel: z.ZodNumber;
        productionSpeedBonusBpsPerLevel: z.ZodNumber;
    }, z.core.$strict>>;
    training: z.ZodNullable<z.ZodObject<{
        skillCode: z.ZodString;
        skillName: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        targetLevel: z.ZodNumber;
        startedAtMs: z.ZodNumber;
        completesAtMs: z.ZodNumber;
    }, z.core.$strict>>;
    effects: z.ZodObject<{
        miningYieldBonusBps: z.ZodNumber;
        productionSpeedBonusBps: z.ZodNumber;
    }, z.core.$strict>;
}, z.core.$strict>;
export type MmoommPilotSkillsSnapshot = z.infer<typeof mmoommPilotSkillsSnapshotSchema>;
//# sourceMappingURL=pilotSkills.d.ts.map