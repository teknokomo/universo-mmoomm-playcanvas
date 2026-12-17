import type { MmoommBrowserUiLocale } from './localization.js';
export interface MmoommRingoProvider {
    providerApplicationId: string;
    providerName: string;
}
export interface MmoommRingoConversation {
    id: string;
    providerApplicationId: string;
    providerName: string;
    workspaceName: string | null;
    unreadCount: number;
    createdAt: string;
    isSystemEventStream: boolean;
}
export interface MmoommRingoReadState {
    lastReadSequence: string;
    unreadCount: number;
}
export type MmoommRingoAttachmentMediaType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | 'text/plain';
export interface MmoommRingoAttachment {
    id: string;
    fileName: string;
    mediaType: MmoommRingoAttachmentMediaType;
    byteSize: number;
    sha256: string;
}
export interface MmoommRingoLocalizedLabel {
    en: string;
    ru: string;
}
export type MmoommRingoSystemEvent = {
    type: 'mission_completed';
    missionName: MmoommRingoLocalizedLabel;
    rewardLabel?: MmoommRingoLocalizedLabel;
} | {
    type: 'organization_member_joined';
    organizationName: MmoommRingoLocalizedLabel;
    memberName: MmoommRingoLocalizedLabel;
};
export interface MmoommRingoAttachmentUpload {
    fileName: string;
    mediaType: MmoommRingoAttachmentMediaType;
    content: Uint8Array;
}
interface MmoommRingoMessageBase {
    id: string;
    conversationId: string;
    sequence: string;
    createdAt: string;
}
export type MmoommRingoMessage = (MmoommRingoMessageBase & {
    messageType: 'user';
    sender: 'self' | 'other';
    content: string;
    systemEvent: null;
    attachments: readonly MmoommRingoAttachment[];
}) | (MmoommRingoMessageBase & {
    messageType: 'system';
    sender: 'system';
    content: '';
    systemEvent: MmoommRingoSystemEvent;
    attachments: readonly MmoommRingoAttachment[];
});
export interface MmoommRingoParticipant {
    userId: string;
    displayName: string;
    joinedAt: string;
}
export interface MmoommRingoEligibleParticipant {
    userId: string;
    displayName: string;
}
export interface MmoommRingoPage<T> {
    items: readonly T[];
    nextCursor: string | null;
}
/** Host-owned authenticated capability. The product UI never receives credentials or user identity. */
export interface MmoommRingoClient {
    listProviders(): Promise<readonly MmoommRingoProvider[]>;
    listConversations(cursor: string | null): Promise<MmoommRingoPage<MmoommRingoConversation>>;
    markConversationRead(input: {
        conversationId: string;
        sequence: string;
    }): Promise<MmoommRingoReadState>;
    createConversation(providerApplicationId: string): Promise<MmoommRingoConversation>;
    listMessages(input: {
        conversationId: string;
        cursor: string | null;
        limit: number;
    }): Promise<MmoommRingoPage<MmoommRingoMessage>>;
    listParticipants(input: {
        conversationId: string;
        cursor: string | null;
        limit: number;
    }): Promise<MmoommRingoPage<MmoommRingoParticipant>>;
    listEligibleParticipants(input: {
        conversationId: string;
        search: string;
    }): Promise<readonly MmoommRingoEligibleParticipant[]>;
    addParticipant(input: {
        conversationId: string;
        participantUserId: string;
    }): Promise<MmoommRingoParticipant>;
    sendMessage(input: {
        conversationId: string;
        content: string;
        idempotencyKey: string;
        attachment?: MmoommRingoAttachmentUpload;
    }): Promise<MmoommRingoMessage>;
    downloadAttachment(input: {
        conversationId: string;
        attachmentId: string;
    }): Promise<Uint8Array>;
    createOperationId(): string;
    dispose?(): void;
}
export interface MmoommRingoPanelHandle {
    dispose(): void;
}
export declare const createMmoommRingoPanel: (options: {
    container: HTMLElement;
    client: MmoommRingoClient;
    locale: MmoommBrowserUiLocale;
}) => MmoommRingoPanelHandle;
export {};
