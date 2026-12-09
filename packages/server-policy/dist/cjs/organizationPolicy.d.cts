import * as z from 'zod';
export declare const MAX_MMOOMM_ORGANIZATION_MEMBERS = 100;
export declare const MAX_MMOOMM_ORGANIZATION_INVITATIONS = 500;
export declare const MAX_MMOOMM_ORGANIZATION_STORAGE_ITEMS = 256;
export declare const MAX_MMOOMM_ORGANIZATION_STORAGE_QUANTITY = 1000000000;
export declare const MAX_MMOOMM_ORGANIZATION_CAPACITY = 1000000000;
export declare const MAX_MMOOMM_ORGANIZATION_INVITATION_LIFETIME_MS: number;
declare const roleSchema: z.ZodEnum<{
    owner: "owner";
    manager: "manager";
    member: "member";
}>;
declare const assignableRoleSchema: z.ZodEnum<{
    manager: "manager";
    member: "member";
}>;
export declare const mmoommOrganizationSnapshotSchema: z.ZodObject<{
    organizationId: z.ZodUUID;
    ownerUserId: z.ZodUUID;
    name: z.ZodString;
    description: z.ZodString;
    revision: z.ZodNumber;
    storageCapacityUnits: z.ZodNumber;
    maximumMembers: z.ZodNumber;
    maximumPendingInvitations: z.ZodNumber;
    invitationLifetimeMs: z.ZodNumber;
    members: z.ZodArray<z.ZodObject<{
        membershipId: z.ZodUUID;
        userId: z.ZodUUID;
        role: z.ZodEnum<{
            owner: "owner";
            manager: "manager";
            member: "member";
        }>;
        status: z.ZodEnum<{
            active: "active";
            removed: "removed";
        }>;
        joinedAtMs: z.ZodNumber;
        removedAtMs: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strict>>;
    invitations: z.ZodArray<z.ZodObject<{
        invitationId: z.ZodUUID;
        invitedUserId: z.ZodUUID;
        invitedByUserId: z.ZodUUID;
        role: z.ZodEnum<{
            manager: "manager";
            member: "member";
        }>;
        status: z.ZodEnum<{
            pending: "pending";
            accepted: "accepted";
            revoked: "revoked";
            expired: "expired";
        }>;
        createdAtMs: z.ZodNumber;
        expiresAtMs: z.ZodNumber;
        acceptedAtMs: z.ZodNullable<z.ZodNumber>;
        revokedAtMs: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strict>>;
    storage: z.ZodArray<z.ZodObject<{
        storageEntryId: z.ZodUUID;
        itemDefinitionId: z.ZodUUID;
        resourceCode: z.ZodString;
        unitCode: z.ZodString;
        quantity: z.ZodNumber;
        revision: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type MmoommOrganizationSnapshot = z.infer<typeof mmoommOrganizationSnapshotSchema>;
export type MmoommOrganizationRole = z.infer<typeof roleSchema>;
export type MmoommOrganizationAssignableRole = z.infer<typeof assignableRoleSchema>;
declare const organizationCommandSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"invite">;
    actorUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    invitationId: z.ZodUUID;
    invitedUserId: z.ZodUUID;
    role: z.ZodEnum<{
        manager: "manager";
        member: "member";
    }>;
    nowMs: z.ZodNumber;
    expiresAtMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"accept-invitation">;
    actorUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    invitationId: z.ZodUUID;
    membershipId: z.ZodUUID;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"update-role">;
    actorUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    targetUserId: z.ZodUUID;
    role: z.ZodEnum<{
        manager: "manager";
        member: "member";
    }>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"remove-member">;
    actorUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    targetUserId: z.ZodUUID;
    nowMs: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"storage-deposit">;
    actorUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    storageEntryId: z.ZodUUID;
    itemDefinitionId: z.ZodUUID;
    resourceCode: z.ZodString;
    unitCode: z.ZodString;
    quantity: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"storage-withdraw">;
    actorUserId: z.ZodUUID;
    expectedRevision: z.ZodNumber;
    itemDefinitionId: z.ZodUUID;
    resourceCode: z.ZodString;
    unitCode: z.ZodString;
    quantity: z.ZodNumber;
}, z.core.$strict>], "type">;
export type MmoommOrganizationCommand = z.infer<typeof organizationCommandSchema>;
export type MmoommOrganizationPolicyResult = Readonly<{
    ok: true;
    snapshot: MmoommOrganizationSnapshot;
    eventType: string;
    eventData: Readonly<Record<string, string | number>>;
}> | Readonly<{
    ok: false;
    code: string;
}>;
/** Creates the initial owner-only organization snapshot from trusted host IDs and product-authored limits. */
export declare const createMmoommOrganizationState: (input: unknown) => MmoommOrganizationPolicyResult;
/** Pure, compare-and-set transition for membership, invitations, and shared item storage. */
export declare const transitionMmoommOrganizationState: (input: unknown) => MmoommOrganizationPolicyResult;
export {};
//# sourceMappingURL=organizationPolicy.d.ts.map