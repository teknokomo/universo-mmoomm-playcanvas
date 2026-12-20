import { webcrypto } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommRingoPanel,
  type MmoommRingoAttachment,
  type MmoommRingoClient,
  type MmoommRingoConversation,
  type MmoommRingoMessage,
  type MmoommRingoParticipant,
  type MmoommRingoSystemEvent
} from '../ringoPanel.js'

const handles: Array<{ dispose(): void }> = []
const restoreProperties: Array<() => void> = []
const conversationId = '018f0000-0000-7000-8000-000000000001'
const providerApplicationId = '018f0000-0000-7000-8000-000000000002'
const participantId = '018f0000-0000-4000-8000-000000000003'
const joinedAt = '2026-12-06T10:00:00.000Z'
const defaultParticipant: MmoommRingoParticipant = { userId: participantId, displayName: 'Mira', joinedAt }

const conversation: MmoommRingoConversation = {
  id: conversationId,
  providerApplicationId,
  providerName: 'Ringo',
  workspaceName: null,
  unreadCount: 2,
  createdAt: joinedAt,
  isSystemEventStream: false
}
const missingSystemStreamFlagConversation: Record<string, unknown> = { ...conversation }
delete missingSystemStreamFlagConversation.isSystemEventStream

const userMessage = (
  overrides: Partial<Extract<MmoommRingoMessage, { messageType: 'user' }>> = {}
): Extract<MmoommRingoMessage, { messageType: 'user' }> => ({
  id: '018f0000-0000-7000-8000-000000000004',
  conversationId,
  sequence: '1',
  messageType: 'user',
  sender: 'self',
  content: 'Hello',
  createdAt: joinedAt,
  systemEvent: null,
  attachments: [],
  ...overrides
})

const systemMessage = (
  event: MmoommRingoSystemEvent,
  overrides: Partial<Extract<MmoommRingoMessage, { messageType: 'system' }>> = {}
): Extract<MmoommRingoMessage, { messageType: 'system' }> => ({
  id: '018f0000-0000-7000-8000-000000000006',
  conversationId,
  sequence: '1',
  messageType: 'system',
  sender: 'system',
  content: '',
  createdAt: joinedAt,
  systemEvent: event,
  attachments: [],
  ...overrides
})

const attachment: MmoommRingoAttachment = {
  id: '018f0000-0000-7000-8000-000000000008',
  fileName: 'report.txt',
  mediaType: 'text/plain',
  byteSize: 3,
  sha256: 'b5d4045c3f466fa91fe2cc6abe79232a1a57cdf104f7a26e716e0a1e2789df78'
}

const flushPromises = async (): Promise<void> => {
  for (let index = 0; index < 10; index += 1) await Promise.resolve()
}

const createClient = (participant: MmoommRingoParticipant = defaultParticipant): MmoommRingoClient => ({
  listProviders: async () => [],
  listConversations: async () => ({ items: [conversation], nextCursor: null }),
  markConversationRead: vi.fn(async () => ({ lastReadSequence: '2', unreadCount: 0 })),
  createConversation: async () => conversation,
  listMessages: async () => ({ items: [], nextCursor: null }),
  listParticipants: vi.fn(async () => ({ items: [], nextCursor: null })),
  listEligibleParticipants: vi.fn(async () => [{ userId: participant.userId, displayName: participant.displayName }]),
  addParticipant: vi.fn(async () => participant),
  sendMessage: vi.fn(async (input) => userMessage({ conversationId: input.conversationId, content: input.content })),
  downloadAttachment: vi.fn(async () => new Uint8Array()),
  createOperationId: vi.fn(() => '018f0000-0000-7000-8000-000000000005')
})

const mountPanel = async (
  client: MmoommRingoClient,
  locale: 'en' | 'ru' = 'en',
  openConversation = true
): Promise<{ container: HTMLDivElement; handle: { dispose(): void } }> => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const handle = createMmoommRingoPanel({ container, client, locale })
  handles.push(handle)
  await flushPromises()
  if (openConversation) {
    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__ringo-conversation-button')?.click()
    await flushPromises()
  }
  return { container, handle }
}

const createFile = (bytes: Uint8Array, name: string, type: string): File => {
  const content = bytes.slice()
  const file = new File([content.buffer as ArrayBuffer], name, { type, lastModified: 1 })
  Object.defineProperty(file, 'arrayBuffer', {
    configurable: true,
    value: async () => content.buffer.slice(0) as ArrayBuffer
  })
  return file
}

const selectFile = (input: HTMLInputElement, file: File): void => {
  const fileList = {
    0: file,
    length: 1,
    item: (index: number): File | null => (index === 0 ? file : null)
  }
  Object.defineProperty(input, 'files', { configurable: true, value: fileList })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

const submitComposer = async (container: HTMLElement): Promise<void> => {
  container
    .querySelector<HTMLFormElement>('.mmoomm-browser-ui__ringo-composer')
    ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flushPromises()
}

const overrideProperty = (target: object, key: PropertyKey, value: unknown): void => {
  const descriptor = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, writable: true, value })
  restoreProperties.push(() => {
    if (descriptor) Object.defineProperty(target, key, descriptor)
    else Reflect.deleteProperty(target, key)
  })
}

const installWebCryptoSubtle = (): void => {
  overrideProperty(window.crypto, 'subtle', webcrypto.subtle)
}

afterEach(() => {
  for (const handle of handles.splice(0)) handle.dispose()
  for (const restore of restoreProperties.splice(0).reverse()) restore()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('Ringo panel', () => {
  it.each([
    { label: 'missing the system-stream flag', payload: missingSystemStreamFlagConversation },
    { label: 'using a non-boolean system-stream flag', payload: { ...conversation, isSystemEventStream: 'true' } }
  ])('rejects conversation payloads $label', async ({ payload }) => {
    const client = createClient()
    const malformedConversation = payload as unknown as MmoommRingoConversation
    client.listConversations = vi.fn(async () => ({ items: [malformedConversation], nextCursor: null }))

    const { container } = await mountPanel(client, 'en', false)

    expect(container.querySelector('.mmoomm-browser-ui__ringo-conversation-button')).toBeNull()
    expect(container.querySelector('.mmoomm-browser-ui__ringo-status')?.textContent).toContain('unavailable')
  })

  it('keeps system-event streams readable and refreshable while hiding participant and send controls', async () => {
    const client = createClient()
    const systemConversation: MmoommRingoConversation = { ...conversation, isSystemEventStream: true }
    client.listConversations = vi.fn(async () => ({ items: [systemConversation], nextCursor: null }))
    client.listMessages = vi.fn(async () => ({
      items: [
        systemMessage({
          type: 'mission_completed',
          missionName: { en: 'Orbital survey', ru: 'Орбитальный обзор' }
        })
      ],
      nextCursor: null
    }))

    const { container } = await mountPanel(client, 'ru')

    expect(container.textContent).toContain('Задание выполнено: Орбитальный обзор')
    expect(container.querySelector<HTMLElement>('.mmoomm-browser-ui__ringo-participants')?.hidden).toBe(true)
    expect(container.querySelector<HTMLFormElement>('.mmoomm-browser-ui__ringo-composer')?.hidden).toBe(true)
    expect(client.listParticipants).not.toHaveBeenCalled()
    expect(client.listEligibleParticipants).not.toHaveBeenCalled()

    container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__ringo-toolbar button')?.click()
    await flushPromises()

    expect(client.listMessages).toHaveBeenCalledTimes(2)
    expect(container.textContent).toContain('Задание выполнено: Орбитальный обзор')
    expect(container.querySelector<HTMLElement>('.mmoomm-browser-ui__ringo-participants')?.hidden).toBe(true)
    expect(container.querySelector<HTMLFormElement>('.mmoomm-browser-ui__ringo-composer')?.hidden).toBe(true)
  })

  it('shows unread counts and marks only the newest loaded message sequence as read', async () => {
    const client = createClient()
    client.listMessages = vi.fn(async () => ({
      items: [
        userMessage({
          id: '018f0000-0000-7000-8000-000000000009',
          sequence: '1',
          sender: 'other',
          content: 'Earlier'
        }),
        userMessage({
          id: '018f0000-0000-7000-8000-000000000007',
          sequence: '2',
          sender: 'other',
          content: 'Newest visible'
        })
      ],
      nextCursor: null
    }))
    const { container } = await mountPanel(client, 'en', false)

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
    const client = createClient()
    const { container } = await mountPanel(client)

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

  it('loads existing participants with externally managed UUID v4 user identifiers', async () => {
    const client = createClient()
    client.listParticipants = vi.fn(async () => ({ items: [defaultParticipant], nextCursor: null }))

    const { container } = await mountPanel(client)

    expect(client.listParticipants).toHaveBeenCalledWith({ conversationId, cursor: null, limit: 100 })
    expect(container.textContent).toContain('Mira')
    expect(container.textContent).not.toContain(participantId)
    expect(container.textContent).not.toContain('Participants could not be loaded')
  })

  it.each([
    {
      locale: 'en' as const,
      mission: { en: '<img src=x onerror=alert(1)>', ru: 'Орбитальный обзор' },
      reward: { en: '50 credits', ru: '50 кредитов' },
      member: { en: 'Mira', ru: 'Мира' },
      organization: { en: 'Wayfarers', ru: 'Странники' },
      expectedMission: '<img src=x onerror=alert(1)>',
      expectedReward: '50 credits',
      expectedMember: 'Mira',
      expectedOrganization: 'Wayfarers',
      missionLabel: 'Mission completed',
      joinedLabel: 'joined the organization'
    },
    {
      locale: 'ru' as const,
      mission: { en: 'Orbital survey', ru: 'Орбитальный обзор' },
      reward: { en: '50 credits', ru: '50 кредитов' },
      member: { en: 'Mira', ru: 'Мира' },
      organization: { en: 'Wayfarers', ru: 'Странники' },
      expectedMission: 'Орбитальный обзор',
      expectedReward: '50 кредитов',
      expectedMember: 'Мира',
      expectedOrganization: 'Странники',
      missionLabel: 'Задание выполнено',
      joinedLabel: 'вступил(а) в организацию'
    }
  ])('renders Ringo system events in $locale', async (sample) => {
    const client = createClient()
    client.listMessages = vi.fn(async () => ({
      items: [
        systemMessage(
          {
            type: 'mission_completed',
            missionName: sample.mission,
            rewardLabel: sample.reward
          },
          { sequence: '1' }
        ),
        systemMessage(
          {
            type: 'organization_member_joined',
            organizationName: sample.organization,
            memberName: sample.member
          },
          { id: '018f0000-0000-7000-8000-000000000010', sequence: '2' }
        )
      ],
      nextCursor: null
    }))
    const { container } = await mountPanel(client, sample.locale)

    expect(container.textContent).toContain(`${sample.missionLabel}: ${sample.expectedMission}`)
    expect(container.textContent).toContain(`${sample.expectedMember} ${sample.joinedLabel} «${sample.expectedOrganization}»`)
    expect(container.textContent).toContain(sample.expectedReward)
    expect(container.querySelectorAll('.mmoomm-browser-ui__ringo-message[data-message-type="system"]')).toHaveLength(2)
    expect(container.querySelector('img')).toBeNull()
  })

  it('rejects unsupported and oversized files while accepting the 5 MiB boundary', async () => {
    const { container } = await mountPanel(createClient())
    const fileInput = container.querySelector<HTMLInputElement>('.mmoomm-browser-ui__ringo-file-input')
    expect(fileInput).not.toBeNull()
    if (!fileInput) return

    selectFile(fileInput, createFile(new Uint8Array([1]), 'page.html', 'text/html'))
    expect(container.textContent).toContain('Choose a JPEG, PNG, WebP, PDF, or plain text file.')
    expect(container.querySelector('.mmoomm-browser-ui__ringo-attachment-preview')?.hasAttribute('hidden')).toBe(true)

    const tooLarge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })
    selectFile(fileInput, tooLarge)
    expect(container.textContent).toContain('Files must be 5 MiB or smaller.')

    const boundaryFile = new File([new Uint8Array(5 * 1024 * 1024)], 'boundary.png', { type: 'image/png' })
    selectFile(fileInput, boundaryFile)
    expect(container.querySelector('.mmoomm-browser-ui__ringo-attachment-preview')?.textContent).toContain('boundary.png')
    expect(container.querySelector('.mmoomm-browser-ui__ringo-attachment-preview')?.textContent).toContain('5 MiB')
  })

  it('sends one attachment and reuses the idempotency key only for the same message and file bytes', async () => {
    const client = createClient()
    let attempt = 0
    client.createOperationId = vi
      .fn()
      .mockReturnValueOnce('018f0000-0000-7000-8000-000000000005')
      .mockReturnValueOnce('018f0000-0000-7000-8000-000000000011')
    client.sendMessage = vi.fn(async (request) => {
      attempt += 1
      if (attempt === 1) throw new Error('temporary transport failure')
      return userMessage({
        conversationId: request.conversationId,
        content: request.content,
        attachments: request.attachment ? [attachment] : []
      })
    })
    const { container } = await mountPanel(client)
    const messageInput = container.querySelector<HTMLTextAreaElement>('.mmoomm-browser-ui__ringo-input')
    const fileInput = container.querySelector<HTMLInputElement>('.mmoomm-browser-ui__ringo-file-input')
    expect(messageInput).not.toBeNull()
    expect(fileInput).not.toBeNull()
    if (!messageInput || !fileInput) return
    messageInput.value = 'See the report'
    messageInput.dispatchEvent(new Event('input', { bubbles: true }))
    selectFile(fileInput, createFile(new Uint8Array([65, 66, 67]), 'report.txt', 'text/plain'))

    await submitComposer(container)
    expect(client.sendMessage).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain('Message could not be sent. Retry to safely check delivery.')
    await submitComposer(container)

    const calls = vi.mocked(client.sendMessage).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0]?.[0].attachment?.content).toEqual(new Uint8Array([65, 66, 67]))
    expect(calls[1]?.[0].attachment?.content).toEqual(new Uint8Array([65, 66, 67]))
    expect(calls[1]?.[0].idempotencyKey).toBe(calls[0]?.[0].idempotencyKey)
    expect(client.createOperationId).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain('report.txt')
    expect(container.querySelector('.mmoomm-browser-ui__ringo-composer')?.textContent).not.toContain('report.txt')

    if (!messageInput || !fileInput) return
    messageInput.value = 'See the report'
    messageInput.dispatchEvent(new Event('input', { bubbles: true }))
    selectFile(fileInput, createFile(new Uint8Array([65, 66, 68]), 'report.txt', 'text/plain'))
    await submitComposer(container)

    const updatedCalls = vi.mocked(client.sendMessage).mock.calls
    expect(updatedCalls).toHaveLength(3)
    expect(updatedCalls[2]?.[0].attachment?.content).toEqual(new Uint8Array([65, 66, 68]))
    expect(updatedCalls[2]?.[0].idempotencyKey).not.toBe(updatedCalls[1]?.[0].idempotencyKey)
    expect(client.createOperationId).toHaveBeenCalledTimes(2)
  })

  it('downloads attachments through the host capability and revokes object URLs and listeners on dispose', async () => {
    installWebCryptoSubtle()
    const createObjectUrl = vi.fn(() => 'blob:ringo-attachment')
    const revokeObjectUrl = vi.fn()
    overrideProperty(window.URL, 'createObjectURL', createObjectUrl)
    overrideProperty(window.URL, 'revokeObjectURL', revokeObjectUrl)
    const clickedLinks: Array<{ download: string; href: string }> = []
    vi.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clickedLinks.push({ download: this.download, href: this.href })
    })

    const client = createClient()
    client.listMessages = vi.fn(async () => ({ items: [userMessage({ attachments: [attachment] })], nextCursor: null }))
    client.downloadAttachment = vi.fn(async () => new Uint8Array([65, 66, 67]))
    client.dispose = vi.fn()
    const { container, handle } = await mountPanel(client)
    const downloadButton = container.querySelector<HTMLButtonElement>('[aria-label="Download: report.txt"]')
    expect(downloadButton).not.toBeNull()
    expect(container.querySelector('.mmoomm-browser-ui__ringo-messages')?.textContent).toContain('3 B')
    const fileInput = container.querySelector<HTMLInputElement>('.mmoomm-browser-ui__ringo-file-input')
    const attachButton = container.querySelector<HTMLButtonElement>('.mmoomm-browser-ui__ringo-attachment-button')
    expect(fileInput).not.toBeNull()
    expect(attachButton).not.toBeNull()
    if (!downloadButton || !fileInput || !attachButton) return
    const fileInputClick = vi.spyOn(fileInput, 'click')

    downloadButton.click()
    await flushPromises()
    await vi.waitFor(() => expect(clickedLinks).toEqual([{ download: 'report.txt', href: 'blob:ringo-attachment' }]))
    expect(client.downloadAttachment).toHaveBeenCalledWith({ conversationId, attachmentId: attachment.id })
    expect(createObjectUrl).toHaveBeenCalledOnce()
    expect(createObjectUrl.mock.calls[0]?.[0]).toBeInstanceOf(Blob)
    expect(clickedLinks).toEqual([{ download: 'report.txt', href: 'blob:ringo-attachment' }])

    handle.dispose()
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:ringo-attachment')
    expect(client.dispose).toHaveBeenCalledOnce()
    attachButton.click()
    expect(fileInputClick).not.toHaveBeenCalled()
  })

  it('rejects corrupted attachment bytes before creating an object URL or triggering a download', async () => {
    installWebCryptoSubtle()
    const createObjectUrl = vi.fn(() => 'blob:ringo-attachment')
    overrideProperty(window.URL, 'createObjectURL', createObjectUrl)
    const clickedLinks = vi.fn()
    vi.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(clickedLinks)

    const client = createClient()
    client.listMessages = vi.fn(async () => ({ items: [userMessage({ attachments: [attachment] })], nextCursor: null }))
    client.downloadAttachment = vi.fn(async () => new Uint8Array([65, 66, 68]))
    const { container } = await mountPanel(client)
    const downloadButton = container.querySelector<HTMLButtonElement>('[aria-label="Download: report.txt"]')
    expect(downloadButton).not.toBeNull()
    if (!downloadButton) return

    downloadButton.click()
    await flushPromises()
    await vi.waitFor(() =>
      expect(container.querySelector('.mmoomm-browser-ui__ringo-status')?.textContent).toBe(
        'The attachment could not be downloaded. Try again.'
      )
    )

    expect(createObjectUrl).not.toHaveBeenCalled()
    expect(clickedLinks).not.toHaveBeenCalled()
    expect(container.querySelector('.mmoomm-browser-ui__ringo-status')?.textContent).toBe(
      'The attachment could not be downloaded. Try again.'
    )
  })

  it('does not start an attachment download when disposed during digest verification', async () => {
    const expectedDigest = await webcrypto.subtle.digest('SHA-256', new Uint8Array([65, 66, 67]).buffer)
    let resolveDigest: (digest: ArrayBuffer) => void = () => undefined
    const pendingDigest = new Promise<ArrayBuffer>((resolve) => {
      resolveDigest = resolve
    })
    const digest = vi.fn(() => pendingDigest)
    overrideProperty(window.crypto, 'subtle', { digest } as unknown as SubtleCrypto)
    const createObjectUrl = vi.fn(() => 'blob:ringo-attachment')
    overrideProperty(window.URL, 'createObjectURL', createObjectUrl)
    const clickedLinks = vi.fn()
    vi.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(clickedLinks)

    const client = createClient()
    client.listMessages = vi.fn(async () => ({ items: [userMessage({ attachments: [attachment] })], nextCursor: null }))
    client.downloadAttachment = vi.fn(async () => new Uint8Array([65, 66, 67]))
    const { container, handle } = await mountPanel(client)
    const downloadButton = container.querySelector<HTMLButtonElement>('[aria-label="Download: report.txt"]')
    expect(downloadButton).not.toBeNull()
    if (!downloadButton) return

    downloadButton.click()
    await flushPromises()
    expect(digest).toHaveBeenCalledOnce()
    handle.dispose()
    resolveDigest(expectedDigest)
    await flushPromises()

    expect(createObjectUrl).not.toHaveBeenCalled()
    expect(clickedLinks).not.toHaveBeenCalled()
  })
})
