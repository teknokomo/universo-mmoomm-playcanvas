"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MMOOMM_EXPLORATION_TEXT = exports.mmoommExplorationRuntimeCommandResponseSchema = exports.mmoommExplorationJournalResponseSchema = exports.mmoommExplorationScanResponseSchema = exports.mmoommExplorationRuntimeCommandSchema = exports.mmoommExplorationCommandSchema = void 0;
const zod_1 = require("zod");
const scanPayloadSchema = zod_1.z.object({}).strict();
const journalPayloadSchema = zod_1.z.object({ limit: zod_1.z.number().int().min(1).max(100).optional() }).strict();
exports.mmoommExplorationCommandSchema = zod_1.z.discriminatedUnion('commandName', [
    zod_1.z.object({ commandName: zod_1.z.literal('mmoomm.exploration.scan'), payload: scanPayloadSchema }).strict(),
    zod_1.z.object({ commandName: zod_1.z.literal('mmoomm.exploration.journal'), payload: journalPayloadSchema }).strict()
]);
const operationIdSchema = zod_1.z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
exports.mmoommExplorationRuntimeCommandSchema = zod_1.z.discriminatedUnion('commandName', [
    zod_1.z
        .object({
        contractVersion: zod_1.z.literal(1),
        operationId: operationIdSchema,
        scope: zod_1.z.literal('runtime'),
        commandName: zod_1.z.literal('mmoomm.exploration.scan'),
        payload: scanPayloadSchema
    })
        .strict(),
    zod_1.z
        .object({
        contractVersion: zod_1.z.literal(1),
        operationId: operationIdSchema,
        scope: zod_1.z.literal('runtime'),
        commandName: zod_1.z.literal('mmoomm.exploration.journal'),
        payload: journalPayloadSchema
    })
        .strict()
]);
exports.mmoommExplorationScanResponseSchema = zod_1.z.discriminatedUnion('status', [
    zod_1.z
        .object({
        status: zod_1.z.literal('discovered'),
        name: zod_1.z.object({ en: zod_1.z.string().min(1).max(256), ru: zod_1.z.string().min(1).max(256) }).strict(),
        rewardExperience: zod_1.z.number().int().nonnegative()
    })
        .strict(),
    zod_1.z.object({ status: zod_1.z.literal('already_discovered') }).strict(),
    zod_1.z.object({ status: zod_1.z.literal('no_signal') }).strict(),
    zod_1.z.object({ status: zod_1.z.literal('control_required') }).strict(),
    zod_1.z.object({ status: zod_1.z.literal('cooldown'), retryAfterMs: zod_1.z.number().int().nonnegative() }).strict()
]);
exports.mmoommExplorationJournalResponseSchema = zod_1.z
    .object({
    journal: zod_1.z
        .array(zod_1.z
        .object({
        name: zod_1.z.object({ en: zod_1.z.string().min(1).max(256), ru: zod_1.z.string().min(1).max(256) }).strict(),
        rewardExperience: zod_1.z.number().int().nonnegative(),
        occurredAtMs: zod_1.z.number().int().nonnegative()
    })
        .strict())
        .max(100)
})
    .strict();
exports.mmoommExplorationRuntimeCommandResponseSchema = zod_1.z
    .object({
    contractVersion: zod_1.z.literal(1),
    operationId: operationIdSchema,
    status: zod_1.z.literal('completed'),
    result: zod_1.z.union([exports.mmoommExplorationScanResponseSchema, exports.mmoommExplorationJournalResponseSchema])
})
    .strict();
exports.MMOOMM_EXPLORATION_TEXT = Object.freeze({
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
});
//# sourceMappingURL=exploration.js.map