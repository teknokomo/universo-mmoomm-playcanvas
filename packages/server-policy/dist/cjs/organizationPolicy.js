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
exports.transitionMmoommOrganizationState = exports.createMmoommOrganizationState = exports.mmoommOrganizationSnapshotSchema = exports.MAX_MMOOMM_ORGANIZATION_INVITATION_LIFETIME_MS = exports.MAX_MMOOMM_ORGANIZATION_CAPACITY = exports.MAX_MMOOMM_ORGANIZATION_STORAGE_QUANTITY = exports.MAX_MMOOMM_ORGANIZATION_STORAGE_ITEMS = exports.MAX_MMOOMM_ORGANIZATION_INVITATIONS = exports.MAX_MMOOMM_ORGANIZATION_MEMBERS = void 0;
const z = __importStar(require("zod"));
exports.MAX_MMOOMM_ORGANIZATION_MEMBERS = 100;
exports.MAX_MMOOMM_ORGANIZATION_INVITATIONS = 500;
exports.MAX_MMOOMM_ORGANIZATION_STORAGE_ITEMS = 256;
exports.MAX_MMOOMM_ORGANIZATION_STORAGE_QUANTITY = 1_000_000_000;
exports.MAX_MMOOMM_ORGANIZATION_CAPACITY = 1_000_000_000;
exports.MAX_MMOOMM_ORGANIZATION_INVITATION_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
const uuidV7Schema = z.uuidv7();
const userIdSchema = z.uuid();
const timestampSchema = z.number().int().min(0).max(MAX_SAFE_INTEGER);
const roleSchema = z.enum(['owner', 'manager', 'member']);
const assignableRoleSchema = z.enum(['manager', 'member']);
const resourceCodeSchema = z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Z][A-Z0-9_-]{0,63}$/u);
const unitCodeSchema = z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z][A-Za-z0-9_-]{0,31}$/u);
const quantitySchema = z.number().int().min(0).max(exports.MAX_MMOOMM_ORGANIZATION_STORAGE_QUANTITY);
const positiveQuantitySchema = quantitySchema.min(1);
const hasControlCharacter = (value) => {
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        if (code <= 0x1f || code === 0x7f)
            return true;
    }
    return false;
};
const hasDescriptionControlCharacter = (value) => {
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        if (code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f) || code === 0x7f)
            return true;
    }
    return false;
};
const memberSchema = z
    .strictObject({
    membershipId: uuidV7Schema,
    userId: userIdSchema,
    role: roleSchema,
    status: z.enum(['active', 'removed']),
    joinedAtMs: timestampSchema,
    removedAtMs: timestampSchema.nullable()
})
    .superRefine((member, context) => {
    if ((member.status === 'active') !== (member.removedAtMs === null)) {
        context.addIssue({ code: 'custom', path: ['removedAtMs'], message: 'Membership status timestamp is invalid.' });
    }
});
const invitationSchema = z
    .strictObject({
    invitationId: uuidV7Schema,
    invitedUserId: userIdSchema,
    invitedByUserId: userIdSchema,
    role: assignableRoleSchema,
    status: z.enum(['pending', 'accepted', 'revoked', 'expired']),
    createdAtMs: timestampSchema,
    expiresAtMs: timestampSchema,
    acceptedAtMs: timestampSchema.nullable(),
    revokedAtMs: timestampSchema.nullable()
})
    .superRefine((invitation, context) => {
    if (invitation.expiresAtMs <= invitation.createdAtMs) {
        context.addIssue({ code: 'custom', path: ['expiresAtMs'], message: 'Invitation expiry must follow creation.' });
    }
    if ((invitation.status === 'pending' && (invitation.acceptedAtMs !== null || invitation.revokedAtMs !== null)) ||
        (invitation.status === 'accepted' && (invitation.acceptedAtMs === null || invitation.revokedAtMs !== null)) ||
        (invitation.status === 'revoked' && (invitation.revokedAtMs === null || invitation.acceptedAtMs !== null)) ||
        (invitation.status === 'expired' && (invitation.acceptedAtMs !== null || invitation.revokedAtMs !== null))) {
        context.addIssue({ code: 'custom', path: ['status'], message: 'Invitation status timestamps are inconsistent.' });
    }
});
const storageItemSchema = z.strictObject({
    storageEntryId: uuidV7Schema,
    itemDefinitionId: uuidV7Schema,
    resourceCode: resourceCodeSchema,
    unitCode: unitCodeSchema,
    quantity: quantitySchema,
    revision: z.number().int().min(0).max(MAX_SAFE_INTEGER)
});
exports.mmoommOrganizationSnapshotSchema = z
    .strictObject({
    organizationId: uuidV7Schema,
    ownerUserId: userIdSchema,
    name: z.string().min(2).max(64),
    description: z.string().max(500),
    revision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
    storageCapacityUnits: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_CAPACITY),
    maximumMembers: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_MEMBERS),
    maximumPendingInvitations: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_INVITATIONS),
    invitationLifetimeMs: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_INVITATION_LIFETIME_MS),
    members: z.array(memberSchema).max(exports.MAX_MMOOMM_ORGANIZATION_MEMBERS),
    invitations: z.array(invitationSchema).max(exports.MAX_MMOOMM_ORGANIZATION_INVITATIONS),
    storage: z.array(storageItemSchema).max(exports.MAX_MMOOMM_ORGANIZATION_STORAGE_ITEMS)
})
    .superRefine((snapshot, context) => {
    const ownerMembers = snapshot.members.filter((member) => member.userId === snapshot.ownerUserId && member.role === 'owner' && member.status === 'active');
    const ownerRoleMembers = snapshot.members.filter((member) => member.role === 'owner');
    if (ownerMembers.length !== 1 ||
        ownerRoleMembers.length !== 1 ||
        ownerRoleMembers[0]?.userId !== snapshot.ownerUserId ||
        ownerRoleMembers[0]?.status !== 'active') {
        context.addIssue({ code: 'custom', path: ['members'], message: 'Organization owner membership is invalid.' });
    }
    if (new Set(snapshot.members.map((member) => member.membershipId)).size !== snapshot.members.length) {
        context.addIssue({ code: 'custom', path: ['members'], message: 'Duplicate membership identifier.' });
    }
    if (new Set(snapshot.members.map((member) => member.userId)).size !== snapshot.members.length) {
        context.addIssue({ code: 'custom', path: ['members'], message: 'Duplicate organization membership.' });
    }
    if (new Set(snapshot.invitations.map((invitation) => invitation.invitationId)).size !== snapshot.invitations.length) {
        context.addIssue({ code: 'custom', path: ['invitations'], message: 'Duplicate organization invitation.' });
    }
    if (new Set(snapshot.storage.map((item) => `${item.resourceCode}\u0000${item.unitCode}`)).size !== snapshot.storage.length) {
        context.addIssue({ code: 'custom', path: ['storage'], message: 'Duplicate organization storage item.' });
    }
    if (new Set(snapshot.storage.map((item) => item.storageEntryId)).size !== snapshot.storage.length) {
        context.addIssue({ code: 'custom', path: ['storage'], message: 'Duplicate storage entry identifier.' });
    }
    if (new Set(snapshot.invitations.filter((invitation) => invitation.status === 'pending').map((invitation) => invitation.invitedUserId))
        .size !== snapshot.invitations.filter((invitation) => invitation.status === 'pending').length) {
        context.addIssue({ code: 'custom', path: ['invitations'], message: 'Duplicate pending organization invitation.' });
    }
    const activeMembers = snapshot.members.filter((member) => member.status === 'active').length;
    if (activeMembers > snapshot.maximumMembers) {
        context.addIssue({ code: 'custom', path: ['members'], message: 'Organization member capacity is exceeded.' });
    }
    const usedCapacity = snapshot.storage.reduce((total, item) => total + item.quantity, 0);
    if (!Number.isSafeInteger(usedCapacity) || usedCapacity > snapshot.storageCapacityUnits) {
        context.addIssue({ code: 'custom', path: ['storage'], message: 'Organization storage capacity is exceeded.' });
    }
});
const createOrganizationInputSchema = z.strictObject({
    organizationId: uuidV7Schema,
    ownerUserId: userIdSchema,
    ownerMembershipId: uuidV7Schema,
    name: z
        .string()
        .trim()
        .min(2)
        .max(64)
        .refine((value) => !hasControlCharacter(value)),
    description: z
        .string()
        .trim()
        .max(500)
        .refine((value) => !hasDescriptionControlCharacter(value)),
    nowMs: timestampSchema,
    storageCapacityUnits: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_CAPACITY),
    maximumStorageCapacityUnits: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_CAPACITY),
    maximumMembers: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_MEMBERS),
    maximumPendingInvitations: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_INVITATIONS),
    invitationLifetimeMs: z.number().int().min(1).max(exports.MAX_MMOOMM_ORGANIZATION_INVITATION_LIFETIME_MS)
});
const organizationCommandSchema = z.discriminatedUnion('type', [
    z.strictObject({
        type: z.literal('invite'),
        actorUserId: userIdSchema,
        expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
        invitationId: uuidV7Schema,
        invitedUserId: userIdSchema,
        role: assignableRoleSchema,
        nowMs: timestampSchema,
        expiresAtMs: timestampSchema
    }),
    z.strictObject({
        type: z.literal('accept-invitation'),
        actorUserId: userIdSchema,
        expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
        invitationId: uuidV7Schema,
        membershipId: uuidV7Schema,
        nowMs: timestampSchema
    }),
    z.strictObject({
        type: z.literal('update-role'),
        actorUserId: userIdSchema,
        expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
        targetUserId: userIdSchema,
        role: assignableRoleSchema
    }),
    z.strictObject({
        type: z.literal('remove-member'),
        actorUserId: userIdSchema,
        expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
        targetUserId: userIdSchema,
        nowMs: timestampSchema
    }),
    z.strictObject({
        type: z.literal('storage-deposit'),
        actorUserId: userIdSchema,
        expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
        storageEntryId: uuidV7Schema,
        itemDefinitionId: uuidV7Schema,
        resourceCode: resourceCodeSchema,
        unitCode: unitCodeSchema,
        quantity: positiveQuantitySchema
    }),
    z.strictObject({
        type: z.literal('storage-withdraw'),
        actorUserId: userIdSchema,
        expectedRevision: z.number().int().min(0).max(MAX_SAFE_INTEGER),
        itemDefinitionId: uuidV7Schema,
        resourceCode: resourceCodeSchema,
        unitCode: unitCodeSchema,
        quantity: positiveQuantitySchema
    })
]);
const failure = (code) => ({ ok: false, code });
const success = (snapshot, eventType, eventData = {}) => ({ ok: true, snapshot, eventType, eventData });
const nextRevision = (snapshot) => snapshot.revision >= MAX_SAFE_INTEGER ? null : snapshot.revision + 1;
const activeMember = (snapshot, userId) => snapshot.members.find((member) => member.userId === userId && member.status === 'active');
const usedCapacity = (snapshot) => snapshot.storage.reduce((total, item) => total + item.quantity, 0);
/** Creates the initial owner-only organization snapshot from trusted host IDs and product-authored limits. */
const createMmoommOrganizationState = (input) => {
    const parsed = createOrganizationInputSchema.safeParse(input);
    if (!parsed.success)
        return failure('invalid_input');
    const value = parsed.data;
    if (value.storageCapacityUnits > value.maximumStorageCapacityUnits)
        return failure('invalid_capacity');
    const snapshotResult = exports.mmoommOrganizationSnapshotSchema.safeParse({
        organizationId: value.organizationId,
        ownerUserId: value.ownerUserId,
        name: value.name,
        description: value.description,
        revision: 0,
        storageCapacityUnits: value.storageCapacityUnits,
        maximumMembers: value.maximumMembers,
        maximumPendingInvitations: value.maximumPendingInvitations,
        invitationLifetimeMs: value.invitationLifetimeMs,
        members: [
            {
                membershipId: value.ownerMembershipId,
                userId: value.ownerUserId,
                role: 'owner',
                status: 'active',
                joinedAtMs: value.nowMs,
                removedAtMs: null
            }
        ],
        invitations: [],
        storage: []
    });
    if (!snapshotResult.success)
        return failure('invalid_input');
    return success(snapshotResult.data, 'organization.created');
};
exports.createMmoommOrganizationState = createMmoommOrganizationState;
/** Pure, compare-and-set transition for membership, invitations, and shared item storage. */
const transitionMmoommOrganizationState = (input) => {
    if (input === null || typeof input !== 'object' || Array.isArray(input))
        return failure('invalid_input');
    const candidate = input;
    const snapshotResult = exports.mmoommOrganizationSnapshotSchema.safeParse(candidate.snapshot);
    const commandResult = organizationCommandSchema.safeParse(candidate.command);
    if (!snapshotResult.success)
        return failure('invalid_state');
    if (!commandResult.success)
        return failure('invalid_input');
    const snapshot = snapshotResult.data;
    const command = commandResult.data;
    if (command.expectedRevision !== snapshot.revision)
        return failure('stale_revision');
    const revision = nextRevision(snapshot);
    if (revision === null)
        return failure('revision_exhausted');
    if (command.type === 'accept-invitation') {
        const index = snapshot.invitations.findIndex((invitation) => invitation.invitationId === command.invitationId);
        if (index < 0)
            return failure('invitation_not_found');
        const invitation = snapshot.invitations[index];
        if (!invitation || invitation.invitedUserId !== command.actorUserId)
            return failure('permission_denied');
        if (invitation.status !== 'pending')
            return failure('invalid_transition');
        if (command.nowMs >= invitation.expiresAtMs)
            return failure('invitation_expired');
        if (activeMember(snapshot, command.actorUserId))
            return failure('already_member');
        const activeCount = snapshot.members.filter((member) => member.status === 'active').length;
        if (activeCount >= snapshot.maximumMembers)
            return failure('member_limit');
        const priorMembershipIndex = snapshot.members.findIndex((member) => member.userId === command.actorUserId);
        const priorMembership = priorMembershipIndex >= 0 ? snapshot.members[priorMembershipIndex] : undefined;
        const membership = {
            membershipId: priorMembership?.membershipId ?? command.membershipId,
            userId: command.actorUserId,
            role: invitation.role,
            status: 'active',
            joinedAtMs: command.nowMs,
            removedAtMs: null
        };
        if (priorMembership) {
            const members = [...snapshot.members];
            members[priorMembershipIndex] = membership;
            const invitations = [...snapshot.invitations];
            invitations[index] = { ...invitation, status: 'accepted', acceptedAtMs: command.nowMs };
            return success({ ...snapshot, revision, members, invitations }, 'organization.invitation.accepted', {
                targetUserId: command.actorUserId,
                invitationId: invitation.invitationId
            });
        }
        if (snapshot.members.length >= exports.MAX_MMOOMM_ORGANIZATION_MEMBERS)
            return failure('history_limit');
        const members = [...snapshot.members, membership];
        const invitations = [...snapshot.invitations];
        invitations[index] = { ...invitation, status: 'accepted', acceptedAtMs: command.nowMs };
        return success({ ...snapshot, revision, members, invitations }, 'organization.invitation.accepted', {
            targetUserId: command.actorUserId,
            invitationId: invitation.invitationId
        });
    }
    const actor = activeMember(snapshot, command.actorUserId);
    if (!actor)
        return failure('permission_denied');
    if (command.type === 'invite') {
        if (actor.role !== 'owner' && actor.role !== 'manager')
            return failure('permission_denied');
        if (command.role === 'manager' && actor.role !== 'owner')
            return failure('permission_denied');
        if (command.invitedUserId === command.actorUserId)
            return failure('invalid_target');
        if (activeMember(snapshot, command.invitedUserId))
            return failure('already_member');
        if (snapshot.invitations.some((invitation) => invitation.invitedUserId === command.invitedUserId && invitation.status === 'pending' && invitation.expiresAtMs > command.nowMs)) {
            return failure('invitation_pending');
        }
        const pendingCount = snapshot.invitations.filter((invitation) => invitation.status === 'pending' && invitation.expiresAtMs > command.nowMs).length;
        if (pendingCount >= snapshot.maximumPendingInvitations)
            return failure('invitation_limit');
        if (snapshot.invitations.length >= exports.MAX_MMOOMM_ORGANIZATION_INVITATIONS)
            return failure('history_limit');
        if (command.expiresAtMs <= command.nowMs ||
            command.expiresAtMs - command.nowMs > snapshot.invitationLifetimeMs ||
            command.invitationId === snapshot.organizationId) {
            return failure('invalid_invitation');
        }
        const invitation = {
            invitationId: command.invitationId,
            invitedUserId: command.invitedUserId,
            invitedByUserId: command.actorUserId,
            role: command.role,
            status: 'pending',
            createdAtMs: command.nowMs,
            expiresAtMs: command.expiresAtMs,
            acceptedAtMs: null,
            revokedAtMs: null
        };
        const invitations = snapshot.invitations.map((existing) => existing.invitedUserId === command.invitedUserId && existing.status === 'pending' && existing.expiresAtMs <= command.nowMs
            ? { ...existing, status: 'expired' }
            : existing);
        return success({ ...snapshot, revision, invitations: [...invitations, invitation] }, 'organization.invitation.created', {
            invitationId: invitation.invitationId,
            targetUserId: invitation.invitedUserId
        });
    }
    if (command.type === 'update-role') {
        if (actor.role !== 'owner')
            return failure('permission_denied');
        const index = snapshot.members.findIndex((member) => member.userId === command.targetUserId && member.status === 'active');
        if (index < 0)
            return failure('member_not_found');
        const target = snapshot.members[index];
        if (!target || target.role === 'owner' || target.role === command.role)
            return failure('invalid_transition');
        const members = [...snapshot.members];
        members[index] = { ...target, role: command.role };
        return success({ ...snapshot, revision, members }, 'organization.member.role_updated', {
            targetUserId: command.targetUserId,
            role: command.role
        });
    }
    if (command.type === 'remove-member') {
        if (actor.role !== 'owner' && actor.role !== 'manager')
            return failure('permission_denied');
        const index = snapshot.members.findIndex((member) => member.userId === command.targetUserId && member.status === 'active');
        if (index < 0)
            return failure('member_not_found');
        const target = snapshot.members[index];
        if (!target || target.role === 'owner' || target.userId === command.actorUserId)
            return failure('invalid_target');
        if (actor.role === 'manager' && target.role !== 'member')
            return failure('permission_denied');
        const members = [...snapshot.members];
        members[index] = { ...target, status: 'removed', removedAtMs: command.nowMs };
        return success({ ...snapshot, revision, members }, 'organization.member.removed', { targetUserId: command.targetUserId });
    }
    const itemIndex = snapshot.storage.findIndex((item) => item.resourceCode === command.resourceCode && item.unitCode === command.unitCode);
    const item = itemIndex >= 0 ? snapshot.storage[itemIndex] : undefined;
    if (item && item.itemDefinitionId !== command.itemDefinitionId)
        return failure('item_definition_conflict');
    if (command.type === 'storage-deposit') {
        if (usedCapacity(snapshot) + command.quantity > snapshot.storageCapacityUnits)
            return failure('capacity_exceeded');
        if (!item && snapshot.storage.length >= exports.MAX_MMOOMM_ORGANIZATION_STORAGE_ITEMS)
            return failure('storage_item_limit');
        if (!item && snapshot.storage.some((entry) => entry.storageEntryId === command.storageEntryId))
            return failure('invalid_state');
        const updatedItem = item
            ? { ...item, quantity: item.quantity + command.quantity, revision: item.revision + 1 }
            : {
                storageEntryId: command.storageEntryId,
                itemDefinitionId: command.itemDefinitionId,
                resourceCode: command.resourceCode,
                unitCode: command.unitCode,
                quantity: command.quantity,
                revision: 0
            };
        if (!Number.isSafeInteger(updatedItem.quantity) || !Number.isSafeInteger(updatedItem.revision))
            return failure('invalid_state');
        const storage = [...snapshot.storage];
        if (itemIndex >= 0)
            storage[itemIndex] = updatedItem;
        else
            storage.push(updatedItem);
        return success({ ...snapshot, revision, storage }, 'organization.storage.deposited', {
            resourceCode: command.resourceCode,
            quantity: command.quantity
        });
    }
    if (actor.role !== 'owner' && actor.role !== 'manager')
        return failure('permission_denied');
    if (!item || item.quantity < command.quantity)
        return failure('insufficient_storage');
    const storage = [...snapshot.storage];
    const updatedItem = { ...item, quantity: item.quantity - command.quantity, revision: item.revision + 1 };
    if (!Number.isSafeInteger(updatedItem.revision))
        return failure('invalid_state');
    storage[itemIndex] = updatedItem;
    return success({ ...snapshot, revision, storage }, 'organization.storage.withdrawn', {
        resourceCode: command.resourceCode,
        quantity: command.quantity
    });
};
exports.transitionMmoommOrganizationState = transitionMmoommOrganizationState;
//# sourceMappingURL=organizationPolicy.js.map