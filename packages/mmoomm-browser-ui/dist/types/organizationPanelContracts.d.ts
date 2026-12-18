import type { Button } from '@playcanvas/pcui';
import type { MmoommBrowserUiLocale, localizeUiText } from './localization.js';
export type MmoommOrganizationRole = 'owner' | 'manager' | 'member';
export type MmoommOrganizationAssignableRole = 'manager' | 'member';
export type OrganizationPayloads = {
    'mmoomm.organization.list': Readonly<Record<never, never>>;
    'mmoomm.organization.invitations.list': Readonly<Record<never, never>>;
    'mmoomm.organization.directory.search': Readonly<{
        organizationId: string;
        search: string;
        locale: MmoommBrowserUiLocale;
    }>;
    'mmoomm.organization.create': Readonly<{
        name: string;
        description: string;
    }>;
    'mmoomm.organization.snapshot': Readonly<{
        organizationId: string;
        locale: MmoommBrowserUiLocale;
    }>;
    'mmoomm.organization.invite': Readonly<{
        organizationId: string;
        expectedRevision: number;
        invitedUserId: string;
        role: MmoommOrganizationAssignableRole;
    }>;
    'mmoomm.organization.invitation.accept': Readonly<{
        organizationId: string;
        invitationId: string;
        expectedRevision: number;
    }>;
    'mmoomm.organization.member.role.update': Readonly<{
        organizationId: string;
        expectedRevision: number;
        targetUserId: string;
        role: MmoommOrganizationAssignableRole;
    }>;
    'mmoomm.organization.member.remove': Readonly<{
        organizationId: string;
        expectedRevision: number;
        targetUserId: string;
    }>;
    'mmoomm.organization.storage.deposit': Readonly<{
        organizationId: string;
        expectedRevision: number;
        resourceCode: string;
        quantity: number;
    }>;
    'mmoomm.organization.storage.withdraw': Readonly<{
        organizationId: string;
        expectedRevision: number;
        resourceCode: string;
        quantity: number;
    }>;
    'mmoomm.organization.treasury.snapshot': Readonly<{
        organizationId: string;
    }>;
    'mmoomm.organization.treasury.deposit': Readonly<{
        organizationId: string;
        amountMinorUnits: number;
    }>;
    'mmoomm.organization.treasury.withdraw': Readonly<{
        organizationId: string;
        amountMinorUnits: number;
    }>;
    'mmoomm.organization.market-inventory.deposit': Readonly<{
        organizationId: string;
        expectedRevision: number;
        resourceCode: string;
        quantity: number;
    }>;
};
export type MmoommOrganizationCommandName = keyof OrganizationPayloads;
export type MmoommOrganizationCommand = {
    [Name in MmoommOrganizationCommandName]: Readonly<{
        contractVersion: 1;
        operationId: string;
        scope: 'runtime';
        commandName: Name;
        payload: OrganizationPayloads[Name];
    }>;
}[MmoommOrganizationCommandName];
/** Matches the authenticated host capability owned by the Platformo runtime. */
export interface MmoommBrowserOrganizationClient {
    execute(command: MmoommOrganizationCommand): Promise<unknown>;
    createOperationId(): string;
    dispose(): void;
}
export interface MmoommOrganizationPanelHandle {
    dispose(): void;
}
type LocalizedText = Readonly<{
    en: string;
    ru: string;
}>;
export type OrganizationCopyKey = Parameters<typeof localizeUiText>[0];
export type OrganizationMutationCommand = Extract<MmoommOrganizationCommand, {
    commandName: 'mmoomm.organization.create' | 'mmoomm.organization.invite' | 'mmoomm.organization.invitation.accept' | 'mmoomm.organization.member.role.update' | 'mmoomm.organization.member.remove' | 'mmoomm.organization.storage.deposit' | 'mmoomm.organization.storage.withdraw' | 'mmoomm.organization.treasury.deposit' | 'mmoomm.organization.treasury.withdraw' | 'mmoomm.organization.market-inventory.deposit';
}>;
export type OrganizationEntry = Readonly<{
    organizationId: string;
    name: string;
    role: MmoommOrganizationRole;
    revision: number;
}>;
export type InvitationInboxEntry = Readonly<{
    organizationId: string;
    organizationName: string;
    expectedRevision: number;
    invitationId: string;
    role: MmoommOrganizationAssignableRole;
    expiresAtMs: number;
}>;
export type OrganizationMember = Readonly<{
    userId: string;
    displayName: string;
    role: MmoommOrganizationRole;
    joinedAtMs: number;
}>;
type OrganizationPendingInvitation = Readonly<{
    invitationId: string;
    invitedUserId: string;
    displayName: string;
    role: MmoommOrganizationAssignableRole;
    expiresAtMs: number;
}>;
export type OrganizationStorageItem = Readonly<{
    resourceCode: string;
    unitCode: string;
    name: LocalizedText;
    quantity: number;
    revision: number;
}>;
export type OrganizationView = Readonly<{
    organizationId: string;
    name: string;
    description: string;
    role: MmoommOrganizationRole;
    revision: number;
    memberCount: number;
    storage: Readonly<{
        capacityUnits: number;
        usedUnits: number;
        items: readonly OrganizationStorageItem[];
    }>;
    members: readonly OrganizationMember[];
    invitations: readonly OrganizationPendingInvitation[];
}>;
export type OrganizationTreasurySnapshot = Readonly<{
    organizationId: string;
    currencyCode: string;
    balanceMinorUnits: string;
    canDeposit: boolean;
    canWithdraw: boolean;
}>;
export type InviteCandidate = Readonly<{
    userId: string;
    displayName: string;
}>;
export type ButtonControl = Readonly<{
    component: Button;
    element: HTMLButtonElement;
    listener: () => void;
}>;
export type MemberControls = Readonly<{
    member: OrganizationMember;
    roleSelect: HTMLSelectElement | null;
    roleButton: HTMLButtonElement | null;
    removeButton: HTMLButtonElement | null;
}>;
export declare const UUID_V7_PATTERN: RegExp;
export declare const UUID_FRAGMENT: RegExp;
export declare const RESOURCE_CODE_PATTERN: RegExp;
export declare const CONTROL_CHARACTER_PATTERN: {
    readonly test: (value: string) => boolean;
};
export declare const DESCRIPTION_CONTROL_PATTERN: {
    readonly test: (value: string) => boolean;
};
export declare const MAX_SEARCH_LENGTH = 80;
export declare const MAX_QUANTITY = 1000000;
export declare const isRecord: (value: unknown) => value is Record<string, unknown>;
export declare const hasExactKeys: (value: Record<string, unknown>, keys: readonly string[]) => boolean;
export declare const isUuidV7: (value: unknown) => value is string;
export declare const isRevision: (value: unknown) => value is number;
export declare const isPositiveQuantity: (value: unknown, max?: number) => value is number;
export declare const isVisibleText: (value: unknown, min: number, max: number) => value is string;
export declare const isAssignableRole: (value: unknown) => value is MmoommOrganizationAssignableRole;
export declare const isOrganizationView: (value: unknown) => value is OrganizationView;
export declare const isOrganizationTreasurySnapshot: (value: unknown) => value is OrganizationTreasurySnapshot;
export declare const isListResult: (value: unknown) => value is Readonly<{
    organizations: readonly OrganizationEntry[];
}>;
export declare const isInboxResult: (value: unknown) => value is Readonly<{
    invitations: readonly InvitationInboxEntry[];
}>;
export declare const isDirectoryResult: (value: unknown) => value is Readonly<{
    users: readonly InviteCandidate[];
}>;
export declare const unwrapCompletedResult: (value: unknown, operationId: string) => Record<string, unknown> | null;
export declare const createElement: <Tag extends keyof HTMLElementTagNameMap>(document: Document, tag: Tag, className?: string) => HTMLElementTagNameMap[Tag];
export declare const formatDate: (value: number, locale: MmoommBrowserUiLocale, fallback: string) => string;
export {};
