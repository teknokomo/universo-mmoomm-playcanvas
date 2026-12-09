import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMmoommRingoPanel, type MmoommRingoClient, type MmoommRingoConversation, type MmoommRingoParticipant } from '../ringoPanel.js'

const handles: Array<{ dispose(): void }> = []
const conversationId = '018f0000-0000-7000-8000-000000000001'
const providerApplicationId = '018f0000-0000-7000-8000-000000000002'
const participantId = '018f0000-0000-7000-8000-000000000003'
const joinedAt = '2026-12-06T10:00:00.000Z'

const conversation: MmoommRingoConversation = {
  id: conversationId,
  providerApplicationId,
  providerName: 'Ringo',
  workspaceName: null,
  unreadCount: 2,
  createdAt: joinedAt
}

const flushPromises = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

const createClient = (participant: MmoommRingoParticipant): MmoommRingoClient => ({
  listProviders: async () => [],
  listConversations: async () => ({ items: [conversation], nextCursor: null }),
  markConversationRead: vi.fn(async () => ({ lastReadSequence: '2', unreadCount: 0 })),
  createConversation: async () => conversation,
  listMessages: async () => ({ items: [], nextCursor: null }),
  listParticipants: async () => ({ items: [], nextCursor: null }),
  listEligibleParticipants: async () => [{ userId: participant.userId, displayName: participant.displayName }],
  addParticipant: vi.fn(async () => participant),
  sendMessage: async () => ({
    id: '018f0000-0000-7000-8000-000000000004',
    sequence: '1',
    sender: 'self',
    content: 'Hello',
    createdAt: joinedAt
  }),
  createOperationId: () => '018f0000-0000-7000-8000-000000000005'
})

afterEach(() => {
  for (const handle of handles.splice(0)) handle.dispose()
  document.body.replaceChildren()
})

describe('Ringo participants panel', () => {
  it('shows unread counts and marks only the newest loaded message sequence as read', async () => {
    const participant = { userId: participantId, displayName: 'Mira', joinedAt }
    const client = createClient(participant)
    client.listMessages = vi.fn(async () => ({
      items: [
        { id: '018f0000-0000-7000-8000-000000000006', sequence: '1', sender: 'other' as const, content: 'Earlier', createdAt: joinedAt },
        {
          id: '018f0000-0000-7000-8000-000000000007',
          sequence: '2',
          sender: 'other' as const,
          content: 'Newest visible',
          createdAt: joinedAt
        }
      ],
      nextCursor: null
    }))
    const container = document.createElement('div')
    document.body.appendChild(container)
    handles.push(createMmoommRingoPanel({ container, client, locale: 'en' }))
    await flushPromises()

    const conversationButton = container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__ringo-conversation-button')
    expect(conversationButton?.textContent).toContain('Unread: 2')
    conversationButton?.click()
    await flushPromises()

    expect(client.markConversationRead).toHaveBeenCalledWith({ conversationId, sequence: '2' })
    expect(container.textContent).toContain('Newest visible')
    expect(container.textContent).not.toContain('Unread: 2')
    expect(container.textContent).not.toContain(conversationId)
    expect(container.textContent).not.toContain(participantId)
  })

  it('searches eligible users and adds them without exposing their identifiers', async () => {
    const participant = { userId: participantId, displayName: 'Mira', joinedAt }
    const client = createClient(participant)
    const container = document.createElement('div')
    document.body.appendChild(container)
    handles.push(createMmoommRingoPanel({ container, client, locale: 'en' }))
    await flushPromises()

    const conversationButton = container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__ringo-conversation-button')
    expect(conversationButton).not.toBeNull()
    conversationButton?.click()
    await flushPromises()

    const searchInput = container.querySelector<HTMLInputElement>('.mmoomm-browser-ui__ringo-participant-input')
    expect(searchInput).not.toBeNull()
    if (!searchInput) return
    searchInput.value = 'Mi'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    const searchForm = container.querySelector<HTMLFormElement>('.mmoomm-browser-ui__ringo-participant-search')
    expect(searchForm).not.toBeNull()
    searchForm?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()

    const inviteButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.getAttribute('aria-label') === 'Invite: Mira'
    )
    expect(inviteButton).not.toBeUndefined()
    inviteButton?.click()
    await flushPromises()

    expect(client.addParticipant).toHaveBeenCalledWith({ conversationId, participantUserId: participantId })
    expect(container.textContent).toContain('Mira')
    expect(container.textContent).toContain('Participant added to the conversation.')
    expect(container.textContent).not.toContain(participantId)
    expect(container.textContent).not.toContain(conversationId)
  })
})
