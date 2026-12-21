import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'

export interface MmoommRingoProvider {
  providerApplicationId: string
  providerName: string
}

export interface MmoommRingoConversation {
  id: string
  providerApplicationId: string
  providerName: string
  workspaceName: string | null
  unreadCount: number
  createdAt: string
  isSystemEventStream: boolean
}

export interface MmoommRingoReadState {
  lastReadSequence: string
  unreadCount: number
}

export type MmoommRingoAttachmentMediaType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | 'text/plain'

export interface MmoommRingoAttachment {
  id: string
  fileName: string
  mediaType: MmoommRingoAttachmentMediaType
  byteSize: number
  sha256: string
}

export interface MmoommRingoLocalizedLabel {
  en: string
  ru: string
}

export type MmoommRingoSystemEvent =
  | { type: 'mission_completed'; missionName: MmoommRingoLocalizedLabel; rewardLabel?: MmoommRingoLocalizedLabel }
  | { type: 'organization_member_joined'; organizationName: MmoommRingoLocalizedLabel; memberName: MmoommRingoLocalizedLabel }

export interface MmoommRingoAttachmentUpload {
  fileName: string
  mediaType: MmoommRingoAttachmentMediaType
  content: Uint8Array
}

interface MmoommRingoMessageBase {
  id: string
  conversationId: string
  sequence: string
  createdAt: string
}

export type MmoommRingoMessage =
  | (MmoommRingoMessageBase & {
      messageType: 'user'
      sender: 'self' | 'other'
      content: string
      systemEvent: null
      attachments: readonly MmoommRingoAttachment[]
    })
  | (MmoommRingoMessageBase & {
      messageType: 'system'
      sender: 'system'
      content: ''
      systemEvent: MmoommRingoSystemEvent
      attachments: readonly MmoommRingoAttachment[]
    })

export interface MmoommRingoParticipant {
  userId: string
  displayName: string
  joinedAt: string
}

export interface MmoommRingoEligibleParticipant {
  userId: string
  displayName: string
}

export interface MmoommRingoPage<T> {
  items: readonly T[]
  nextCursor: string | null
}

/** Host-owned authenticated capability. The product UI never receives credentials or user identity. */
export interface MmoommRingoClient {
  listProviders(): Promise<readonly MmoommRingoProvider[]>
  listConversations(cursor: string | null): Promise<MmoommRingoPage<MmoommRingoConversation>>
  markConversationRead(input: { conversationId: string; sequence: string }): Promise<MmoommRingoReadState>
  createConversation(providerApplicationId: string): Promise<MmoommRingoConversation>
  listMessages(input: { conversationId: string; cursor: string | null; limit: number }): Promise<MmoommRingoPage<MmoommRingoMessage>>
  listParticipants(input: {
    conversationId: string
    cursor: string | null
    limit: number
  }): Promise<MmoommRingoPage<MmoommRingoParticipant>>
  listEligibleParticipants(input: { conversationId: string; search: string }): Promise<readonly MmoommRingoEligibleParticipant[]>
  addParticipant(input: { conversationId: string; participantUserId: string }): Promise<MmoommRingoParticipant>
  sendMessage(input: {
    conversationId: string
    content: string
    idempotencyKey: string
    attachment?: MmoommRingoAttachmentUpload
  }): Promise<MmoommRingoMessage>
  downloadAttachment(input: { conversationId: string; attachmentId: string }): Promise<Uint8Array>
  createOperationId(): string
  dispose?(): void
}

export interface MmoommRingoPanelHandle {
  dispose(): void
}

const MAX_MESSAGE_LENGTH = 20000
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024
const MAX_ATTACHMENT_FILE_NAME_LENGTH = 180
const RINGO_ATTACHMENT_MEDIA_TYPES: readonly MmoommRingoAttachmentMediaType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain'
]
const PAGE_SIZE = 50
const PARTICIPANT_PAGE_SIZE = 100
const POLL_INTERVAL_MS = 15000
const MAX_BIGINT_DECIMAL = '9223372036854775807'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

const isValidPositiveSequence = (value: string): boolean =>
  /^[1-9][0-9]{0,18}$/u.test(value) && (value.length < MAX_BIGINT_DECIMAL.length || value <= MAX_BIGINT_DECIMAL)

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const validConversation = (value: unknown): value is MmoommRingoConversation =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  value.id.length <= 64 &&
  typeof value.providerApplicationId === 'string' &&
  value.providerApplicationId.length <= 64 &&
  typeof value.providerName === 'string' &&
  value.providerName.length <= 120 &&
  (value.workspaceName === null || (typeof value.workspaceName === 'string' && value.workspaceName.length <= 120)) &&
  Number.isSafeInteger(value.unreadCount) &&
  (value.unreadCount as number) >= 0 &&
  typeof value.createdAt === 'string' &&
  typeof value.isSystemEventStream === 'boolean'

const validConversationPage = (value: unknown): value is MmoommRingoPage<MmoommRingoConversation> =>
  isRecord(value) &&
  Array.isArray(value.items) &&
  value.items.length <= PAGE_SIZE &&
  value.items.every(validConversation) &&
  (value.nextCursor === null || (typeof value.nextCursor === 'string' && value.nextCursor.length <= 512))

const validLocalizedLabel = (value: unknown): value is MmoommRingoLocalizedLabel =>
  isRecord(value) &&
  ['en', 'ru'].every((locale) => {
    const label = value[locale]
    return typeof label === 'string' && label.trim().length > 0 && label.length <= MAX_ATTACHMENT_FILE_NAME_LENGTH
  })

const validSystemEvent = (value: unknown): value is MmoommRingoSystemEvent => {
  if (!isRecord(value)) return false
  if (value.type === 'mission_completed') {
    return validLocalizedLabel(value.missionName) && (value.rewardLabel === undefined || validLocalizedLabel(value.rewardLabel))
  }
  return value.type === 'organization_member_joined' && validLocalizedLabel(value.organizationName) && validLocalizedLabel(value.memberName)
}

const validAttachment = (value: unknown): value is MmoommRingoAttachment =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  UUID_V7_PATTERN.test(value.id) &&
  typeof value.fileName === 'string' &&
  value.fileName.trim().length > 0 &&
  value.fileName.length <= MAX_ATTACHMENT_FILE_NAME_LENGTH &&
  RINGO_ATTACHMENT_MEDIA_TYPES.includes(value.mediaType as MmoommRingoAttachmentMediaType) &&
  Number.isSafeInteger(value.byteSize) &&
  (value.byteSize as number) > 0 &&
  (value.byteSize as number) <= MAX_ATTACHMENT_BYTES &&
  typeof value.sha256 === 'string' &&
  /^[a-f0-9]{64}$/u.test(value.sha256)

const validMessage = (value: unknown): value is MmoommRingoMessage => {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    value.id.length > 64 ||
    typeof value.conversationId !== 'string' ||
    value.conversationId.length > 64 ||
    typeof value.sequence !== 'string' ||
    !isValidPositiveSequence(value.sequence) ||
    typeof value.createdAt !== 'string' ||
    !Array.isArray(value.attachments) ||
    value.attachments.length > 1 ||
    !value.attachments.every(validAttachment)
  ) {
    return false
  }

  if (value.messageType === 'system') {
    return value.sender === 'system' && value.content === '' && validSystemEvent(value.systemEvent) && value.attachments.length === 0
  }

  return (
    value.messageType === 'user' &&
    (value.sender === 'self' || value.sender === 'other') &&
    typeof value.content === 'string' &&
    value.content.trim().length > 0 &&
    value.content.length <= MAX_MESSAGE_LENGTH &&
    value.systemEvent === null
  )
}

const validMessagePage = (value: unknown): value is MmoommRingoPage<MmoommRingoMessage> =>
  isRecord(value) &&
  Array.isArray(value.items) &&
  value.items.length <= PAGE_SIZE &&
  value.items.every(validMessage) &&
  (value.nextCursor === null || (typeof value.nextCursor === 'string' && value.nextCursor.length <= 512))

const validReadState = (value: unknown): value is MmoommRingoReadState =>
  isRecord(value) &&
  typeof value.lastReadSequence === 'string' &&
  isValidPositiveSequence(value.lastReadSequence) &&
  Number.isSafeInteger(value.unreadCount) &&
  (value.unreadCount as number) >= 0

const validParticipantPage = (value: unknown): value is MmoommRingoPage<MmoommRingoParticipant> =>
  isRecord(value) &&
  Array.isArray(value.items) &&
  value.items.length <= PARTICIPANT_PAGE_SIZE &&
  value.items.every(
    (item) =>
      isRecord(item) &&
      typeof item.userId === 'string' &&
      UUID_PATTERN.test(item.userId) &&
      typeof item.displayName === 'string' &&
      item.displayName.trim().length > 0 &&
      item.displayName.length <= 512 &&
      typeof item.joinedAt === 'string'
  ) &&
  (value.nextCursor === null || (typeof value.nextCursor === 'string' && value.nextCursor.length <= 512))

const validEligibleParticipants = (value: unknown): value is readonly MmoommRingoEligibleParticipant[] =>
  Array.isArray(value) &&
  value.length <= PARTICIPANT_PAGE_SIZE &&
  value.every(
    (item) =>
      isRecord(item) &&
      typeof item.userId === 'string' &&
      UUID_PATTERN.test(item.userId) &&
      typeof item.displayName === 'string' &&
      item.displayName.trim().length > 0 &&
      item.displayName.length <= 512
  )

const validProviders = (value: unknown): value is readonly MmoommRingoProvider[] =>
  Array.isArray(value) &&
  value.length <= 100 &&
  value.every(
    (item) =>
      isRecord(item) &&
      typeof item.providerApplicationId === 'string' &&
      item.providerApplicationId.length <= 64 &&
      typeof item.providerName === 'string' &&
      item.providerName.length <= 120
  )

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

const formatMessageTime = (value: string, locale: MmoommBrowserUiLocale): string => {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date)
  } catch {
    return ''
  }
}

const newestFirst = <T extends { sequence: string }>(items: readonly T[]): T[] =>
  [...items].sort((left, right) => {
    try {
      const a = BigInt(left.sequence)
      const b = BigInt(right.sequence)
      return a > b ? -1 : a < b ? 1 : 0
    } catch {
      return 0
    }
  })

const sameBytes = (left: Uint8Array, right: Uint8Array): boolean => {
  if (left.byteLength !== right.byteLength) return false
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false
  }
  return true
}

const isByteArray = (value: unknown): value is Uint8Array =>
  ArrayBuffer.isView(value) && Object.prototype.toString.call(value) === '[object Uint8Array]'

const formatAttachmentSize = (byteSize: number, locale: MmoommBrowserUiLocale): string => {
  const numberLocale = locale === 'ru' ? 'ru-RU' : 'en-US'
  if (byteSize >= 1024 * 1024) {
    return `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 1 }).format(byteSize / (1024 * 1024))} ${localizeUiText(
      'ringoMiB',
      locale
    )}`
  }
  if (byteSize >= 1024) {
    return `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 1 }).format(byteSize / 1024)} ${localizeUiText(
      'ringoKiB',
      locale
    )}`
  }
  return `${new Intl.NumberFormat(numberLocale).format(byteSize)} ${localizeUiText('ringoBytes', locale)}`
}

const systemEventText = (event: MmoommRingoSystemEvent, locale: MmoommBrowserUiLocale): string => {
  if (event.type === 'mission_completed') {
    const missionText = `${localizeUiText('ringoMissionCompleted', locale)}: ${event.missionName[locale]}`
    return event.rewardLabel ? `${missionText} · ${localizeUiText('ringoReward', locale)}: ${event.rewardLabel[locale]}` : missionText
  }
  return `${event.memberName[locale]} ${localizeUiText('ringoJoinedOrganization', locale)} «${event.organizationName[locale]}»`
}

export const createMmoommRingoPanel = (options: {
  container: HTMLElement
  client: MmoommRingoClient
  locale: MmoommBrowserUiLocale
}): MmoommRingoPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__ringo')
  root.setAttribute('aria-label', localizeUiText('ringoTitle', locale))
  root.setAttribute('data-mmoomm-ringo', '')

  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__ringo-toolbar')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__ringo-title')
  title.textContent = localizeUiText('ringoTitle', locale)
  const refreshButton = new Button({ text: localizeUiText('ringoRefresh', locale) })
  const refreshElement = refreshButton.dom as HTMLButtonElement
  refreshElement.type = 'button'
  refreshElement.setAttribute('aria-label', localizeUiText('ringoRefresh', locale))
  toolbar.append(title, refreshElement)

  const status = createElement(document, 'p', 'mmoomm-browser-ui__ringo-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')

  const content = createElement(document, 'div', 'mmoomm-browser-ui__ringo-content')
  const sidebar = createElement(document, 'aside', 'mmoomm-browser-ui__ringo-sidebar')
  const conversationHeading = createElement(document, 'h4', 'mmoomm-browser-ui__ringo-subtitle')
  conversationHeading.textContent = localizeUiText('ringoConversations', locale)
  const conversationList = createElement(document, 'div', 'mmoomm-browser-ui__ringo-conversations')
  conversationList.setAttribute('role', 'list')
  const olderConversationsButton = new Button({ text: localizeUiText('ringoLoadOlderConversations', locale) })
  const olderConversationsElement = olderConversationsButton.dom as HTMLButtonElement
  olderConversationsElement.type = 'button'
  olderConversationsElement.hidden = true
  const providerHeading = createElement(document, 'h4', 'mmoomm-browser-ui__ringo-subtitle')
  providerHeading.textContent = localizeUiText('ringoStartConversation', locale)
  const providerList = createElement(document, 'div', 'mmoomm-browser-ui__ringo-providers')
  sidebar.append(conversationHeading, conversationList, olderConversationsElement, providerHeading, providerList)

  const thread = createElement(document, 'div', 'mmoomm-browser-ui__ringo-thread')
  const threadTitle = createElement(document, 'h4', 'mmoomm-browser-ui__ringo-subtitle')
  threadTitle.textContent = localizeUiText('ringoSelectConversation', locale)
  const participantsSection = createElement(document, 'section', 'mmoomm-browser-ui__ringo-participants')
  participantsSection.hidden = true
  const participantsHeading = createElement(document, 'h5', 'mmoomm-browser-ui__ringo-subtitle')
  participantsHeading.textContent = localizeUiText('ringoParticipants', locale)
  const participantsList = createElement(document, 'div', 'mmoomm-browser-ui__ringo-participant-list')
  participantsList.setAttribute('role', 'list')
  const olderParticipantsButton = new Button({ text: localizeUiText('ringoLoadMoreParticipants', locale) })
  const olderParticipantsElement = olderParticipantsButton.dom as HTMLButtonElement
  olderParticipantsElement.type = 'button'
  olderParticipantsElement.hidden = true
  const participantSearchForm = createElement(document, 'form', 'mmoomm-browser-ui__ringo-participant-search')
  const participantSearchLabel = createElement(document, 'label', 'mmoomm-browser-ui__ringo-composer-label')
  participantSearchLabel.textContent = localizeUiText('ringoFindParticipant', locale)
  const participantSearchInput = createElement(document, 'input', 'mmoomm-browser-ui__ringo-participant-input')
  participantSearchInput.type = 'search'
  participantSearchInput.minLength = 2
  participantSearchInput.maxLength = 120
  participantSearchInput.autocomplete = 'off'
  participantSearchLabel.appendChild(participantSearchInput)
  const participantSearchButton = new Button({ text: localizeUiText('ringoSearchParticipants', locale) })
  const participantSearchButtonElement = participantSearchButton.dom as HTMLButtonElement
  participantSearchButtonElement.type = 'submit'
  participantSearchButtonElement.disabled = true
  participantSearchForm.append(participantSearchLabel, participantSearchButtonElement)
  const participantStatus = createElement(document, 'p', 'mmoomm-browser-ui__ringo-participant-status')
  participantStatus.setAttribute('role', 'status')
  participantStatus.setAttribute('aria-live', 'polite')
  const eligibleParticipantList = createElement(document, 'div', 'mmoomm-browser-ui__ringo-eligible-participants')
  eligibleParticipantList.setAttribute('role', 'list')
  participantsSection.append(
    participantsHeading,
    participantsList,
    olderParticipantsElement,
    participantSearchForm,
    participantStatus,
    eligibleParticipantList
  )
  const olderButton = new Button({ text: localizeUiText('ringoLoadOlder', locale) })
  const olderElement = olderButton.dom as HTMLButtonElement
  olderElement.type = 'button'
  olderElement.hidden = true
  const messages = createElement(document, 'div', 'mmoomm-browser-ui__ringo-messages')
  messages.setAttribute('role', 'log')
  messages.setAttribute('aria-live', 'polite')
  messages.setAttribute('aria-relevant', 'additions text')
  messages.tabIndex = 0

  const composer = createElement(document, 'form', 'mmoomm-browser-ui__ringo-composer')
  const composerLabel = createElement(document, 'label', 'mmoomm-browser-ui__ringo-composer-label')
  composerLabel.textContent = localizeUiText('ringoMessageLabel', locale)
  const input = createElement(document, 'textarea', 'mmoomm-browser-ui__ringo-input')
  input.rows = 2
  input.maxLength = MAX_MESSAGE_LENGTH
  input.autocomplete = 'off'
  input.disabled = true
  composerLabel.appendChild(input)
  const composerTools = createElement(document, 'div', 'mmoomm-browser-ui__ringo-composer-tools')
  const attachmentInput = createElement(document, 'input', 'mmoomm-browser-ui__ringo-file-input')
  attachmentInput.type = 'file'
  attachmentInput.accept = RINGO_ATTACHMENT_MEDIA_TYPES.join(',')
  attachmentInput.tabIndex = -1
  attachmentInput.hidden = true
  attachmentInput.disabled = true
  const attachmentButton = new Button({ text: localizeUiText('ringoAttachFile', locale) })
  const attachmentButtonElement = attachmentButton.dom as HTMLButtonElement
  attachmentButtonElement.classList.add('mmoomm-browser-ui__ringo-attachment-button')
  attachmentButtonElement.type = 'button'
  attachmentButtonElement.disabled = true
  const attachmentPreview = createElement(document, 'div', 'mmoomm-browser-ui__ringo-attachment-preview')
  attachmentPreview.setAttribute('role', 'status')
  attachmentPreview.setAttribute('aria-live', 'polite')
  attachmentPreview.hidden = true
  const attachmentRemoveButton = new Button({ text: localizeUiText('ringoRemoveAttachment', locale) })
  const attachmentRemoveElement = attachmentRemoveButton.dom as HTMLButtonElement
  attachmentRemoveElement.classList.add('mmoomm-browser-ui__ringo-attachment-button')
  attachmentRemoveElement.type = 'button'
  attachmentRemoveElement.hidden = true
  composerTools.append(attachmentButtonElement, attachmentInput, attachmentPreview, attachmentRemoveElement)
  const send = new Button({ text: localizeUiText('ringoSend', locale) })
  const sendElement = send.dom as HTMLButtonElement
  sendElement.type = 'submit'
  sendElement.disabled = true
  composer.append(composerLabel, composerTools, sendElement)

  thread.append(threadTitle, participantsSection, olderElement, messages, composer)
  content.append(sidebar, thread)
  root.append(toolbar, status, content)
  container.appendChild(root)

  let disposed = false
  let conversations: MmoommRingoConversation[] = []
  let providers: MmoommRingoProvider[] = []
  let selectedConversation: MmoommRingoConversation | null = null
  let visibleMessages: MmoommRingoMessage[] = []
  let participants: MmoommRingoParticipant[] = []
  let eligibleParticipants: MmoommRingoEligibleParticipant[] = []
  let olderCursor: string | null = null
  let conversationCursor: string | null = null
  let participantCursor: string | null = null
  let conversationRequest = 0
  let messageRequest = 0
  let participantRequest = 0
  let participantSearchRequest = 0
  let hasParticipantSearch = false
  let sending = false
  let refreshing = false
  let startingProviderId: string | null = null
  let selectedAttachment: File | null = null
  let pendingSend: { conversationId: string; body: string; key: string; attachment: MmoommRingoAttachmentUpload | null } | null = null
  const invitingParticipantIds = new Set<string>()
  const conversationControls: Button[] = []
  const providerControls: Button[] = []
  const eligibleParticipantControls: Button[] = []
  const attachmentControls = [attachmentButton, attachmentRemoveButton]
  const downloadControls: Array<{ control: Button; element: HTMLButtonElement; onClick: () => void }> = []
  const downloadingAttachmentIds = new Set<string>()
  const objectUrls = new Set<string>()
  const objectUrlTimers = new Map<string, number>()
  const urlApi = document.defaultView?.URL ?? URL

  const setStatus = (value: string, tone: 'default' | 'error' | 'success' = 'default'): void => {
    status.textContent = value
    status.dataset.tone = tone
  }

  const setComposerEnabled = (enabled: boolean): void => {
    const canCompose = enabled && selectedConversation !== null && !selectedConversation.isSystemEventStream
    input.disabled = !canCompose || sending
    attachmentInput.disabled = !canCompose || sending
    attachmentButtonElement.disabled = !canCompose || sending
    attachmentRemoveElement.disabled = !canCompose || sending || !selectedAttachment
    sendElement.disabled = !canCompose || sending || input.value.trim().length === 0
  }

  const renderSelectedAttachment = (): void => {
    if (!selectedAttachment) {
      attachmentPreview.replaceChildren()
      attachmentPreview.hidden = true
      attachmentRemoveElement.hidden = true
      attachmentRemoveElement.disabled = true
      return
    }
    const name = createElement(document, 'span', 'mmoomm-browser-ui__ringo-attachment-name')
    name.textContent = selectedAttachment.name.trim()
    const size = createElement(document, 'span', 'mmoomm-browser-ui__ringo-attachment-size')
    size.textContent = formatAttachmentSize(selectedAttachment.size, locale)
    attachmentPreview.replaceChildren(name, size)
    attachmentPreview.hidden = false
    attachmentRemoveElement.hidden = false
    attachmentRemoveElement.disabled = sending || selectedConversation === null
  }

  const conversationLabel = (conversation: MmoommRingoConversation): string => {
    const workspace = conversation.workspaceName?.trim()
    return workspace ? conversation.providerName + ' · ' + workspace : conversation.providerName
  }

  const renderConversations = (): void => {
    for (const button of conversationControls.splice(0)) button.destroy()
    conversationList.replaceChildren()
    for (const conversation of conversations) {
      const label = conversationLabel(conversation)
      const unreadLabel =
        conversation.unreadCount > 0
          ? `${localizeUiText('ringoUnreadCount', locale)}: ${new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US').format(
              conversation.unreadCount
            )}`
          : ''
      const button = new Button({ text: unreadLabel ? `${label} · ${unreadLabel}` : label })
      const element = button.dom as HTMLButtonElement
      element.classList.add('mmoomm-browser-ui__ringo-conversation-button')
      element.type = 'button'
      element.setAttribute('aria-label', unreadLabel ? `${label}. ${unreadLabel}` : label)
      element.setAttribute('aria-pressed', String(selectedConversation?.id === conversation.id))
      element.title = label
      element.addEventListener('click', () => void selectConversation(conversation))
      const item = createElement(document, 'div', 'mmoomm-browser-ui__ringo-conversation')
      item.setAttribute('role', 'listitem')
      item.appendChild(element)
      conversationList.appendChild(item)
      conversationControls.push(button)
    }
    if (conversations.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__ringo-empty')
      empty.textContent = localizeUiText('ringoNoConversations', locale)
      conversationList.appendChild(empty)
    }
  }

  const renderProviders = (): void => {
    for (const button of providerControls.splice(0)) button.destroy()
    providerList.replaceChildren()
    for (const provider of providers) {
      const button = new Button({ text: provider.providerName })
      const element = button.dom as HTMLButtonElement
      element.classList.add('mmoomm-browser-ui__ringo-provider-button')
      element.disabled = startingProviderId !== null
      element.type = 'button'
      element.setAttribute('aria-label', localizeUiText('ringoStartWithProvider', locale) + ': ' + provider.providerName)
      element.addEventListener('click', () => void startConversation(provider))
      providerList.appendChild(element)
      providerControls.push(button)
    }
    if (providers.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__ringo-empty')
      empty.textContent = localizeUiText('ringoNoProviders', locale)
      providerList.appendChild(empty)
    }
  }

  const renderConversationPagination = (): void => {
    olderConversationsElement.hidden = conversationCursor === null
  }

  const revokeObjectUrl = (url: string): void => {
    const timer = objectUrlTimers.get(url)
    if (timer !== undefined) document.defaultView?.clearTimeout(timer)
    objectUrlTimers.delete(url)
    if (!objectUrls.delete(url)) return
    urlApi.revokeObjectURL(url)
  }

  const clearDownloadControls = (): void => {
    for (const { control, element, onClick } of downloadControls.splice(0)) {
      element.removeEventListener('click', onClick)
      control.destroy()
    }
  }

  const downloadAttachment = async (
    conversationId: string,
    attachment: MmoommRingoAttachment,
    button: HTMLButtonElement
  ): Promise<void> => {
    if (disposed || downloadingAttachmentIds.has(attachment.id)) return
    downloadingAttachmentIds.add(attachment.id)
    button.disabled = true
    setStatus(localizeUiText('ringoAttachmentDownloading', locale))
    try {
      const bytes = await client.downloadAttachment({ conversationId, attachmentId: attachment.id })
      if (disposed) return
      if (!isByteArray(bytes) || bytes.byteLength !== attachment.byteSize || bytes.byteLength > MAX_ATTACHMENT_BYTES) {
        throw new Error('invalid attachment response')
      }
      const crypto = document.defaultView?.crypto
      if (!crypto?.subtle) throw new Error('SHA-256 is unavailable')
      const digest = await crypto.subtle.digest('SHA-256', bytes.slice().buffer as ArrayBuffer)
      if (disposed) return
      const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
      if (sha256 !== attachment.sha256) throw new Error('attachment integrity mismatch')
      const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: attachment.mediaType })
      const objectUrl = urlApi.createObjectURL(blob)
      if (!objectUrl.startsWith('blob:')) {
        urlApi.revokeObjectURL(objectUrl)
        throw new Error('invalid download URL')
      }
      objectUrls.add(objectUrl)
      const view = document.defaultView
      if (view) {
        const timer = view.setTimeout(() => revokeObjectUrl(objectUrl), 1000)
        objectUrlTimers.set(objectUrl, timer)
      }
      const anchor = createElement(document, 'a')
      anchor.href = objectUrl
      anchor.download = attachment.fileName
      anchor.rel = 'noopener'
      anchor.style.position = 'fixed'
      anchor.style.insetInlineStart = '-10000px'
      document.body.appendChild(anchor)
      try {
        anchor.click()
      } finally {
        anchor.remove()
      }
      if (!view) revokeObjectUrl(objectUrl)
      setStatus('', 'default')
    } catch {
      if (!disposed) setStatus(localizeUiText('ringoAttachmentDownloadFailed', locale), 'error')
    } finally {
      downloadingAttachmentIds.delete(attachment.id)
      if (!disposed) button.disabled = false
    }
  }

  const renderMessages = (scrollToEnd = false): void => {
    const previousScrollBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight
    clearDownloadControls()
    messages.replaceChildren()
    for (const message of visibleMessages) {
      const article = createElement(document, 'article', 'mmoomm-browser-ui__ringo-message')
      article.dataset.messageType = message.messageType
      const header = createElement(document, 'div', 'mmoomm-browser-ui__ringo-message-header')
      const sender = createElement(document, 'strong', 'mmoomm-browser-ui__ringo-sender')
      sender.textContent = localizeUiText(
        message.messageType === 'system' ? 'ringoSystem' : message.sender === 'self' ? 'ringoYou' : 'ringoOther',
        locale
      )
      const time = createElement(document, 'time', 'mmoomm-browser-ui__ringo-time')
      time.dateTime = message.createdAt
      time.textContent = formatMessageTime(message.createdAt, locale)
      header.append(sender, time)
      const body = createElement(document, 'p', 'mmoomm-browser-ui__ringo-message-body')
      body.textContent = message.messageType === 'system' ? systemEventText(message.systemEvent, locale) : message.content
      article.append(header, body)
      if (message.attachments.length > 0) {
        const attachmentList = createElement(document, 'div', 'mmoomm-browser-ui__ringo-attachments')
        for (const attachment of message.attachments) {
          const row = createElement(document, 'div', 'mmoomm-browser-ui__ringo-attachment-download')
          const name = createElement(document, 'span', 'mmoomm-browser-ui__ringo-attachment-name')
          name.textContent = attachment.fileName
          const size = createElement(document, 'span', 'mmoomm-browser-ui__ringo-attachment-size')
          size.textContent = formatAttachmentSize(attachment.byteSize, locale)
          const control = new Button({ text: localizeUiText('ringoDownloadAttachment', locale) })
          const element = control.dom as HTMLButtonElement
          element.classList.add('mmoomm-browser-ui__ringo-attachment-button')
          element.type = 'button'
          element.setAttribute('aria-label', `${localizeUiText('ringoDownloadAttachment', locale)}: ${attachment.fileName}`)
          const onClick = (): void => void downloadAttachment(message.conversationId, attachment, element)
          element.addEventListener('click', onClick)
          row.append(name, size, element)
          attachmentList.appendChild(row)
          downloadControls.push({ control, element, onClick })
        }
        article.appendChild(attachmentList)
      }
      messages.appendChild(article)
    }
    if (scrollToEnd || previousScrollBottom <= 32) messages.scrollTop = messages.scrollHeight
  }

  const renderSelectedConversation = (): void => {
    threadTitle.textContent = selectedConversation
      ? conversationLabel(selectedConversation)
      : localizeUiText('ringoSelectConversation', locale)
    setComposerEnabled(selectedConversation !== null)
    participantsSection.hidden = selectedConversation === null || selectedConversation.isSystemEventStream
    composer.hidden = selectedConversation?.isSystemEventStream === true
    olderElement.hidden = olderCursor === null
    renderMessages()
  }

  const renderParticipants = (): void => {
    participantsList.replaceChildren()
    for (const participant of participants) {
      const item = createElement(document, 'div', 'mmoomm-browser-ui__ringo-participant')
      item.setAttribute('role', 'listitem')
      item.textContent = participant.displayName
      participantsList.appendChild(item)
    }
    olderParticipantsElement.hidden = participantCursor === null
  }

  const renderEligibleParticipants = (): void => {
    for (const control of eligibleParticipantControls.splice(0)) control.destroy()
    eligibleParticipantList.replaceChildren()
    const participantIds = new Set(participants.map(({ userId }) => userId.toLowerCase()))
    eligibleParticipants = eligibleParticipants.filter(({ userId }) => !participantIds.has(userId.toLowerCase()))
    for (const participant of eligibleParticipants) {
      const row = createElement(document, 'div', 'mmoomm-browser-ui__ringo-eligible-participant')
      row.setAttribute('role', 'listitem')
      const name = createElement(document, 'span', 'mmoomm-browser-ui__ringo-participant-name')
      name.textContent = participant.displayName
      const invite = new Button({ text: localizeUiText('ringoInviteParticipant', locale) })
      const inviteElement = invite.dom as HTMLButtonElement
      inviteElement.type = 'button'
      inviteElement.disabled = invitingParticipantIds.has(participant.userId)
      inviteElement.setAttribute('aria-label', localizeUiText('ringoInviteParticipant', locale) + ': ' + participant.displayName)
      inviteElement.addEventListener('click', () => void inviteParticipant(participant))
      row.append(name, inviteElement)
      eligibleParticipantList.appendChild(row)
      eligibleParticipantControls.push(invite)
    }
    if (hasParticipantSearch && eligibleParticipants.length === 0 && participantStatus.textContent === '') {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__ringo-empty')
      empty.textContent = localizeUiText('ringoNoEligibleParticipants', locale)
      eligibleParticipantList.appendChild(empty)
    }
  }

  const loadParticipants = async (append = false): Promise<void> => {
    const conversation = selectedConversation
    if (!conversation || conversation.isSystemEventStream || (append && !participantCursor)) return
    const requestId = ++participantRequest
    const cursor = append ? participantCursor : null
    try {
      const page = await client.listParticipants({
        conversationId: conversation.id,
        cursor,
        limit: PARTICIPANT_PAGE_SIZE
      })
      if (disposed || requestId !== participantRequest || selectedConversation?.id !== conversation.id) return
      if (!validParticipantPage(page)) throw new Error('invalid response')
      const existing = append ? participants : []
      const knownIds = new Set(existing.map(({ userId }) => userId.toLowerCase()))
      participants = [...existing, ...page.items.filter(({ userId }) => !knownIds.has(userId.toLowerCase()))]
      participantCursor = page.nextCursor
      participantStatus.textContent = ''
      renderParticipants()
      renderEligibleParticipants()
    } catch {
      if (disposed || requestId !== participantRequest) return
      participantStatus.textContent = localizeUiText('ringoParticipantsUnavailable', locale)
      participantStatus.dataset.tone = 'error'
    }
  }

  const searchEligibleParticipants = async (): Promise<void> => {
    const conversation = selectedConversation
    const search = participantSearchInput.value.trim()
    if (!conversation || conversation.isSystemEventStream || search.length < 2 || search.length > 120) return
    const requestId = ++participantSearchRequest
    hasParticipantSearch = true
    participantSearchButtonElement.disabled = true
    participantStatus.textContent = localizeUiText('ringoSearchingParticipants', locale)
    participantStatus.dataset.tone = 'default'
    eligibleParticipantList.replaceChildren()
    try {
      const result = await client.listEligibleParticipants({ conversationId: conversation.id, search })
      if (disposed || requestId !== participantSearchRequest || selectedConversation?.id !== conversation.id) return
      if (!validEligibleParticipants(result)) throw new Error('invalid response')
      eligibleParticipants = [...result]
      participantStatus.textContent = eligibleParticipants.length === 0 ? localizeUiText('ringoNoEligibleParticipants', locale) : ''
      participantStatus.dataset.tone = 'default'
      renderEligibleParticipants()
    } catch {
      if (disposed || requestId !== participantSearchRequest) return
      eligibleParticipants = []
      participantStatus.textContent = localizeUiText('ringoParticipantsUnavailable', locale)
      participantStatus.dataset.tone = 'error'
      renderEligibleParticipants()
    } finally {
      if (!disposed && requestId === participantSearchRequest) {
        participantSearchButtonElement.disabled = participantSearchInput.value.trim().length < 2
      }
    }
  }

  const inviteParticipant = async (participant: MmoommRingoEligibleParticipant): Promise<void> => {
    const conversation = selectedConversation
    if (!conversation || conversation.isSystemEventStream || invitingParticipantIds.has(participant.userId)) return
    invitingParticipantIds.add(participant.userId)
    renderEligibleParticipants()
    participantStatus.textContent = localizeUiText('ringoInvitingParticipant', locale)
    participantStatus.dataset.tone = 'default'
    try {
      const added = await client.addParticipant({
        conversationId: conversation.id,
        participantUserId: participant.userId
      })
      if (disposed || selectedConversation?.id !== conversation.id) return
      if (!validParticipantPage({ items: [added], nextCursor: null })) throw new Error('invalid response')
      if (!participants.some(({ userId }) => userId.toLowerCase() === added.userId.toLowerCase())) {
        participants = [...participants, added]
      }
      participantStatus.textContent = localizeUiText('ringoParticipantAdded', locale)
      participantStatus.dataset.tone = 'success'
      renderParticipants()
      renderEligibleParticipants()
    } catch {
      if (!disposed) {
        participantStatus.textContent = localizeUiText('ringoInviteFailed', locale)
        participantStatus.dataset.tone = 'error'
      }
    } finally {
      invitingParticipantIds.delete(participant.userId)
      if (!disposed) renderEligibleParticipants()
    }
  }

  const selectConversation = async (conversation: MmoommRingoConversation, markAsRead = true): Promise<void> => {
    const isNewConversation = selectedConversation?.id !== conversation.id
    if (isNewConversation) {
      pendingSend = null
      selectedAttachment = null
      attachmentInput.value = ''
      renderSelectedAttachment()
      visibleMessages = []
      olderCursor = null
    }
    selectedConversation = conversation
    participants = []
    participantCursor = null
    eligibleParticipants = []
    participantSearchInput.value = ''
    participantStatus.textContent = ''
    participantStatus.dataset.tone = 'default'
    hasParticipantSearch = false
    renderParticipants()
    renderEligibleParticipants()
    if (isNewConversation) input.value = ''
    renderConversations()
    renderSelectedConversation()
    if (!conversation.isSystemEventStream) void loadParticipants()
    const requestId = ++messageRequest
    setStatus(localizeUiText('ringoLoadingHistory', locale))
    try {
      const page = await client.listMessages({ conversationId: conversation.id, cursor: null, limit: PAGE_SIZE })
      if (disposed || requestId !== messageRequest || selectedConversation?.id !== conversation.id) return
      if (!validMessagePage(page)) throw new Error('invalid response')
      const existing = isNewConversation ? [] : visibleMessages
      const byId = new Map([...existing, ...newestFirst(page.items).reverse()].map((message) => [message.id, message]))
      visibleMessages = newestFirst([...byId.values()]).reverse()
      olderCursor = page.nextCursor
      renderSelectedConversation()
      setStatus('', 'default')
      const lastVisibleMessage = visibleMessages[visibleMessages.length - 1]
      if (markAsRead && lastVisibleMessage) {
        setStatus(localizeUiText('ringoMarkingRead', locale))
        try {
          const readState = await client.markConversationRead({
            conversationId: conversation.id,
            sequence: lastVisibleMessage.sequence
          })
          if (disposed || requestId !== messageRequest || selectedConversation?.id !== conversation.id) return
          if (!validReadState(readState)) throw new Error('invalid response')
          conversations = conversations.map((item) =>
            item.id === conversation.id ? { ...item, unreadCount: readState.unreadCount } : item
          )
          selectedConversation = { ...(selectedConversation ?? conversation), unreadCount: readState.unreadCount }
          renderConversations()
          setStatus('', 'default')
        } catch {
          if (!disposed && requestId === messageRequest && selectedConversation?.id === conversation.id) {
            setStatus(localizeUiText('ringoReadStateUnavailable', locale), 'error')
          }
        }
      }
    } catch {
      if (disposed || requestId !== messageRequest) return
      setStatus(localizeUiText('ringoHistoryUnavailable', locale), 'error')
    }
  }

  const loadConversations = async (append = false): Promise<void> => {
    if (append && !conversationCursor) return
    const requestId = ++conversationRequest
    const cursor = append ? conversationCursor : null
    const page = await client.listConversations(cursor)
    if (disposed || requestId !== conversationRequest) return
    if (!validConversationPage(page)) throw new Error('invalid response')
    const received = [...page.items]
    const knownIds = new Set(conversations.map(({ id }) => id))
    conversations = append ? [...conversations, ...received.filter(({ id }) => !knownIds.has(id))] : received
    conversationCursor = page.nextCursor
    renderConversations()
    renderConversationPagination()
  }

  const loadProviders = async (): Promise<void> => {
    const result = await client.listProviders()
    if (disposed) return
    if (!validProviders(result)) throw new Error('invalid response')
    providers = [...result]
    renderProviders()
  }

  const refresh = async (): Promise<void> => {
    if (disposed || refreshing) return
    refreshing = true
    refreshElement.disabled = true
    setStatus(localizeUiText('ringoRefreshing', locale))
    try {
      await Promise.all([loadProviders(), loadConversations()])
      if (selectedConversation) {
        const wasAtBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight <= 32
        const refreshedConversation = conversations.find(({ id }) => id === selectedConversation?.id) ?? selectedConversation
        await selectConversation(refreshedConversation, wasAtBottom)
      } else setStatus('', 'default')
    } catch {
      if (!disposed) setStatus(localizeUiText('ringoUnavailable', locale), 'error')
    } finally {
      refreshing = false
      if (!disposed) refreshElement.disabled = false
    }
  }

  const startConversation = async (provider: MmoommRingoProvider): Promise<void> => {
    if (startingProviderId !== null) return
    startingProviderId = provider.providerApplicationId
    renderProviders()
    setStatus(localizeUiText('ringoStartingConversation', locale))
    try {
      const conversation = await client.createConversation(provider.providerApplicationId)
      if (disposed) return
      if (!validConversation(conversation)) throw new Error('invalid response')
      await loadConversations()
      await selectConversation(conversation)
    } catch {
      if (!disposed) setStatus(localizeUiText('ringoUnavailable', locale), 'error')
    } finally {
      startingProviderId = null
      if (!disposed) renderProviders()
    }
  }

  const loadOlder = async (): Promise<void> => {
    if (!selectedConversation || !olderCursor || disposed || olderElement.disabled) return
    const conversation = selectedConversation
    const cursor = olderCursor
    const requestId = ++messageRequest
    olderElement.disabled = true
    setStatus(localizeUiText('ringoLoadingHistory', locale))
    try {
      const page = await client.listMessages({ conversationId: conversation.id, cursor, limit: PAGE_SIZE })
      if (disposed || requestId !== messageRequest || selectedConversation?.id !== conversation.id) return
      if (!validMessagePage(page)) throw new Error('invalid response')
      const currentIds = new Set(visibleMessages.map(({ id }) => id))
      const older = newestFirst(page.items)
        .reverse()
        .filter(({ id }) => !currentIds.has(id))
      visibleMessages = [...older, ...visibleMessages]
      olderCursor = page.nextCursor
      renderSelectedConversation()
      setStatus('', 'default')
    } catch {
      if (!disposed) setStatus(localizeUiText('ringoHistoryUnavailable', locale), 'error')
    } finally {
      if (!disposed) olderElement.disabled = false
    }
  }

  const submitMessage = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault()
    const conversation = selectedConversation
    const body = input.value.trim()
    if (!conversation || conversation.isSystemEventStream || !body || body.length > MAX_MESSAGE_LENGTH || sending) return
    sending = true
    setComposerEnabled(true)
    sendElement.disabled = true
    setStatus(localizeUiText('ringoSending', locale))
    try {
      let attachment: MmoommRingoAttachmentUpload | null = null
      if (selectedAttachment) {
        const file = selectedAttachment
        if (!RINGO_ATTACHMENT_MEDIA_TYPES.includes(file.type as MmoommRingoAttachmentMediaType)) {
          throw new Error('unsupported attachment type')
        }
        const fileName = file.name.trim()
        if (!fileName || fileName.length > MAX_ATTACHMENT_FILE_NAME_LENGTH || file.size < 1 || file.size > MAX_ATTACHMENT_BYTES) {
          throw new Error('invalid attachment metadata')
        }
        const content = new Uint8Array(await file.arrayBuffer())
        if (disposed || selectedConversation?.id !== conversation.id) return
        if (content.byteLength !== file.size || content.byteLength < 1 || content.byteLength > MAX_ATTACHMENT_BYTES) {
          throw new Error('invalid attachment bytes')
        }
        attachment = {
          fileName,
          mediaType: file.type as MmoommRingoAttachmentMediaType,
          content
        }
      }

      const canReusePendingKey =
        pendingSend !== null &&
        pendingSend.conversationId === conversation.id &&
        pendingSend.body === body &&
        ((pendingSend.attachment === null && attachment === null) ||
          (pendingSend.attachment !== null &&
            attachment !== null &&
            pendingSend.attachment.fileName === attachment.fileName &&
            pendingSend.attachment.mediaType === attachment.mediaType &&
            sameBytes(pendingSend.attachment.content, attachment.content)))
      if (!canReusePendingKey) {
        let key: string
        try {
          key = client.createOperationId()
        } catch {
          setStatus(localizeUiText('ringoSendFailed', locale), 'error')
          return
        }
        if (!UUID_V7_PATTERN.test(key)) {
          setStatus(localizeUiText('ringoSendFailed', locale), 'error')
          return
        }
        pendingSend = {
          conversationId: conversation.id,
          body,
          key,
          attachment: attachment ? { ...attachment, content: attachment.content.slice() } : null
        }
      }

      const pending = pendingSend
      if (!pending) throw new Error('missing Ringo send operation')
      const request = {
        conversationId: conversation.id,
        content: body,
        idempotencyKey: pending.key,
        ...(pending.attachment ? { attachment: { ...pending.attachment, content: pending.attachment.content.slice() } } : {})
      }
      const message = await client.sendMessage(request)
      if (disposed || selectedConversation?.id !== conversation.id) return
      if (!validMessage(message) || message.messageType !== 'user' || message.conversationId !== conversation.id) {
        throw new Error('invalid response')
      }
      if (!visibleMessages.some(({ id }) => id === message.id)) visibleMessages = [...visibleMessages, message]
      pendingSend = null
      input.value = ''
      selectedAttachment = null
      attachmentInput.value = ''
      renderSelectedAttachment()
      renderMessages(true)
      setStatus('', 'success')
      void loadConversations().catch(() => undefined)
    } catch {
      if (!disposed) setStatus(localizeUiText('ringoSendFailed', locale), 'error')
    } finally {
      sending = false
      if (!disposed) setComposerEnabled(selectedConversation !== null)
    }
  }

  const onChooseAttachment = (): void => {
    if (!attachmentButtonElement.disabled) attachmentInput.click()
  }
  const onAttachmentChange = (): void => {
    const file = attachmentInput.files?.item(0) ?? null
    attachmentInput.value = ''
    if (!file) return
    if (!file.name.trim() || file.name.trim().length > MAX_ATTACHMENT_FILE_NAME_LENGTH) {
      selectedAttachment = null
      pendingSend = null
      renderSelectedAttachment()
      setStatus(localizeUiText('ringoAttachmentInvalidName', locale), 'error')
      return
    }
    if (file.size < 1) {
      selectedAttachment = null
      pendingSend = null
      renderSelectedAttachment()
      setStatus(localizeUiText('ringoAttachmentEmpty', locale), 'error')
      return
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      selectedAttachment = null
      pendingSend = null
      renderSelectedAttachment()
      setStatus(localizeUiText('ringoAttachmentTooLarge', locale), 'error')
      return
    }
    if (!RINGO_ATTACHMENT_MEDIA_TYPES.includes(file.type as MmoommRingoAttachmentMediaType)) {
      selectedAttachment = null
      pendingSend = null
      renderSelectedAttachment()
      setStatus(localizeUiText('ringoAttachmentUnsupportedType', locale), 'error')
      return
    }
    selectedAttachment = file
    renderSelectedAttachment()
    setStatus(localizeUiText('ringoAttachmentReady', locale), 'default')
  }
  const onRemoveAttachment = (): void => {
    selectedAttachment = null
    pendingSend = null
    attachmentInput.value = ''
    renderSelectedAttachment()
    setStatus('', 'default')
  }

  const onRefresh = (): void => void refresh()
  const onLoadOlderConversations = (): void =>
    void loadConversations(true).catch(() => {
      if (!disposed) setStatus(localizeUiText('ringoUnavailable', locale), 'error')
    })
  const onLoadOlderMessages = (): void => void loadOlder()
  const onLoadOlderParticipants = (): void => void loadParticipants(true)
  const onSearchParticipants = (event: Event): void => {
    event.preventDefault()
    void searchEligibleParticipants()
  }
  const onParticipantSearchInput = (): void => {
    participantSearchButtonElement.disabled = participantSearchInput.value.trim().length < 2
  }
  const onSubmit = (event: Event): void => void submitMessage(event as SubmitEvent)
  const onInput = (): void => {
    const body = input.value.trim()
    if (pendingSend && pendingSend.body !== body) pendingSend = null
    sendElement.disabled = sending || selectedConversation === null || body.length === 0
  }
  const onDocumentVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') void refresh()
  }
  refreshElement.addEventListener('click', onRefresh)
  olderConversationsElement.addEventListener('click', onLoadOlderConversations)
  olderElement.addEventListener('click', onLoadOlderMessages)
  olderParticipantsElement.addEventListener('click', onLoadOlderParticipants)
  participantSearchForm.addEventListener('submit', onSearchParticipants)
  participantSearchInput.addEventListener('input', onParticipantSearchInput)
  composer.addEventListener('submit', onSubmit)
  input.addEventListener('input', onInput)
  attachmentButtonElement.addEventListener('click', onChooseAttachment)
  attachmentInput.addEventListener('change', onAttachmentChange)
  attachmentRemoveElement.addEventListener('click', onRemoveAttachment)
  document.addEventListener('visibilitychange', onDocumentVisibilityChange)
  const refreshTimer = document.defaultView?.setInterval(() => {
    if (document.visibilityState === 'visible') void refresh()
  }, POLL_INTERVAL_MS)

  renderConversations()
  renderConversationPagination()
  renderProviders()
  renderSelectedConversation()
  void refresh()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      refreshElement.removeEventListener('click', onRefresh)
      olderConversationsElement.removeEventListener('click', onLoadOlderConversations)
      olderElement.removeEventListener('click', onLoadOlderMessages)
      olderParticipantsElement.removeEventListener('click', onLoadOlderParticipants)
      participantSearchForm.removeEventListener('submit', onSearchParticipants)
      participantSearchInput.removeEventListener('input', onParticipantSearchInput)
      composer.removeEventListener('submit', onSubmit)
      input.removeEventListener('input', onInput)
      attachmentButtonElement.removeEventListener('click', onChooseAttachment)
      attachmentInput.removeEventListener('change', onAttachmentChange)
      attachmentRemoveElement.removeEventListener('click', onRemoveAttachment)
      document.removeEventListener('visibilitychange', onDocumentVisibilityChange)
      if (refreshTimer !== undefined) document.defaultView?.clearInterval(refreshTimer)
      clearDownloadControls()
      for (const [url, timer] of objectUrlTimers) {
        document.defaultView?.clearTimeout(timer)
        objectUrlTimers.delete(url)
      }
      for (const url of [...objectUrls]) revokeObjectUrl(url)
      for (const control of conversationControls.splice(0)) control.destroy()
      for (const control of providerControls.splice(0)) control.destroy()
      for (const control of eligibleParticipantControls.splice(0)) control.destroy()
      refreshButton.destroy()
      olderConversationsButton.destroy()
      olderButton.destroy()
      olderParticipantsButton.destroy()
      participantSearchButton.destroy()
      send.destroy()
      for (const control of attachmentControls) control.destroy()
      selectedAttachment = null
      pendingSend = null
      try {
        client.dispose?.()
      } catch {
        // Dispose the DOM even if the host transport has already shut down.
      }
      root.remove()
    }
  }
}
