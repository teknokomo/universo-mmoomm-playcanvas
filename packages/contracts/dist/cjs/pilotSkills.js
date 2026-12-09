"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mmoommPilotSkillsSnapshotSchema = exports.mmoommPilotSkillRuntimeCommandSchema = exports.mmoommPilotSkillPayloadByCommand = exports.MMOOMM_PILOT_SKILL_COMMAND_NAMES = void 0;
const zod_1 = require("zod");
exports.MMOOMM_PILOT_SKILL_COMMAND_NAMES = [
    'mmoomm.pilot-skills.snapshot',
    'mmoomm.pilot-skills.training.start',
    'mmoomm.pilot-skills.training.complete',
    'mmoomm.pilot-skills.training.cancel'
];
const uuidV7Schema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
const skillCodeSchema = zod_1.z
    .string()
    .min(1)
    .max(48)
    .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u);
const localizedTextSchema = zod_1.z.strictObject({
    en: zod_1.z.string().trim().min(1).max(120),
    ru: zod_1.z.string().trim().min(1).max(120)
});
const emptyPayloadSchema = zod_1.z.strictObject({});
exports.mmoommPilotSkillPayloadByCommand = {
    'mmoomm.pilot-skills.snapshot': emptyPayloadSchema,
    'mmoomm.pilot-skills.training.start': zod_1.z.strictObject({ skillCode: skillCodeSchema }),
    'mmoomm.pilot-skills.training.complete': emptyPayloadSchema,
    'mmoomm.pilot-skills.training.cancel': emptyPayloadSchema
};
const pilotSkillRuntimeCommandBase = {
    contractVersion: zod_1.z.literal(1),
    operationId: uuidV7Schema,
    scope: zod_1.z.literal('runtime')
};
exports.mmoommPilotSkillRuntimeCommandSchema = zod_1.z.discriminatedUnion('commandName', [
    zod_1.z.strictObject({
        ...pilotSkillRuntimeCommandBase,
        commandName: zod_1.z.literal('mmoomm.pilot-skills.snapshot'),
        payload: exports.mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.snapshot']
    }),
    zod_1.z.strictObject({
        ...pilotSkillRuntimeCommandBase,
        commandName: zod_1.z.literal('mmoomm.pilot-skills.training.start'),
        payload: exports.mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.training.start']
    }),
    zod_1.z.strictObject({
        ...pilotSkillRuntimeCommandBase,
        commandName: zod_1.z.literal('mmoomm.pilot-skills.training.complete'),
        payload: exports.mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.training.complete']
    }),
    zod_1.z.strictObject({
        ...pilotSkillRuntimeCommandBase,
        commandName: zod_1.z.literal('mmoomm.pilot-skills.training.cancel'),
        payload: exports.mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.training.cancel']
    })
]);
const prerequisiteProgressSchema = zod_1.z.strictObject({
    skillCode: skillCodeSchema,
    name: localizedTextSchema,
    requiredLevel: zod_1.z.number().int().min(1).max(5),
    currentLevel: zod_1.z.number().int().min(0).max(5),
    met: zod_1.z.boolean()
});
const pilotSkillSnapshotEntrySchema = zod_1.z.strictObject({
    skillCode: skillCodeSchema,
    name: localizedTextSchema,
    description: localizedTextSchema,
    level: zod_1.z.number().int().min(0).max(5),
    maxLevel: zod_1.z.literal(5),
    prerequisites: zod_1.z.array(prerequisiteProgressSchema).max(16),
    miningYieldBonusBpsPerLevel: zod_1.z.number().int().min(0).max(2_000),
    productionSpeedBonusBpsPerLevel: zod_1.z.number().int().min(0).max(2_000)
});
exports.mmoommPilotSkillsSnapshotSchema = zod_1.z.strictObject({
    catalogVersion: zod_1.z.number().int().min(1).max(2_147_483_647),
    revision: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    serverNowMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    skills: zod_1.z.array(pilotSkillSnapshotEntrySchema).min(1).max(64),
    training: zod_1.z
        .strictObject({
        skillCode: skillCodeSchema,
        skillName: localizedTextSchema,
        targetLevel: zod_1.z.number().int().min(1).max(5),
        startedAtMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
        completesAtMs: zod_1.z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
    })
        .nullable(),
    effects: zod_1.z.strictObject({
        miningYieldBonusBps: zod_1.z.number().int().min(0).max(10_000),
        productionSpeedBonusBps: zod_1.z.number().int().min(0).max(10_000)
    })
});
//# sourceMappingURL=pilotSkills.js.map