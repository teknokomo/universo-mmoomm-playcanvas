import { z } from 'zod'

export const MMOOMM_PILOT_SKILL_COMMAND_NAMES = [
  'mmoomm.pilot-skills.snapshot',
  'mmoomm.pilot-skills.training.start',
  'mmoomm.pilot-skills.training.complete',
  'mmoomm.pilot-skills.training.cancel'
] as const

const uuidV7Schema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
const skillCodeSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u)
const localizedTextSchema = z.strictObject({
  en: z.string().trim().min(1).max(120),
  ru: z.string().trim().min(1).max(120)
})

const emptyPayloadSchema = z.strictObject({})

export const mmoommPilotSkillPayloadByCommand = {
  'mmoomm.pilot-skills.snapshot': emptyPayloadSchema,
  'mmoomm.pilot-skills.training.start': z.strictObject({ skillCode: skillCodeSchema }),
  'mmoomm.pilot-skills.training.complete': emptyPayloadSchema,
  'mmoomm.pilot-skills.training.cancel': emptyPayloadSchema
} as const

const pilotSkillRuntimeCommandBase = {
  contractVersion: z.literal(1),
  operationId: uuidV7Schema,
  scope: z.literal('runtime')
} as const

export const mmoommPilotSkillRuntimeCommandSchema = z.discriminatedUnion('commandName', [
  z.strictObject({
    ...pilotSkillRuntimeCommandBase,
    commandName: z.literal('mmoomm.pilot-skills.snapshot'),
    payload: mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.snapshot']
  }),
  z.strictObject({
    ...pilotSkillRuntimeCommandBase,
    commandName: z.literal('mmoomm.pilot-skills.training.start'),
    payload: mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.training.start']
  }),
  z.strictObject({
    ...pilotSkillRuntimeCommandBase,
    commandName: z.literal('mmoomm.pilot-skills.training.complete'),
    payload: mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.training.complete']
  }),
  z.strictObject({
    ...pilotSkillRuntimeCommandBase,
    commandName: z.literal('mmoomm.pilot-skills.training.cancel'),
    payload: mmoommPilotSkillPayloadByCommand['mmoomm.pilot-skills.training.cancel']
  })
])

export type MmoommPilotSkillRuntimeCommand = z.infer<typeof mmoommPilotSkillRuntimeCommandSchema>

const prerequisiteProgressSchema = z.strictObject({
  skillCode: skillCodeSchema,
  name: localizedTextSchema,
  requiredLevel: z.number().int().min(1).max(5),
  currentLevel: z.number().int().min(0).max(5),
  met: z.boolean()
})

const pilotSkillSnapshotEntrySchema = z.strictObject({
  skillCode: skillCodeSchema,
  name: localizedTextSchema,
  description: localizedTextSchema,
  level: z.number().int().min(0).max(5),
  maxLevel: z.literal(5),
  prerequisites: z.array(prerequisiteProgressSchema).max(16),
  miningYieldBonusBpsPerLevel: z.number().int().min(0).max(2_000),
  productionSpeedBonusBpsPerLevel: z.number().int().min(0).max(2_000)
})

export const mmoommPilotSkillsSnapshotSchema = z.strictObject({
  catalogVersion: z.number().int().min(1).max(2_147_483_647),
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  serverNowMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  skills: z.array(pilotSkillSnapshotEntrySchema).min(1).max(64),
  training: z
    .strictObject({
      skillCode: skillCodeSchema,
      skillName: localizedTextSchema,
      targetLevel: z.number().int().min(1).max(5),
      startedAtMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
      completesAtMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
    })
    .nullable(),
  effects: z.strictObject({
    miningYieldBonusBps: z.number().int().min(0).max(10_000),
    productionSpeedBonusBps: z.number().int().min(0).max(10_000)
  })
})

export type MmoommPilotSkillsSnapshot = z.infer<typeof mmoommPilotSkillsSnapshotSchema>
