import type { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale, localizeUiText } from './localization.js'

export type MmoommOrganizationRole = 'owner' | 'manager' | 'member'
export type MmoommOrganizationAssignableRole = 'manager' | 'member'

export type OrganizationPayloads = {
  'mmoomm.organization.list': Readonly<Record<never, never>>
  'mmoomm.organization.invitations.list': Readonly<Record<never, never>>
  'mmoomm.organization.directory.search': Readonly<{ organizationId: string; search: string; locale: MmoommBrowserUiLocale }>
  'mmoomm.organization.create': Readonly<{ name: string; description: string }>
  'mmoomm.organization.snapshot': Readonly<{ organizationId: string; locale: MmoommBrowserUiLocale }>
  'mmoomm.organization.invite': Readonly<{
    organizationId: string
    expectedRevision: number
    invitedUserId: string
    role: MmoommOrganizationAssignableRole
  }>
  'mmoomm.organization.invitation.accept': Readonly<{
    organizationId: string
    invitationId: string
    expectedRevision: number
  }>
  'mmoomm.organization.member.role.update': Readonly<{
    organizationId: string
    expectedRevision: number
    targetUserId: string
    role: MmoommOrganizationAssignableRole
  }>
  'mmoomm.organization.member.remove': Readonly<{
    organizationId: string
    expectedRevision: number
    targetUserId: string
  }>
  'mmoomm.organization.storage.deposit': Readonly<{
    organizationId: string
    expectedRevision: number
    resourceCode: string
    quantity: number
  }>
  'mmoomm.organization.storage.withdraw': Readonly<{
    organizationId: string
    expectedRevision: number
    resourceCode: string
    quantity: number
  }>
  'mmoomm.organization.treasury.snapshot': Readonly<{ organizationId: string }>
  'mmoomm.organization.treasury.deposit': Readonly<{ organizationId: string; amountMinorUnits: number }>
  'mmoomm.organization.treasury.withdraw': Readonly<{ organizationId: string; amountMinorUnits: number }>
  'mmoomm.organization.market-inventory.deposit': Readonly<{
    organizationId: string
    expectedRevision: number
    resourceCode: string
    quantity: number
  }>
}

export type MmoommOrganizationCommandName = keyof OrganizationPayloads
export type MmoommOrganizationCommand = {
  [Name in MmoommOrganizationCommandName]: Readonly<{
    contractVersion: 1
    operationId: string
    scope: 'runtime'
    commandName: Name
    payload: OrganizationPayloads[Name]
  }>
}[MmoommOrganizationCommandName]

/** Matches the authenticated host capability owned by the Platformo runtime. */
export interface MmoommBrowserOrganizationClient {
  execute(command: MmoommOrganizationCommand): Promise<unknown>
  createOperationId(): string
  dispose(): void
}

export interface MmoommOrganizationPanelHandle {
  dispose(): void
}

type LocalizedText = Readonly<{ en: string; ru: string }>
export type OrganizationCopyKey = Parameters<typeof localizeUiText>[0]
export type OrganizationMutationCommand = Extract<
  MmoommOrganizationCommand,
  {
    commandName:
      | 'mmoomm.organization.create'
      | 'mmoomm.organization.invite'
      | 'mmoomm.organization.invitation.accept'
      | 'mmoomm.organization.member.role.update'
      | 'mmoomm.organization.member.remove'
      | 'mmoomm.organization.storage.deposit'
      | 'mmoomm.organization.storage.withdraw'
      | 'mmoomm.organization.treasury.deposit'
      | 'mmoomm.organization.treasury.withdraw'
      | 'mmoomm.organization.market-inventory.deposit'
  }
>

export type OrganizationEntry = Readonly<{
  organizationId: string
  name: string
  role: MmoommOrganizationRole
  revision: number
}>
export type InvitationInboxEntry = Readonly<{
  organizationId: string
  organizationName: string
  expectedRevision: number
  invitationId: string
  role: MmoommOrganizationAssignableRole
  expiresAtMs: number
}>
export type OrganizationMember = Readonly<{
  userId: string
  displayName: string
  role: MmoommOrganizationRole
  joinedAtMs: number
}>
type OrganizationPendingInvitation = Readonly<{
  invitationId: string
  invitedUserId: string
  displayName: string
  role: MmoommOrganizationAssignableRole
  expiresAtMs: number
}>
export type OrganizationStorageItem = Readonly<{
  resourceCode: string
  unitCode: string
  name: LocalizedText
  quantity: number
  revision: number
}>
export type OrganizationView = Readonly<{
  organizationId: string
  name: string
  description: string
  role: MmoommOrganizationRole
  revision: number
  memberCount: number
  storage: Readonly<{
    capacityUnits: number
    usedUnits: number
    items: readonly OrganizationStorageItem[]
  }>
  members: readonly OrganizationMember[]
  invitations: readonly OrganizationPendingInvitation[]
}>
export type OrganizationTreasurySnapshot = Readonly<{
  organizationId: string
  currencyCode: string
  balanceMinorUnits: string
  canDeposit: boolean
  canWithdraw: boolean
}>
export type InviteCandidate = Readonly<{ userId: string; displayName: string }>
export type ButtonControl = Readonly<{ component: Button; element: HTMLButtonElement; listener: () => void }>
export type MemberControls = Readonly<{
  member: OrganizationMember
  roleSelect: HTMLSelectElement | null
  roleButton: HTMLButtonElement | null
  removeButton: HTMLButtonElement | null
}>

export const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const USER_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
export const UUID_FRAGMENT = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/iu
export const RESOURCE_CODE_PATTERN = /^[A-Z][A-Z0-9_-]{0,63}$/u
const INTEGER_STRING_PATTERN = /^(0|[1-9][0-9]{0,18})$/u
const MAX_SIGNED_INT64 = 9_223_372_036_854_775_807n
const UNIT_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/u
export const CONTROL_CHARACTER_PATTERN = {
  test(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index)
      if (code <= 0x1f || code === 0x7f) return true
    }
    return false
  }
} as const
export const DESCRIPTION_CONTROL_PATTERN = {
  test(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index)
      if (code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f) || code === 0x7f) return true
    }
    return false
  }
} as const
const MAX_ORGANIZATIONS = 100
const MAX_INVITATIONS = 100
const MAX_MEMBERS = 100
const MAX_STORAGE_ITEMS = 256
export const MAX_SEARCH_LENGTH = 80
export const MAX_QUANTITY = 1_000_000
const MAX_STORAGE_CAPACITY = 1_000_000_000

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const hasExactKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  return actual.length === expected.length && actual.every((key, index) => key === expected[index])
}

export const isUuidV7 = (value: unknown): value is string => typeof value === 'string' && UUID_V7_PATTERN.test(value)
const isUserUuid = (value: unknown): value is string => typeof value === 'string' && USER_UUID_PATTERN.test(value)
export const isRevision = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isTimestamp = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 8_640_000_000_000_000
const isQuantity = (value: unknown, max = MAX_QUANTITY): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= max
export const isPositiveQuantity = (value: unknown, max = MAX_QUANTITY): value is number => isQuantity(value, max) && (value as number) > 0
export const isVisibleText = (value: unknown, min: number, max: number): value is string =>
  typeof value === 'string' &&
  value.trim().length >= min &&
  value.length <= max &&
  !CONTROL_CHARACTER_PATTERN.test(value) &&
  !UUID_FRAGMENT.test(value)

const isLocalizedText = (value: unknown): value is LocalizedText =>
  isRecord(value) && hasExactKeys(value, ['en', 'ru']) && isVisibleText(value.en, 1, 120) && isVisibleText(value.ru, 1, 120)

const isRole = (value: unknown): value is MmoommOrganizationRole => value === 'owner' || value === 'manager' || value === 'member'
export const isAssignableRole = (value: unknown): value is MmoommOrganizationAssignableRole => value === 'manager' || value === 'member'

const isOrganizationEntry = (value: unknown): value is OrganizationEntry =>
  isRecord(value) &&
  hasExactKeys(value, ['organizationId', 'name', 'role', 'revision']) &&
  isUuidV7(value.organizationId) &&
  isVisibleText(value.name, 2, 64) &&
  isRole(value.role) &&
  isRevision(value.revision)

const isInvitationInboxEntry = (value: unknown): value is InvitationInboxEntry =>
  isRecord(value) &&
  hasExactKeys(value, ['organizationId', 'organizationName', 'expectedRevision', 'invitationId', 'role', 'expiresAtMs']) &&
  isUuidV7(value.organizationId) &&
  isVisibleText(value.organizationName, 2, 64) &&
  isRevision(value.expectedRevision) &&
  isUuidV7(value.invitationId) &&
  isAssignableRole(value.role) &&
  isTimestamp(value.expiresAtMs)

const isMember = (value: unknown): value is OrganizationMember =>
  isRecord(value) &&
  hasExactKeys(value, ['userId', 'displayName', 'role', 'joinedAtMs']) &&
  isUserUuid(value.userId) &&
  isVisibleText(value.displayName, 1, 128) &&
  isRole(value.role) &&
  isTimestamp(value.joinedAtMs)

const isPendingInvitation = (value: unknown): value is OrganizationPendingInvitation =>
  isRecord(value) &&
  hasExactKeys(value, ['invitationId', 'invitedUserId', 'role', 'expiresAtMs', 'displayName']) &&
  isUuidV7(value.invitationId) &&
  isUserUuid(value.invitedUserId) &&
  isAssignableRole(value.role) &&
  isTimestamp(value.expiresAtMs) &&
  isVisibleText(value.displayName, 1, 128)

const isStorageItem = (value: unknown): value is OrganizationStorageItem =>
  isRecord(value) &&
  hasExactKeys(value, ['resourceCode', 'unitCode', 'name', 'quantity', 'revision']) &&
  typeof value.resourceCode === 'string' &&
  RESOURCE_CODE_PATTERN.test(value.resourceCode) &&
  typeof value.unitCode === 'string' &&
  UNIT_CODE_PATTERN.test(value.unitCode) &&
  isLocalizedText(value.name) &&
  isQuantity(value.quantity, MAX_STORAGE_CAPACITY) &&
  isRevision(value.revision)

export const isOrganizationView = (value: unknown): value is OrganizationView => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      'organizationId',
      'name',
      'description',
      'role',
      'revision',
      'memberCount',
      'storage',
      'members',
      'invitations'
    ]) ||
    !isUuidV7(value.organizationId) ||
    !isVisibleText(value.name, 2, 64) ||
    typeof value.description !== 'string' ||
    value.description.length > 500 ||
    DESCRIPTION_CONTROL_PATTERN.test(value.description) ||
    UUID_FRAGMENT.test(value.description) ||
    !isRole(value.role) ||
    !isRevision(value.revision) ||
    !Number.isSafeInteger(value.memberCount) ||
    (value.memberCount as number) < 0 ||
    (value.memberCount as number) > MAX_MEMBERS ||
    !isRecord(value.storage) ||
    !hasExactKeys(value.storage, ['capacityUnits', 'usedUnits', 'items']) ||
    !isPositiveQuantity(value.storage.capacityUnits, MAX_STORAGE_CAPACITY) ||
    !isQuantity(value.storage.usedUnits, MAX_STORAGE_CAPACITY) ||
    !Array.isArray(value.storage.items) ||
    value.storage.items.length > MAX_STORAGE_ITEMS ||
    !value.storage.items.every(isStorageItem) ||
    !Array.isArray(value.members) ||
    value.members.length > MAX_MEMBERS ||
    !value.members.every(isMember) ||
    !Array.isArray(value.invitations) ||
    value.invitations.length > MAX_INVITATIONS ||
    !value.invitations.every(isPendingInvitation)
  ) {
    return false
  }
  const storage = value.storage as { capacityUnits: number; usedUnits: number; items: OrganizationStorageItem[] }
  const members = value.members as OrganizationMember[]
  const invitations = value.invitations as OrganizationPendingInvitation[]
  const items = storage.items
  if (storage.usedUnits > storage.capacityUnits) return false
  if (items.reduce((total, item) => total + item.quantity, 0) !== storage.usedUnits) return false
  if (members.filter((member) => member.role === 'owner').length !== 1) return false
  if (members.length !== value.memberCount) return false
  if (new Set(members.map((member) => member.userId)).size !== members.length) return false
  if (new Set(invitations.map((invitation) => invitation.invitationId)).size !== invitations.length) return false
  if (new Set(invitations.map((invitation) => invitation.invitedUserId)).size !== invitations.length) return false
  if (new Set(items.map((item) => item.resourceCode)).size !== items.length) return false
  return true
}

export const isOrganizationTreasurySnapshot = (value: unknown): value is OrganizationTreasurySnapshot => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['organizationId', 'currencyCode', 'balanceMinorUnits', 'canDeposit', 'canWithdraw']) ||
    !isUuidV7(value.organizationId) ||
    typeof value.currencyCode !== 'string' ||
    !/^[A-Z][A-Z0-9_-]{0,15}$/u.test(value.currencyCode) ||
    typeof value.balanceMinorUnits !== 'string' ||
    !INTEGER_STRING_PATTERN.test(value.balanceMinorUnits) ||
    typeof value.canDeposit !== 'boolean' ||
    typeof value.canWithdraw !== 'boolean'
  ) {
    return false
  }
  try {
    return BigInt(value.balanceMinorUnits) <= MAX_SIGNED_INT64
  } catch {
    return false
  }
}

export const isListResult = (value: unknown): value is Readonly<{ organizations: readonly OrganizationEntry[] }> =>
  isRecord(value) &&
  hasExactKeys(value, ['organizations']) &&
  Array.isArray(value.organizations) &&
  value.organizations.length <= MAX_ORGANIZATIONS &&
  value.organizations.every(isOrganizationEntry) &&
  new Set(value.organizations.map((entry) => (entry as OrganizationEntry).organizationId)).size === value.organizations.length

export const isInboxResult = (value: unknown): value is Readonly<{ invitations: readonly InvitationInboxEntry[] }> =>
  isRecord(value) &&
  hasExactKeys(value, ['invitations']) &&
  Array.isArray(value.invitations) &&
  value.invitations.length <= MAX_INVITATIONS &&
  value.invitations.every(isInvitationInboxEntry) &&
  new Set(value.invitations.map((entry) => (entry as InvitationInboxEntry).invitationId)).size === value.invitations.length

export const isDirectoryResult = (value: unknown): value is Readonly<{ users: readonly InviteCandidate[] }> =>
  isRecord(value) &&
  hasExactKeys(value, ['users']) &&
  Array.isArray(value.users) &&
  value.users.length <= 50 &&
  value.users.every(
    (user) =>
      isRecord(user) && hasExactKeys(user, ['userId', 'displayName']) && isUserUuid(user.userId) && isVisibleText(user.displayName, 1, 128)
  ) &&
  new Set(value.users.map((user) => (user as InviteCandidate).userId)).size === value.users.length

export const unwrapCompletedResult = (value: unknown, operationId: string): Record<string, unknown> | null => {
  const envelope = isRecord(value) && hasExactKeys(value, ['response']) ? value.response : value
  if (
    !isRecord(envelope) ||
    !hasExactKeys(envelope, ['contractVersion', 'operationId', 'status', 'result']) ||
    envelope.contractVersion !== 1 ||
    envelope.operationId !== operationId ||
    envelope.status !== 'completed' ||
    !isRecord(envelope.result)
  ) {
    return null
  }
  return envelope.result
}

export const createElement = <Tag extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: Tag,
  className?: string
): HTMLElementTagNameMap[Tag] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

export const formatDate = (value: number, locale: MmoommBrowserUiLocale, fallback: string): string => {
  const date = new Date(value)
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : fallback
}
