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
}
export interface MmoommRingoReadState {
    lastReadSequence: string;
    unreadCount: number;
}
export interface MmoommRingoMessage {
    id: string;
    sequence: string;
    sender: 'self' | 'other';
    content: string;
    createdAt: string;
}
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
    }): Promise<MmoommRingoMessage>;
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
