"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.mergeMmoommPilotPreferencesTransferRecord = exports.projectMmoommPilotPreferencesTransferRecord = exports.mmoommPilotPreferencesTransferRecordSchema = void 0;
const z = __importStar(require("zod"));
const onboardingPolicy_1 = require("./onboardingPolicy");
const MAX_SOURCE_PROFILE_STATE_BYTES = 256 * 1024;
const uuidSchema = z.uuid();
const profileIdSchema = z.uuidv7();
const profileRevisionSchema = z.union([
    z.number().int().nonnegative().safe(),
    z
        .string()
        .regex(/^(?:0|[1-9]\d*)$/u)
        .transform(Number)
        .pipe(z.number().int().nonnegative().safe())
]);
const settingsSchema = z.strictObject({
    locale: z.enum(['en', 'ru']),
    theme: z.enum(['system', 'light', 'dark']),
    cameraSensitivity: z.number().int().min(25).max(200)
});
exports.mmoommPilotPreferencesTransferRecordSchema = z.strictObject({
    profileId: profileIdSchema,
    ownerUserId: uuidSchema,
    settingsConfigured: z.boolean(),
    locale: settingsSchema.shape.locale,
    theme: settingsSchema.shape.theme,
    cameraSensitivity: settingsSchema.shape.cameraSensitivity
});
/** Projects only non-sensitive pilot preferences from an authenticated user's persisted profile. */
const projectMmoommPilotPreferencesTransferRecord = (input) => {
    const parsedInput = z
        .strictObject({
        profileId: profileIdSchema,
        ownerUserId: uuidSchema,
        authenticatedUserId: uuidSchema,
        profileRevision: profileRevisionSchema,
        stateJson: z.string().max(MAX_SOURCE_PROFILE_STATE_BYTES)
    })
        .safeParse(input);
    if (!parsedInput.success)
        return { ok: false, code: 'INVALID_SOURCE_PROFILE' };
    const ownerUserId = parsedInput.data.ownerUserId.toLowerCase();
    if (ownerUserId !== parsedInput.data.authenticatedUserId.toLowerCase()) {
        return { ok: false, code: 'SOURCE_PROFILE_OWNER_MISMATCH' };
    }
    if (new TextEncoder().encode(parsedInput.data.stateJson).byteLength > MAX_SOURCE_PROFILE_STATE_BYTES) {
        return { ok: false, code: 'INVALID_SOURCE_PROFILE' };
    }
    let decodedState;
    try {
        decodedState = JSON.parse(parsedInput.data.stateJson);
    }
    catch {
        return { ok: false, code: 'INVALID_SOURCE_PROFILE' };
    }
    const state = onboardingPolicy_1.mmoommOnboardingStateSchema.safeParse(decodedState);
    if (!state.success || state.data.ownerUserId.toLowerCase() !== ownerUserId || state.data.revision !== parsedInput.data.profileRevision) {
        return { ok: false, code: 'INVALID_SOURCE_PROFILE' };
    }
    return {
        ok: true,
        value: {
            profileId: parsedInput.data.profileId.toLowerCase(),
            ownerUserId,
            settingsConfigured: state.data.settingsConfigured,
            ...state.data.settings
        }
    };
};
exports.projectMmoommPilotPreferencesTransferRecord = projectMmoommPilotPreferencesTransferRecord;
/** Merges imported preferences while preserving target onboarding progress and operation receipts. */
const mergeMmoommPilotPreferencesTransferRecord = (input) => {
    const parsedInput = z
        .strictObject({
        record: exports.mmoommPilotPreferencesTransferRecordSchema,
        targetOwnerUserId: uuidSchema,
        targetState: z.unknown().nullable()
    })
        .safeParse(input);
    if (!parsedInput.success)
        return { ok: false, code: 'INVALID_TRANSFER_RECORD' };
    const targetOwnerUserId = parsedInput.data.targetOwnerUserId.toLowerCase();
    let targetState;
    if (parsedInput.data.targetState === null) {
        targetState = (0, onboardingPolicy_1.createMmoommOnboardingState)({ ownerUserId: targetOwnerUserId });
    }
    else {
        const parsedState = onboardingPolicy_1.mmoommOnboardingStateSchema.safeParse(parsedInput.data.targetState);
        if (!parsedState.success || parsedState.data.ownerUserId.toLowerCase() !== targetOwnerUserId) {
            return { ok: false, code: 'INVALID_TARGET_PROFILE' };
        }
        targetState = parsedState.data;
    }
    const record = parsedInput.data.record;
    const nextSettings = {
        locale: record.locale,
        theme: record.theme,
        cameraSensitivity: record.cameraSensitivity
    };
    const changed = targetState.settingsConfigured !== record.settingsConfigured ||
        targetState.settings.locale !== nextSettings.locale ||
        targetState.settings.theme !== nextSettings.theme ||
        targetState.settings.cameraSensitivity !== nextSettings.cameraSensitivity;
    if (!changed)
        return { ok: true, value: targetState, changed: false };
    if (targetState.revision >= Number.MAX_SAFE_INTEGER)
        return { ok: false, code: 'INVALID_TARGET_PROFILE' };
    const nextState = onboardingPolicy_1.mmoommOnboardingStateSchema.safeParse({
        ...targetState,
        revision: targetState.revision + 1,
        settingsConfigured: record.settingsConfigured,
        settings: nextSettings
    });
    if (!nextState.success)
        return { ok: false, code: 'INVALID_TARGET_PROFILE' };
    return { ok: true, value: nextState.data, changed: true };
};
exports.mergeMmoommPilotPreferencesTransferRecord = mergeMmoommPilotPreferencesTransferRecord;
//# sourceMappingURL=pilotPreferencesTransfer.js.map