import { z } from 'zod';
export declare const mmoommExplorationCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.exploration.scan">;
    payload: z.ZodObject<{}, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    commandName: z.ZodLiteral<"mmoomm.exploration.journal">;
    payload: z.ZodObject<{
        limit: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>;
}, z.core.$strict>], "commandName">;
export type MmoommExplorationCommand = z.infer<typeof mmoommExplorationCommandSchema>;
export declare const mmoommExplorationRuntimeCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
    commandName: z.ZodLiteral<"mmoomm.exploration.scan">;
    payload: z.ZodObject<{}, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    scope: z.ZodLiteral<"runtime">;
    commandName: z.ZodLiteral<"mmoomm.exploration.journal">;
    payload: z.ZodObject<{
        limit: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>;
}, z.core.$strict>], "commandName">;
export type MmoommExplorationRuntimeCommand = z.infer<typeof mmoommExplorationRuntimeCommandSchema>;
export declare const mmoommExplorationScanResponseSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    status: z.ZodLiteral<"discovered">;
    name: z.ZodObject<{
        en: z.ZodString;
        ru: z.ZodString;
    }, z.core.$strict>;
    rewardExperience: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    status: z.ZodLiteral<"already_discovered">;
}, z.core.$strict>, z.ZodObject<{
    status: z.ZodLiteral<"no_signal">;
}, z.core.$strict>, z.ZodObject<{
    status: z.ZodLiteral<"control_required">;
}, z.core.$strict>, z.ZodObject<{
    status: z.ZodLiteral<"cooldown">;
    retryAfterMs: z.ZodNumber;
}, z.core.$strict>], "status">;
export declare const mmoommExplorationJournalResponseSchema: z.ZodObject<{
    journal: z.ZodArray<z.ZodObject<{
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        rewardExperience: z.ZodNumber;
        occurredAtMs: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const mmoommExplorationRuntimeCommandResponseSchema: z.ZodObject<{
    contractVersion: z.ZodLiteral<1>;
    operationId: z.ZodString;
    status: z.ZodLiteral<"completed">;
    result: z.ZodUnion<readonly [z.ZodDiscriminatedUnion<[z.ZodObject<{
        status: z.ZodLiteral<"discovered">;
        name: z.ZodObject<{
            en: z.ZodString;
            ru: z.ZodString;
        }, z.core.$strict>;
        rewardExperience: z.ZodNumber;
    }, z.core.$strict>, z.ZodObject<{
        status: z.ZodLiteral<"already_discovered">;
    }, z.core.$strict>, z.ZodObject<{
        status: z.ZodLiteral<"no_signal">;
    }, z.core.$strict>, z.ZodObject<{
        status: z.ZodLiteral<"control_required">;
    }, z.core.$strict>, z.ZodObject<{
        status: z.ZodLiteral<"cooldown">;
        retryAfterMs: z.ZodNumber;
    }, z.core.$strict>], "status">, z.ZodObject<{
        journal: z.ZodArray<z.ZodObject<{
            name: z.ZodObject<{
                en: z.ZodString;
                ru: z.ZodString;
            }, z.core.$strict>;
            rewardExperience: z.ZodNumber;
            occurredAtMs: z.ZodNumber;
        }, z.core.$strict>>;
    }, z.core.$strict>]>;
}, z.core.$strict>;
export declare const MMOOMM_EXPLORATION_TEXT: Readonly<{
    en: Readonly<{
        scan: "Scan nearby space";
        scanning: "Scanning nearby space…";
        discovered: "New discovery added to your journal.";
        alreadyDiscovered: "This discovery is already in your journal.";
        noSignal: "No new signal detected.";
        controlRequired: "Take control of your ship before scanning.";
        cooldown: "The scanner is recharging.";
        journal: "Exploration journal";
    }>;
    ru: Readonly<{
        scan: "Просканировать пространство";
        scanning: "Сканирование пространства…";
        discovered: "Новая находка добавлена в журнал.";
        alreadyDiscovered: "Эта находка уже есть в журнале.";
        noSignal: "Новых сигналов не обнаружено.";
        controlRequired: "Возьмите управление кораблём перед сканированием.";
        cooldown: "Сканер перезаряжается.";
        journal: "Журнал исследований";
    }>;
}>;
//# sourceMappingURL=exploration.d.ts.map