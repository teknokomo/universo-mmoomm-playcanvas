import { z } from 'zod'

const scanPayloadSchema = z.object({}).strict()
const journalPayloadSchema = z.object({ limit: z.number().int().min(1).max(100).optional() }).strict()

export const mmoommExplorationCommandSchema = z.discriminatedUnion('commandName', [
  z.object({ commandName: z.literal('mmoomm.exploration.scan'), payload: scanPayloadSchema }).strict(),
  z.object({ commandName: z.literal('mmoomm.exploration.journal'), payload: journalPayloadSchema }).strict()
])

export type MmoommExplorationCommand = z.infer<typeof mmoommExplorationCommandSchema>

const operationIdSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)

export const mmoommExplorationRuntimeCommandSchema = z.discriminatedUnion('commandName', [
  z
    .object({
      contractVersion: z.literal(1),
      operationId: operationIdSchema,
      scope: z.literal('runtime'),
      commandName: z.literal('mmoomm.exploration.scan'),
      payload: scanPayloadSchema
    })
    .strict(),
  z
    .object({
      contractVersion: z.literal(1),
      operationId: operationIdSchema,
      scope: z.literal('runtime'),
      commandName: z.literal('mmoomm.exploration.journal'),
      payload: journalPayloadSchema
    })
    .strict()
])

export type MmoommExplorationRuntimeCommand = z.infer<typeof mmoommExplorationRuntimeCommandSchema>

export const mmoommExplorationScanResponseSchema = z.discriminatedUnion('status', [
  z
    .object({
      status: z.literal('discovered'),
      name: z.object({ en: z.string().min(1).max(256), ru: z.string().min(1).max(256) }).strict(),
      rewardExperience: z.number().int().nonnegative()
    })
    .strict(),
  z.object({ status: z.literal('already_discovered') }).strict(),
  z.object({ status: z.literal('no_signal') }).strict(),
  z.object({ status: z.literal('control_required') }).strict(),
  z.object({ status: z.literal('cooldown'), retryAfterMs: z.number().int().nonnegative() }).strict()
])

export const mmoommExplorationJournalResponseSchema = z
  .object({
    journal: z
      .array(
        z
          .object({
            name: z.object({ en: z.string().min(1).max(256), ru: z.string().min(1).max(256) }).strict(),
            rewardExperience: z.number().int().nonnegative(),
            occurredAtMs: z.number().int().nonnegative()
          })
          .strict()
      )
      .max(100)
  })
  .strict()

export const mmoommExplorationRuntimeCommandResponseSchema = z
  .object({
    contractVersion: z.literal(1),
    operationId: operationIdSchema,
    status: z.literal('completed'),
    result: z.union([mmoommExplorationScanResponseSchema, mmoommExplorationJournalResponseSchema])
  })
  .strict()

export const MMOOMM_EXPLORATION_TEXT = Object.freeze({
  en: Object.freeze({
    scan: 'Scan nearby space',
    scanning: 'Scanning nearby space…',
    discovered: 'New discovery added to your journal.',
    alreadyDiscovered: 'This discovery is already in your journal.',
    noSignal: 'No new signal detected.',
    controlRequired: 'Take control of your ship before scanning.',
    cooldown: 'The scanner is recharging.',
    journal: 'Exploration journal'
  }),
  ru: Object.freeze({
    scan: 'Просканировать пространство',
    scanning: 'Сканирование пространства…',
    discovered: 'Новая находка добавлена в журнал.',
    alreadyDiscovered: 'Эта находка уже есть в журнале.',
    noSignal: 'Новых сигналов не обнаружено.',
    controlRequired: 'Возьмите управление кораблём перед сканированием.',
    cooldown: 'Сканер перезаряжается.',
    journal: 'Журнал исследований'
  })
})
