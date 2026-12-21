import { Button, TextInput } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'
import {
  CONTROL_CHARACTER_PATTERN,
  createElement,
  DESCRIPTION_CONTROL_PATTERN,
  formatDate,
  hasExactKeys,
  isAssignableRole,
  isDirectoryResult,
  isInboxResult,
  isListResult,
  isOrganizationView,
  isOrganizationTreasurySnapshot,
  isPositiveQuantity,
  isRevision,
  isUuidV7,
  isVisibleText,
  MAX_QUANTITY,
  MAX_SEARCH_LENGTH,
  RESOURCE_CODE_PATTERN,
  unwrapCompletedResult,
  UUID_FRAGMENT,
  UUID_V7_PATTERN,
  type ButtonControl,
  type InvitationInboxEntry,
  type InviteCandidate,
  type MemberControls,
  type MmoommBrowserOrganizationClient,
  type MmoommOrganizationAssignableRole,
  type MmoommOrganizationCommand,
  type MmoommOrganizationCommandName,
  type MmoommOrganizationPanelHandle,
  type MmoommOrganizationRole,
  type OrganizationCopyKey,
  type OrganizationEntry,
  type OrganizationMember,
  type OrganizationMutationCommand,
  type OrganizationPayloads,
  type OrganizationStorageItem,
  type OrganizationTreasurySnapshot,
  type OrganizationView
} from './organizationPanelContracts.js'
import { formatCurrencyUnits, parseCurrencyAmountToUnits } from './marketPanelContracts.js'
export type {
  MmoommBrowserOrganizationClient,
  MmoommOrganizationAssignableRole,
  MmoommOrganizationCommand,
  MmoommOrganizationCommandName,
  MmoommOrganizationPanelHandle,
  MmoommOrganizationRole
}

export const createMmoommOrganizationPanel = (options: {
  container: HTMLElement
  client: MmoommBrowserOrganizationClient
  locale: MmoommBrowserUiLocale
}): MmoommOrganizationPanelHandle => {
  const { container, client, locale } = options
  if (!container?.ownerDocument) throw new TypeError('An organization panel container is required.')

  const document = container.ownerDocument
  const copy = (key: OrganizationCopyKey): string => localizeUiText(key, locale)
  const requireTextInput = (component: TextInput): HTMLInputElement => {
    const input = component.dom.querySelector<HTMLInputElement>('input')
    if (!input) {
      component.destroy()
      throw new TypeError('An organization text input could not be created.')
    }
    return input
  }
  const root = createElement(document, 'section', 'mmoomm-browser-ui__organization mmoomm-browser-ui__panel')
  root.dataset.mmoommOrganization = ''
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', copy('organizationTitle'))
  const heading = createElement(document, 'h3', 'mmoomm-browser-ui__panel-title')
  heading.textContent = copy('organizationTitle')
  const status = createElement(document, 'p', 'mmoomm-browser-ui__status-message')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__status-line')
  const content = createElement(document, 'div', 'mmoomm-browser-ui__organization-content')

  const pickerSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const pickerHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  pickerHeading.textContent = copy('organizationChoose')
  const pickerLabel = createElement(document, 'label')
  pickerLabel.append(document.createTextNode(copy('organizationChoose') + ' '))
  const organizationSelect = createElement(document, 'select')
  organizationSelect.setAttribute('aria-label', copy('organizationChoose'))
  pickerLabel.append(organizationSelect)
  const organizationEmpty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  pickerSection.append(pickerHeading, pickerLabel, organizationEmpty)

  const createSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const createHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  createHeading.textContent = copy('organizationCreate')
  const nameLabel = createElement(document, 'label')
  nameLabel.append(document.createTextNode(copy('organizationName') + ' '))
  const nameInput = createElement(document, 'input')
  nameInput.type = 'text'
  nameInput.maxLength = 64
  nameInput.autocomplete = 'organization'
  nameInput.setAttribute('aria-label', copy('organizationName'))
  nameLabel.append(nameInput)
  const descriptionLabel = createElement(document, 'label')
  descriptionLabel.append(document.createTextNode(copy('organizationDescription') + ' '))
  const descriptionInput = createElement(document, 'textarea')
  descriptionInput.maxLength = 500
  descriptionInput.rows = 3
  descriptionInput.setAttribute('aria-label', copy('organizationDescription'))
  descriptionLabel.append(descriptionInput)
  const createValidation = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  createSection.append(createHeading, nameLabel, descriptionLabel, createValidation)

  const inboxSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const inboxHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  inboxHeading.textContent = copy('organizationInbox')
  const inboxList = createElement(document, 'div', 'mmoomm-browser-ui__organization-list')
  inboxSection.append(inboxHeading, inboxList)

  const snapshotContent = createElement(document, 'div', 'mmoomm-browser-ui__organization-snapshot')
  const summarySection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const summaryHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  const summaryDescription = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const summaryRole = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const summaryCapacity = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  summarySection.append(summaryHeading, summaryDescription, summaryRole, summaryCapacity)

  const inviteSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const inviteHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  inviteHeading.textContent = copy('organizationInvite')
  const searchLabel = createElement(document, 'label')
  searchLabel.append(document.createTextNode(copy('organizationSearchUsers') + ' '))
  const searchInput = createElement(document, 'input')
  searchInput.type = 'search'
  searchInput.maxLength = MAX_SEARCH_LENGTH
  searchInput.setAttribute('aria-label', copy('organizationSearchUsers'))
  searchLabel.append(searchInput)
  const candidateLabel = createElement(document, 'label')
  candidateLabel.append(document.createTextNode(copy('organizationInviteUser') + ' '))
  const candidateSelect = createElement(document, 'select')
  candidateSelect.setAttribute('aria-label', copy('organizationInviteUser'))
  candidateLabel.append(candidateSelect)
  const roleLabel = createElement(document, 'label')
  roleLabel.append(document.createTextNode(copy('organizationRole') + ' '))
  const inviteRoleSelect = createElement(document, 'select')
  inviteRoleSelect.setAttribute('aria-label', copy('organizationRole'))
  roleLabel.append(inviteRoleSelect)
  const candidateMessage = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  inviteSection.append(inviteHeading, searchLabel, candidateLabel, roleLabel, candidateMessage)

  const membersSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const membersHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  membersHeading.textContent = copy('organizationMembers')
  const membersList = createElement(document, 'div', 'mmoomm-browser-ui__organization-list')
  membersSection.append(membersHeading, membersList)

  const invitationsSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const invitationsHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  invitationsHeading.textContent = copy('organizationInvitationHistory')
  const invitationsList = createElement(document, 'div', 'mmoomm-browser-ui__organization-list')
  invitationsSection.append(invitationsHeading, invitationsList)

  const storageSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const storageHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  storageHeading.textContent = copy('organizationStorage')
  const storageCapacity = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const depositCodeLabel = createElement(document, 'label')
  depositCodeLabel.append(document.createTextNode(copy('organizationResourceCode') + ' '))
  const depositCodeInput = createElement(document, 'input')
  depositCodeInput.type = 'text'
  depositCodeInput.maxLength = 64
  depositCodeInput.autocomplete = 'off'
  depositCodeInput.setAttribute('aria-label', copy('organizationResourceCode'))
  depositCodeLabel.append(depositCodeInput)
  const depositHelp = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  depositHelp.textContent = copy('organizationDepositHelp')
  const depositQuantityLabel = createElement(document, 'label')
  depositQuantityLabel.append(document.createTextNode(copy('organizationQuantity') + ' '))
  const depositQuantityInput = createElement(document, 'input')
  depositQuantityInput.type = 'number'
  depositQuantityInput.min = '1'
  depositQuantityInput.max = String(MAX_QUANTITY)
  depositQuantityInput.step = '1'
  depositQuantityInput.value = '1'
  depositQuantityInput.setAttribute('aria-label', copy('organizationQuantity'))
  depositQuantityLabel.append(depositQuantityInput)
  const depositMessage = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const storageList = createElement(document, 'div', 'mmoomm-browser-ui__organization-list')
  const withdrawLabel = createElement(document, 'label')
  withdrawLabel.append(document.createTextNode(copy('organizationWithdrawItem') + ' '))
  const withdrawSelect = createElement(document, 'select')
  withdrawSelect.setAttribute('aria-label', copy('organizationWithdrawItem'))
  withdrawLabel.append(withdrawSelect)
  const withdrawQuantityLabel = createElement(document, 'label')
  withdrawQuantityLabel.append(document.createTextNode(copy('organizationQuantity') + ' '))
  const withdrawQuantityInput = createElement(document, 'input')
  withdrawQuantityInput.type = 'number'
  withdrawQuantityInput.min = '1'
  withdrawQuantityInput.max = String(MAX_QUANTITY)
  withdrawQuantityInput.step = '1'
  withdrawQuantityInput.value = '1'
  withdrawQuantityInput.setAttribute('aria-label', copy('organizationQuantity'))
  withdrawQuantityLabel.append(withdrawQuantityInput)
  const withdrawMessage = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  storageSection.append(
    storageHeading,
    storageCapacity,
    depositCodeLabel,
    depositHelp,
    depositQuantityLabel,
    depositMessage,
    storageList,
    withdrawLabel,
    withdrawQuantityLabel,
    withdrawMessage
  )

  const treasurySection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const treasuryHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  treasuryHeading.textContent = copy('organizationTreasury')
  const treasuryBalance = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  const treasuryMessage = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  treasuryMessage.setAttribute('role', 'status')
  treasuryMessage.setAttribute('aria-live', 'polite')
  const treasuryAmountComponent = new TextInput({ value: '' })
  const treasuryAmountInput = requireTextInput(treasuryAmountComponent)
  treasuryAmountComponent.dom.classList.add('mmoomm-browser-ui__organization-input')
  treasuryAmountInput.type = 'text'
  treasuryAmountInput.inputMode = 'decimal'
  treasuryAmountInput.autocomplete = 'off'
  treasuryAmountInput.maxLength = 24
  treasuryAmountInput.setAttribute('aria-label', copy('organizationTreasuryAmount'))
  const treasuryAmountLabel = createElement(document, 'label')
  treasuryAmountLabel.append(document.createTextNode(copy('organizationTreasuryAmount') + ' '), treasuryAmountComponent.dom)
  const treasuryAmountHelp = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  treasuryAmountHelp.textContent = copy('organizationCurrencyPrecision')
  treasurySection.append(treasuryHeading, treasuryBalance, treasuryAmountLabel, treasuryAmountHelp, treasuryMessage)

  const marketInventorySection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const marketInventoryHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  marketInventoryHeading.textContent = copy('organizationMarketInventory')
  const marketInventoryHelp = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  marketInventoryHelp.textContent = copy('organizationMarketInventoryHelp')
  const marketInventoryItemLabel = createElement(document, 'label')
  marketInventoryItemLabel.append(document.createTextNode(copy('organizationMarketInventoryItem') + ' '))
  const marketInventoryItemSelect = createElement(document, 'select')
  marketInventoryItemSelect.setAttribute('aria-label', copy('organizationMarketInventoryItem'))
  marketInventoryItemLabel.append(marketInventoryItemSelect)
  const marketInventoryQuantityComponent = new TextInput({ value: '1' })
  const marketInventoryQuantityInput = requireTextInput(marketInventoryQuantityComponent)
  marketInventoryQuantityComponent.dom.classList.add('mmoomm-browser-ui__organization-input')
  marketInventoryQuantityInput.type = 'text'
  marketInventoryQuantityInput.inputMode = 'numeric'
  marketInventoryQuantityInput.autocomplete = 'off'
  marketInventoryQuantityInput.maxLength = 10
  marketInventoryQuantityInput.setAttribute('aria-label', copy('organizationMarketInventoryQuantity'))
  const marketInventoryQuantityLabel = createElement(document, 'label')
  marketInventoryQuantityLabel.append(
    document.createTextNode(copy('organizationMarketInventoryQuantity') + ' '),
    marketInventoryQuantityComponent.dom
  )
  const marketInventoryMessage = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
  marketInventoryMessage.setAttribute('role', 'status')
  marketInventoryMessage.setAttribute('aria-live', 'polite')
  marketInventorySection.append(
    marketInventoryHeading,
    marketInventoryHelp,
    marketInventoryItemLabel,
    marketInventoryQuantityLabel,
    marketInventoryMessage
  )

  snapshotContent.append(
    summarySection,
    inviteSection,
    membersSection,
    invitationsSection,
    storageSection,
    treasurySection,
    marketInventorySection
  )
  content.append(pickerSection, createSection, inboxSection, snapshotContent)
  root.append(heading, toolbar, status, content)
  container.appendChild(root)

  let disposed = false
  let busy = false
  let requiresRefresh = false
  let organizations: readonly OrganizationEntry[] = []
  let invitations: readonly InvitationInboxEntry[] = []
  let view: OrganizationView | null = null
  let treasury: OrganizationTreasurySnapshot | null = null
  let treasuryUnavailable = false
  let selectedOrganizationId = ''
  let candidates: readonly InviteCandidate[] = []
  let ambiguousCandidateCount = 0
  let selectedCandidateId = ''
  let uncertainCommand: OrganizationMutationCommand | null = null
  let uncertainOrganizationId = ''
  let uncertainTreasuryCurrencyCode: string | null = null
  let memberControls: MemberControls[] = []
  const staticButtons: ButtonControl[] = []
  const inboxButtons: ButtonControl[] = []
  const memberButtons: ButtonControl[] = []
  const staticCleanups: Array<() => void> = []
  const inboxCleanups: Array<() => void> = []
  const memberCleanups: Array<() => void> = []

  const setStatus = (key: OrganizationCopyKey, tone: 'default' | 'error' | 'success' = 'default'): void => {
    if (disposed) return
    status.textContent = copy(key)
    status.dataset.tone = tone
    status.setAttribute('role', tone === 'error' ? 'alert' : 'status')
    status.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite')
  }

  const makeOperationId = (): string => {
    const operationId = client.createOperationId()
    if (!UUID_V7_PATTERN.test(operationId)) throw new TypeError('Invalid organization operation identifier.')
    return operationId
  }

  const makeCommand = <Name extends MmoommOrganizationCommandName>(
    commandName: Name,
    payload: OrganizationPayloads[Name]
  ): Extract<MmoommOrganizationCommand, { commandName: Name }> =>
    ({ contractVersion: 1, operationId: makeOperationId(), scope: 'runtime', commandName, payload } as Extract<
      MmoommOrganizationCommand,
      { commandName: Name }
    >)

  const query = async (command: MmoommOrganizationCommand): Promise<Record<string, unknown>> => {
    const result = unwrapCompletedResult(await client.execute(command), command.operationId)
    if (!result) throw new TypeError('Invalid organization host response.')
    return result
  }

  const cleanupButtons = (buttons: ButtonControl[], cleanups: Array<() => void>): void => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    for (const control of buttons.splice(0).reverse()) {
      control.element.removeEventListener('click', control.listener)
      control.component.destroy()
    }
  }

  const createButton = (
    parent: HTMLElement,
    label: string,
    action: string,
    callback: () => void | Promise<void>,
    buttons: ButtonControl[],
    cleanups: Array<() => void>
  ): HTMLButtonElement => {
    const component = new Button({ text: label })
    const element = component.dom as HTMLButtonElement
    element.type = 'button'
    element.dataset.organizationAction = action
    element.setAttribute('aria-label', label)
    const listener = (): void => {
      if (!disposed) {
        void Promise.resolve()
          .then(callback)
          .catch(() => setStatus('organizationUnavailable', 'error'))
      }
    }
    element.addEventListener('click', listener)
    buttons.push({ component, element, listener })
    cleanups.push(() => element.removeEventListener('click', listener))
    parent.appendChild(element)
    return element
  }

  const refreshButton = createButton(
    toolbar,
    copy('organizationRefresh'),
    'refresh',
    () => refreshWorkspace(),
    staticButtons,
    staticCleanups
  )
  const retryButton = createButton(
    toolbar,
    copy('organizationRetryUpdate'),
    'retry-update',
    () => retryUncertainCommand(),
    staticButtons,
    staticCleanups
  )
  retryButton.hidden = true
  const createOrganizationButton = createButton(
    createSection,
    copy('organizationCreate'),
    'create',
    () => createOrganization(),
    staticButtons,
    staticCleanups
  )
  const searchButton = createButton(
    inviteSection,
    copy('organizationSearch'),
    'search-directory',
    () => searchDirectory(),
    staticButtons,
    staticCleanups
  )
  const inviteButton = createButton(
    inviteSection,
    copy('organizationSendInvite'),
    'invite',
    () => inviteCandidate(),
    staticButtons,
    staticCleanups
  )
  const depositButton = createButton(
    storageSection,
    copy('organizationDeposit'),
    'deposit',
    () => mutateStorage('deposit'),
    staticButtons,
    staticCleanups
  )
  const withdrawButton = createButton(
    storageSection,
    copy('organizationWithdraw'),
    'withdraw',
    () => mutateStorage('withdraw'),
    staticButtons,
    staticCleanups
  )
  const treasuryDepositButton = createButton(
    treasurySection,
    copy('organizationTreasuryDeposit'),
    'treasury-deposit',
    () => mutateTreasury('deposit'),
    staticButtons,
    staticCleanups
  )
  const treasuryWithdrawButton = createButton(
    treasurySection,
    copy('organizationTreasuryWithdraw'),
    'treasury-withdraw',
    () => mutateTreasury('withdraw'),
    staticButtons,
    staticCleanups
  )
  const marketInventoryDepositButton = createButton(
    marketInventorySection,
    copy('organizationMarketInventoryDeposit'),
    'market-inventory-deposit',
    () => depositMarketInventory(),
    staticButtons,
    staticCleanups
  )
  staticCleanups.push(
    () => treasuryAmountComponent.destroy(),
    () => marketInventoryQuantityComponent.destroy()
  )

  const isLocked = (): boolean => busy || requiresRefresh || uncertainCommand !== null

  const localizedRole = (role: MmoommOrganizationRole | MmoommOrganizationAssignableRole): string => {
    const keys: Record<MmoommOrganizationRole, OrganizationCopyKey> = {
      owner: 'organizationRoleOwner',
      manager: 'organizationRoleManager',
      member: 'organizationRoleMember'
    }
    return copy(keys[role as MmoommOrganizationRole])
  }

  const uniqueName = (name: string, records: readonly { displayName: string }[]): boolean =>
    records.filter((entry) => entry.displayName.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase()).length === 1

  const selectedCandidate = (): InviteCandidate | null => candidates.find((candidate) => candidate.userId === selectedCandidateId) ?? null

  const selectedStorageItem = (): OrganizationStorageItem | null =>
    view?.storage.items.find((item) => item.resourceCode === withdrawSelect.value) ?? null

  const selectedMarketInventoryItem = (): OrganizationStorageItem | null =>
    view?.storage.items.find((item) => item.resourceCode === marketInventoryItemSelect.value) ?? null

  const positiveWholeTextInput = (input: HTMLInputElement, max: number): number | null => {
    const value = input.value.trim()
    if (!/^[1-9][0-9]{0,6}$/u.test(value)) return null
    const quantity = Number(value)
    return isPositiveQuantity(quantity, max) ? quantity : null
  }

  const positiveInput = (input: HTMLInputElement, max: number): number | null => {
    const value = Number(input.value)
    return isPositiveQuantity(value, max) ? value : null
  }

  const formatRoleText = (role: MmoommOrganizationRole | MmoommOrganizationAssignableRole): string =>
    copy('organizationRole') + ': ' + localizedRole(role)

  const renderOrganizationPicker = (preferredOrganizationId = selectedOrganizationId): void => {
    const option = createElement(document, 'option')
    option.value = ''
    option.textContent = copy('organizationChoosePlaceholder')
    organizationSelect.replaceChildren(option)
    const labelCounts = new Map<string, number>()
    for (const organization of organizations) {
      const label = organization.name.trim().toLocaleLowerCase()
      labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1)
    }
    const selectableOrganizations = organizations.filter(
      (organization) => labelCounts.get(organization.name.trim().toLocaleLowerCase()) === 1
    )
    selectedOrganizationId =
      selectableOrganizations.find((organization) => organization.organizationId === preferredOrganizationId)?.organizationId ??
      selectableOrganizations[0]?.organizationId ??
      ''
    for (const organization of selectableOrganizations) {
      const choice = createElement(document, 'option')
      choice.value = organization.organizationId
      choice.textContent = organization.name
      organizationSelect.appendChild(choice)
    }
    organizationSelect.value = selectedOrganizationId
    organizationEmpty.textContent =
      organizations.length === 0
        ? copy('organizationListEmpty')
        : selectableOrganizations.length < organizations.length
        ? copy('organizationAmbiguousNames')
        : ''
  }

  const renderInbox = (): void => {
    cleanupButtons(inboxButtons, inboxCleanups)
    inboxList.replaceChildren()
    if (invitations.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      empty.textContent = copy('organizationInboxEmpty')
      inboxList.appendChild(empty)
      return
    }
    const labels = invitations.map((invitation) =>
      [invitation.organizationName.trim().toLocaleLowerCase(), invitation.role, String(invitation.expiresAtMs)].join('|')
    )
    for (const [index, invitation] of invitations.entries()) {
      const card = createElement(document, 'article', 'mmoomm-browser-ui__panel')
      const title = createElement(document, 'h5', 'mmoomm-browser-ui__section-title')
      title.textContent = invitation.organizationName
      const role = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      role.textContent = formatRoleText(invitation.role)
      const expiry = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      expiry.textContent =
        copy('organizationInvitationExpires') + ': ' + formatDate(invitation.expiresAtMs, locale, copy('organizationDateUnavailable'))
      card.append(title, role, expiry)
      const ambiguous = labels.filter((label) => label === labels[index]).length > 1
      if (ambiguous) {
        const note = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
        note.textContent = copy('organizationAmbiguousNames')
        card.appendChild(note)
      } else {
        const accept = createButton(
          card,
          copy('organizationAcceptInvite'),
          'accept-invitation',
          () => acceptInvitation(invitation),
          inboxButtons,
          inboxCleanups
        )
        accept.disabled = isLocked()
      }
      inboxList.appendChild(card)
    }
  }

  const renderCandidates = (): void => {
    const placeholder = createElement(document, 'option')
    placeholder.value = ''
    placeholder.textContent = copy('organizationChooseInvitee')
    candidateSelect.replaceChildren(placeholder)
    for (const candidate of candidates) {
      const option = createElement(document, 'option')
      option.value = candidate.userId
      option.textContent = candidate.displayName
      candidateSelect.appendChild(option)
    }
    candidateSelect.value = selectedCandidateId
    if (ambiguousCandidateCount > 0) {
      candidateMessage.textContent = copy('organizationAmbiguousUsers')
    } else if (searchInput.value.trim().length > 0 && candidates.length === 0) {
      candidateMessage.textContent = copy('organizationNoCandidates')
    } else {
      candidateMessage.textContent = ''
    }
  }

  const renderSnapshot = (
    next: OrganizationView | null,
    nextTreasury: OrganizationTreasurySnapshot | null = null,
    nextTreasuryUnavailable = false
  ): void => {
    cleanupButtons(memberButtons, memberCleanups)
    view = next
    treasury = nextTreasury
    treasuryUnavailable = nextTreasuryUnavailable
    memberControls = []
    candidates = []
    ambiguousCandidateCount = 0
    selectedCandidateId = ''
    snapshotContent.hidden = next === null
    if (!next) {
      summaryHeading.textContent = ''
      summaryDescription.textContent = ''
      summaryRole.textContent = ''
      summaryCapacity.textContent = ''
      membersList.replaceChildren()
      invitationsList.replaceChildren()
      storageList.replaceChildren()
      marketInventoryItemSelect.replaceChildren()
      treasuryBalance.textContent = ''
      treasuryMessage.textContent = ''
      marketInventoryMessage.textContent = ''
      inviteSection.hidden = true
      membersSection.hidden = true
      invitationsSection.hidden = true
      storageSection.hidden = true
      treasurySection.hidden = true
      marketInventorySection.hidden = true
      renderCandidates()
      updateControlState()
      return
    }

    summaryHeading.textContent = next.name
    summaryDescription.textContent = next.description
    summaryRole.textContent = formatRoleText(next.role)
    summaryCapacity.textContent =
      copy('organizationMembers') +
      ': ' +
      String(next.memberCount) +
      ' · ' +
      copy('organizationStorageCapacity') +
      ': ' +
      String(next.storage.usedUnits) +
      ' / ' +
      String(next.storage.capacityUnits) +
      ' ' +
      copy('organizationCapacityUnits')
    const canInvite = next.role === 'owner' || next.role === 'manager'
    inviteSection.hidden = !canInvite
    membersSection.hidden = false
    invitationsSection.hidden = !canInvite
    storageSection.hidden = false
    treasurySection.hidden = false
    marketInventorySection.hidden = next.role !== 'owner' && next.role !== 'manager'

    inviteRoleSelect.replaceChildren()
    const inviteRoles: readonly MmoommOrganizationAssignableRole[] = next.role === 'owner' ? ['member', 'manager'] : ['member']
    for (const role of inviteRoles) {
      const option = createElement(document, 'option')
      option.value = role
      option.textContent = localizedRole(role)
      inviteRoleSelect.appendChild(option)
    }

    membersList.replaceChildren()
    for (const member of next.members) {
      const card = createElement(document, 'article', 'mmoomm-browser-ui__panel')
      const name = createElement(document, 'h5', 'mmoomm-browser-ui__section-title')
      name.textContent = member.displayName
      const roleSummary = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      roleSummary.textContent = formatRoleText(member.role)
      const joined = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      joined.textContent = copy('organizationJoined') + ': ' + formatDate(member.joinedAtMs, locale, copy('organizationDateUnavailable'))
      card.append(name, roleSummary, joined)
      const sameNameCount = next.members.filter(
        (other) => other.displayName.trim().toLocaleLowerCase() === member.displayName.trim().toLocaleLowerCase()
      ).length
      const canEditRole = next.role === 'owner' && member.role !== 'owner' && sameNameCount === 1
      let roleSelect: HTMLSelectElement | null = null
      let roleButton: HTMLButtonElement | null = null
      if (canEditRole) {
        roleSelect = createElement(document, 'select')
        roleSelect.setAttribute('aria-label', copy('organizationChangeRole') + ': ' + member.displayName)
        for (const role of ['member', 'manager'] as const) {
          const option = createElement(document, 'option')
          option.value = role
          option.textContent = localizedRole(role)
          roleSelect.appendChild(option)
        }
        roleSelect.value = member.role === 'manager' ? 'manager' : 'member'
        const onRoleChange = (): void => updateControlState()
        roleSelect.addEventListener('change', onRoleChange)
        memberCleanups.push(() => roleSelect?.removeEventListener('change', onRoleChange))
        card.appendChild(roleSelect)
        roleButton = createButton(
          card,
          copy('organizationSaveRole'),
          'update-role',
          () => updateMemberRole(member, roleSelect?.value as MmoommOrganizationAssignableRole),
          memberButtons,
          memberCleanups
        )
      } else if (sameNameCount > 1) {
        const ambiguous = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
        ambiguous.textContent = copy('organizationAmbiguousMember')
        card.appendChild(ambiguous)
      }
      const canRemove =
        sameNameCount === 1 && member.role !== 'owner' && (next.role === 'owner' || (next.role === 'manager' && member.role === 'member'))
      const removeButton = canRemove
        ? createButton(card, copy('organizationRemoveMember'), 'remove-member', () => removeMember(member), memberButtons, memberCleanups)
        : null
      membersList.appendChild(card)
      memberControls.push({ member, roleSelect, roleButton, removeButton })
    }

    invitationsList.replaceChildren()
    if (next.invitations.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      empty.textContent = copy('organizationPendingEmpty')
      invitationsList.appendChild(empty)
    }
    for (const invitation of next.invitations) {
      const row = createElement(document, 'article', 'mmoomm-browser-ui__panel')
      const invitee = createElement(document, 'h5', 'mmoomm-browser-ui__section-title')
      invitee.textContent = invitation.displayName
      const details = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      details.textContent =
        formatRoleText(invitation.role) +
        ' · ' +
        copy('organizationInvitationPending') +
        ' · ' +
        formatDate(invitation.expiresAtMs, locale, copy('organizationDateUnavailable'))
      row.append(invitee, details)
      invitationsList.appendChild(row)
    }

    storageCapacity.textContent =
      copy('organizationStorageCapacity') +
      ': ' +
      String(next.storage.usedUnits) +
      ' / ' +
      String(next.storage.capacityUnits) +
      ' ' +
      copy('organizationCapacityUnits')
    withdrawSelect.replaceChildren()
    for (const item of next.storage.items) {
      const option = createElement(document, 'option')
      option.value = item.resourceCode
      option.textContent = item.name[locale] + ' · ' + String(item.quantity) + ' ' + item.unitCode
      withdrawSelect.appendChild(option)
    }
    marketInventoryItemSelect.replaceChildren()
    for (const item of next.storage.items) {
      const option = createElement(document, 'option')
      option.value = item.resourceCode
      option.textContent = item.name[locale] + ' · ' + String(item.quantity) + ' ' + item.unitCode
      marketInventoryItemSelect.appendChild(option)
    }
    if (treasury && treasury.organizationId === next.organizationId) {
      treasuryBalance.textContent =
        copy('organizationTreasuryBalance') + ': ' + formatCurrencyUnits(treasury.balanceMinorUnits, locale) + ' ' + treasury.currencyCode
      treasuryMessage.textContent = ''
    } else {
      treasuryBalance.textContent = ''
      treasuryMessage.textContent = treasuryUnavailable ? copy('organizationTreasuryUnavailable') : ''
    }
    marketInventoryMessage.textContent = next.storage.items.length === 0 ? copy('organizationMarketInventoryEmpty') : ''
    storageList.replaceChildren()
    if (next.storage.items.length === 0) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      empty.textContent = copy('organizationStorageEmpty')
      storageList.appendChild(empty)
    }
    for (const item of next.storage.items) {
      const row = createElement(document, 'article', 'mmoomm-browser-ui__panel')
      const itemName = createElement(document, 'strong')
      itemName.textContent = item.name[locale] + ' · ' + String(item.quantity) + ' ' + item.unitCode
      const code = createElement(document, 'small', 'mmoomm-browser-ui__organization-code')
      code.textContent = item.resourceCode
      row.append(itemName, code)
      storageList.appendChild(row)
    }
    renderCandidates()
    updateControlState()
  }

  const updateControlState = (): void => {
    if (disposed) return
    const locked = isLocked()
    refreshButton.disabled = busy
    retryButton.hidden = uncertainCommand === null
    retryButton.disabled = busy || uncertainCommand === null
    organizationSelect.disabled = locked || organizationSelect.options.length <= 1
    const name = nameInput.value.trim()
    const description = descriptionInput.value
    const createValid =
      isVisibleText(name, 2, 64) &&
      description.length <= 500 &&
      !DESCRIPTION_CONTROL_PATTERN.test(description) &&
      !UUID_FRAGMENT.test(description)
    nameInput.disabled = locked
    descriptionInput.disabled = locked
    createOrganizationButton.disabled = locked || !createValid
    const canInvite = view !== null && (view.role === 'owner' || view.role === 'manager')
    searchInput.disabled = locked || !canInvite
    const search = searchInput.value.trim()
    const validSearch =
      search.length >= 2 && search.length <= MAX_SEARCH_LENGTH && !CONTROL_CHARACTER_PATTERN.test(search) && !UUID_FRAGMENT.test(search)
    searchButton.disabled = locked || !canInvite || !validSearch
    candidateSelect.disabled = locked || !canInvite || candidates.length === 0
    inviteRoleSelect.disabled = locked || !canInvite
    inviteButton.disabled =
      locked ||
      !canInvite ||
      selectedCandidate() === null ||
      !isAssignableRole(inviteRoleSelect.value) ||
      (view?.role === 'manager' && inviteRoleSelect.value !== 'member')
    for (const control of memberControls) {
      if (control.roleSelect) control.roleSelect.disabled = locked
      if (control.roleButton) {
        control.roleButton.disabled = locked || !control.roleSelect || control.roleSelect.value === control.member.role
      }
      if (control.removeButton) control.removeButton.disabled = locked
    }
    for (const control of inboxButtons) {
      control.element.disabled = locked
    }
    const remainingCapacity = view ? Math.max(0, view.storage.capacityUnits - view.storage.usedUnits) : 0
    const depositMax = Math.min(MAX_QUANTITY, remainingCapacity)
    depositQuantityInput.max = String(depositMax)
    const depositQuantity = positiveInput(depositQuantityInput, depositMax)
    const resourceCode = depositCodeInput.value.trim()
    const validResourceCode = RESOURCE_CODE_PATTERN.test(resourceCode) && !UUID_FRAGMENT.test(resourceCode)
    depositCodeInput.disabled = locked
    depositQuantityInput.disabled = locked || depositMax === 0
    depositButton.disabled = locked || !view || !validResourceCode || depositQuantity === null
    const selectedItem = selectedStorageItem()
    const withdrawQuantity = positiveInput(withdrawQuantityInput, selectedItem?.quantity ?? 0)
    withdrawQuantityInput.max = String(selectedItem?.quantity ?? 0)
    withdrawSelect.disabled = locked || !view || view.storage.items.length === 0
    withdrawQuantityInput.disabled = locked || !view || view.storage.items.length === 0
    withdrawButton.disabled =
      locked || !view || (view.role !== 'owner' && view.role !== 'manager') || selectedItem === null || withdrawQuantity === null
    treasuryAmountComponent.enabled = !locked && view !== null
    treasuryAmountInput.disabled = locked || !view
    const treasuryAmount = parseCurrencyAmountToUnits(treasuryAmountInput.value)
    const canManageTreasury = view?.role === 'owner' || view?.role === 'manager'
    const treasuryBalanceUnits = treasury ? BigInt(treasury.balanceMinorUnits) : 0n
    treasuryDepositButton.disabled = locked || !view || !treasury?.canDeposit || treasuryAmount === null
    treasuryWithdrawButton.disabled =
      locked ||
      !view ||
      !canManageTreasury ||
      !treasury?.canWithdraw ||
      treasuryAmount === null ||
      BigInt(treasuryAmount ?? 0) > treasuryBalanceUnits
    if (treasuryUnavailable) treasuryMessage.textContent = copy('organizationTreasuryUnavailable')
    else if (treasury && treasuryAmountInput.value.trim() && treasuryAmount === null)
      treasuryMessage.textContent = copy('organizationCurrencyAmountValidation')
    else treasuryMessage.textContent = ''
    const marketInventoryItem = selectedMarketInventoryItem()
    const marketInventoryMax = marketInventoryItem?.quantity ?? 0
    const marketInventoryQuantity = positiveWholeTextInput(marketInventoryQuantityInput, marketInventoryMax)
    marketInventoryQuantityInput.max = String(marketInventoryMax)
    marketInventoryQuantityComponent.enabled = !locked && canManageTreasury && marketInventoryItem !== null
    marketInventoryQuantityInput.disabled = locked || !canManageTreasury || marketInventoryItem === null
    marketInventoryItemSelect.disabled = locked || !canManageTreasury || !view || view.storage.items.length === 0
    marketInventoryDepositButton.disabled = locked || !canManageTreasury || marketInventoryItem === null || marketInventoryQuantity === null
    if (canManageTreasury && view && view.storage.items.length > 0 && marketInventoryQuantity === null)
      marketInventoryMessage.textContent = copy('organizationMarketInventoryQuantityValidation')
    else if (view?.storage.items.length === 0) marketInventoryMessage.textContent = copy('organizationMarketInventoryEmpty')
    else marketInventoryMessage.textContent = ''
    createValidation.textContent = createValid ? '' : copy('organizationCreateValidation')
    depositMessage.textContent = !view
      ? ''
      : remainingCapacity === 0
      ? copy('organizationStorageFull')
      : validResourceCode
      ? ''
      : copy('organizationResourceCodeValidation')
    withdrawMessage.textContent = view && view.role === 'member' ? copy('organizationWithdrawPermission') : ''
  }

  const makeReadCommand = async <Name extends MmoommOrganizationCommandName>(
    name: Name,
    payload: OrganizationPayloads[Name]
  ): Promise<Record<string, unknown>> => query(makeCommand(name, payload))

  const loadWorkspaceData = async (preferredOrganizationId = selectedOrganizationId): Promise<void> => {
    const listResult = await makeReadCommand('mmoomm.organization.list', {})
    if (disposed) return
    if (!isListResult(listResult)) throw new TypeError('Invalid organization list response.')
    const inboxResult = await makeReadCommand('mmoomm.organization.invitations.list', {})
    if (disposed) return
    if (!isInboxResult(inboxResult)) throw new TypeError('Invalid organization inbox response.')
    organizations = listResult.organizations
    invitations = inboxResult.invitations
    renderOrganizationPicker(preferredOrganizationId)
    renderInbox()
    if (!selectedOrganizationId) {
      renderSnapshot(null)
      return
    }
    const snapshotResult = await makeReadCommand('mmoomm.organization.snapshot', {
      organizationId: selectedOrganizationId,
      locale
    })
    if (disposed) return
    if (!hasExactKeys(snapshotResult, ['organization']) || !isOrganizationView(snapshotResult.organization)) {
      throw new TypeError('Invalid organization snapshot response.')
    }
    const next = snapshotResult.organization
    if (next.organizationId !== selectedOrganizationId) throw new TypeError('Mismatched organization snapshot.')
    let nextTreasury: OrganizationTreasurySnapshot | null = null
    let nextTreasuryUnavailable = false
    try {
      const treasuryResult = await makeReadCommand('mmoomm.organization.treasury.snapshot', {
        organizationId: selectedOrganizationId
      })
      if (isOrganizationTreasurySnapshot(treasuryResult) && treasuryResult.organizationId === selectedOrganizationId) {
        nextTreasury = treasuryResult
      } else {
        nextTreasuryUnavailable = true
      }
    } catch {
      nextTreasuryUnavailable = true
    }
    if (disposed) return
    renderSnapshot(next, nextTreasury, nextTreasuryUnavailable)
  }

  async function refreshWorkspace(preferredOrganizationId = selectedOrganizationId): Promise<void> {
    if (disposed || busy) return
    busy = true
    setStatus('organizationLoading')
    updateControlState()
    try {
      await loadWorkspaceData(preferredOrganizationId)
      if (disposed) return
      requiresRefresh = false
      setStatus(uncertainCommand ? 'organizationOperationUnconfirmed' : 'organizationReady', uncertainCommand ? 'default' : 'success')
    } catch {
      if (!disposed) {
        requiresRefresh = true
        setStatus('organizationUnavailable', 'error')
      }
    } finally {
      busy = false
      updateControlState()
    }
  }

  async function refreshAfterMutation(preferredOrganizationId: string): Promise<void> {
    try {
      await loadWorkspaceData(preferredOrganizationId)
      requiresRefresh = false
      setStatus('organizationReady', 'success')
    } catch {
      requiresRefresh = true
      setStatus('organizationUnavailable', 'error')
    }
  }

  async function submitMutation(
    command: OrganizationMutationCommand,
    retry = false,
    preferredOrganizationId = selectedOrganizationId
  ): Promise<void> {
    if (disposed || busy || (!retry && requiresRefresh) || (uncertainCommand !== null && (!retry || uncertainCommand !== command))) {
      return
    }
    busy = true
    setStatus('organizationWorking')
    updateControlState()
    try {
      let result: Record<string, unknown> | null = null
      try {
        result = unwrapCompletedResult(await client.execute(command), command.operationId)
      } catch {
        result = null
      }
      if (disposed) return
      const treasuryMutation =
        command.commandName === 'mmoomm.organization.treasury.deposit' || command.commandName === 'mmoomm.organization.treasury.withdraw'
      const expectedTreasuryCurrencyCode =
        command === uncertainCommand ? uncertainTreasuryCurrencyCode : treasuryMutation ? treasury?.currencyCode ?? null : null
      const organizationMatches =
        result !== null &&
        isUuidV7(result.organizationId) &&
        (command.commandName === 'mmoomm.organization.create' ||
          ('organizationId' in command.payload && result.organizationId === command.payload.organizationId))
      const expectedTreasuryMovement = command.commandName === 'mmoomm.organization.treasury.deposit' ? 'deposit' : 'withdrawal'
      const isMinorUnitString = (value: unknown): value is string => typeof value === 'string' && /^(0|[1-9][0-9]{0,18})$/u.test(value)
      const treasuryAcknowledged =
        result !== null &&
        treasuryMutation &&
        result.operationId === command.operationId &&
        result.currencyCode === expectedTreasuryCurrencyCode &&
        result.movement === expectedTreasuryMovement &&
        result.amountMinorUnits === String(command.payload.amountMinorUnits) &&
        isMinorUnitString(result.balanceMinorUnits) &&
        isMinorUnitString(result.playerWalletBalanceMinorUnits)
      const marketInventoryAcknowledged =
        result !== null &&
        command.commandName === 'mmoomm.organization.market-inventory.deposit' &&
        result.resourceCode === command.payload.resourceCode &&
        result.quantity === command.payload.quantity &&
        isRevision(result.organizationRevision)
      const requiresSpecificAcknowledgement = treasuryMutation || command.commandName === 'mmoomm.organization.market-inventory.deposit'
      const genericRevisionAcknowledged = !requiresSpecificAcknowledgement && result !== null && isRevision(result.revision)
      const acknowledged =
        result !== null && organizationMatches && (treasuryAcknowledged || marketInventoryAcknowledged || genericRevisionAcknowledged)
      if (!acknowledged) {
        uncertainCommand = command
        uncertainOrganizationId = preferredOrganizationId
        uncertainTreasuryCurrencyCode = treasuryMutation ? expectedTreasuryCurrencyCode : null
        setStatus('organizationOperationUnconfirmed', 'error')
        return
      }
      const refreshedOrganizationId =
        command.commandName === 'mmoomm.organization.create' ? (result?.organizationId as string) : preferredOrganizationId
      uncertainCommand = null
      uncertainOrganizationId = ''
      uncertainTreasuryCurrencyCode = null
      requiresRefresh = true
      setStatus('organizationLoading')
      await refreshAfterMutation(refreshedOrganizationId)
    } finally {
      busy = false
      updateControlState()
    }
  }

  async function retryUncertainCommand(): Promise<void> {
    const command = uncertainCommand
    if (!command || disposed || busy) return
    await submitMutation(command, true, uncertainOrganizationId)
  }

  async function createOrganization(): Promise<void> {
    if (isLocked()) return
    const name = nameInput.value.trim()
    const description = descriptionInput.value.trim()
    if (
      !isVisibleText(name, 2, 64) ||
      description.length > 500 ||
      DESCRIPTION_CONTROL_PATTERN.test(description) ||
      UUID_FRAGMENT.test(description)
    ) {
      setStatus('organizationCreateValidation', 'error')
      updateControlState()
      return
    }
    const command = makeCommand('mmoomm.organization.create', { name, description })
    await submitMutation(command, false, '')
  }

  async function acceptInvitation(invitation: InvitationInboxEntry): Promise<void> {
    if (isLocked()) return
    const command = makeCommand('mmoomm.organization.invitation.accept', {
      organizationId: invitation.organizationId,
      invitationId: invitation.invitationId,
      expectedRevision: invitation.expectedRevision
    })
    await submitMutation(command, false, invitation.organizationId)
    updateControlState()
  }

  async function searchDirectory(): Promise<void> {
    if (disposed || busy || !view || isLocked()) return
    const currentView = view
    const search = searchInput.value.trim()
    if (search.length < 2 || search.length > MAX_SEARCH_LENGTH || CONTROL_CHARACTER_PATTERN.test(search) || UUID_FRAGMENT.test(search)) {
      candidates = []
      ambiguousCandidateCount = 0
      selectedCandidateId = ''
      renderCandidates()
      setStatus('organizationSearchValidation', 'error')
      updateControlState()
      return
    }
    busy = true
    setStatus('organizationSearching')
    updateControlState()
    try {
      const result = await makeReadCommand('mmoomm.organization.directory.search', {
        organizationId: currentView.organizationId,
        search,
        locale
      })
      if (!isDirectoryResult(result)) throw new TypeError('Invalid directory response.')
      if (disposed) return
      const eligible = result.users.filter(
        (candidate) =>
          !currentView.members.some((member) => member.userId === candidate.userId) &&
          !currentView.invitations.some((invitation) => invitation.invitedUserId === candidate.userId)
      )
      const counts = new Map<string, number>()
      for (const candidate of eligible) {
        const key = candidate.displayName.trim().toLocaleLowerCase()
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      candidates = eligible.filter((candidate) => counts.get(candidate.displayName.trim().toLocaleLowerCase()) === 1)
      ambiguousCandidateCount = eligible.length - candidates.length
      selectedCandidateId = ''
      renderCandidates()
      setStatus('organizationReady', 'success')
    } catch {
      if (!disposed) setStatus('organizationUnavailable', 'error')
    } finally {
      busy = false
      updateControlState()
    }
  }

  async function inviteCandidate(): Promise<void> {
    if (!view || isLocked() || (view.role !== 'owner' && view.role !== 'manager')) return
    const candidate = selectedCandidate()
    const role = inviteRoleSelect.value
    if (!candidate || !isAssignableRole(role)) return
    if (view.role === 'manager' && role !== 'member') return
    const command = makeCommand('mmoomm.organization.invite', {
      organizationId: view.organizationId,
      expectedRevision: view.revision,
      invitedUserId: candidate.userId,
      role
    })
    await submitMutation(command)
  }

  async function updateMemberRole(member: OrganizationMember, role: MmoommOrganizationAssignableRole): Promise<void> {
    if (!view || isLocked() || view.role !== 'owner' || member.role === 'owner' || !isAssignableRole(role) || role === member.role) return
    const command = makeCommand('mmoomm.organization.member.role.update', {
      organizationId: view.organizationId,
      expectedRevision: view.revision,
      targetUserId: member.userId,
      role
    })
    await submitMutation(command)
  }

  async function removeMember(member: OrganizationMember): Promise<void> {
    if (!view || isLocked() || member.role === 'owner') return
    if (view.role !== 'owner' && !(view.role === 'manager' && member.role === 'member')) return
    if (!uniqueName(member.displayName, view.members)) return
    const command = makeCommand('mmoomm.organization.member.remove', {
      organizationId: view.organizationId,
      expectedRevision: view.revision,
      targetUserId: member.userId
    })
    await submitMutation(command)
  }

  async function mutateStorage(kind: 'deposit' | 'withdraw'): Promise<void> {
    if (!view || isLocked()) return
    const isDeposit = kind === 'deposit'
    const resourceCode = (isDeposit ? depositCodeInput.value : selectedStorageItem()?.resourceCode ?? '').trim()
    const item = isDeposit ? null : selectedStorageItem()
    const maximum = isDeposit
      ? Math.min(MAX_QUANTITY, Math.max(0, view.storage.capacityUnits - view.storage.usedUnits))
      : item?.quantity ?? 0
    const quantity = positiveInput(isDeposit ? depositQuantityInput : withdrawQuantityInput, maximum)
    if (!RESOURCE_CODE_PATTERN.test(resourceCode) || UUID_FRAGMENT.test(resourceCode) || quantity === null) {
      setStatus(isDeposit ? 'organizationResourceCodeValidation' : 'organizationQuantityValidation', 'error')
      updateControlState()
      return
    }
    if (!isDeposit && view.role !== 'owner' && view.role !== 'manager') return
    const command = makeCommand(isDeposit ? 'mmoomm.organization.storage.deposit' : 'mmoomm.organization.storage.withdraw', {
      organizationId: view.organizationId,
      expectedRevision: view.revision,
      resourceCode,
      quantity
    })
    await submitMutation(command)
  }

  async function mutateTreasury(kind: 'deposit' | 'withdraw'): Promise<void> {
    if (!view || isLocked() || !treasury) return
    const amountMinorUnits = parseCurrencyAmountToUnits(treasuryAmountInput.value)
    if (amountMinorUnits === null) {
      setStatus('organizationCurrencyAmountValidation', 'error')
      updateControlState()
      return
    }
    if (kind === 'withdraw') {
      if ((view.role !== 'owner' && view.role !== 'manager') || !treasury.canWithdraw) return
      if (BigInt(amountMinorUnits) > BigInt(treasury.balanceMinorUnits)) {
        setStatus('organizationTreasuryInsufficientFunds', 'error')
        return
      }
    } else if (!treasury.canDeposit) {
      return
    }
    const command = makeCommand(kind === 'deposit' ? 'mmoomm.organization.treasury.deposit' : 'mmoomm.organization.treasury.withdraw', {
      organizationId: view.organizationId,
      amountMinorUnits
    })
    await submitMutation(command)
  }

  async function depositMarketInventory(): Promise<void> {
    if (!view || isLocked() || (view.role !== 'owner' && view.role !== 'manager')) return
    const item = selectedMarketInventoryItem()
    const quantity = positiveWholeTextInput(marketInventoryQuantityInput, item?.quantity ?? 0)
    if (!item || quantity === null) {
      setStatus('organizationMarketInventoryQuantityValidation', 'error')
      updateControlState()
      return
    }
    const command = makeCommand('mmoomm.organization.market-inventory.deposit', {
      organizationId: view.organizationId,
      expectedRevision: view.revision,
      resourceCode: item.resourceCode,
      quantity
    })
    await submitMutation(command)
  }

  const onOrganizationChange = (): void => {
    const nextId = organizationSelect.value
    if (!nextId || nextId === selectedOrganizationId) return
    selectedOrganizationId = nextId
    void refreshWorkspace(nextId)
  }
  const onCandidateChange = (): void => {
    selectedCandidateId = candidateSelect.value
    updateControlState()
  }
  const onStorageSelection = (): void => updateControlState()
  const onMarketInventorySelection = (): void => updateControlState()
  const onInput = (): void => updateControlState()
  organizationSelect.addEventListener('change', onOrganizationChange)
  candidateSelect.addEventListener('change', onCandidateChange)
  withdrawSelect.addEventListener('change', onStorageSelection)
  marketInventoryItemSelect.addEventListener('change', onMarketInventorySelection)
  for (const input of [
    nameInput,
    descriptionInput,
    searchInput,
    depositCodeInput,
    depositQuantityInput,
    withdrawQuantityInput,
    treasuryAmountInput,
    marketInventoryQuantityInput
  ]) {
    input.addEventListener('input', onInput)
    input.addEventListener('change', onInput)
    staticCleanups.push(
      () => input.removeEventListener('input', onInput),
      () => input.removeEventListener('change', onInput)
    )
  }
  inviteRoleSelect.addEventListener('change', onInput)
  staticCleanups.push(
    () => organizationSelect.removeEventListener('change', onOrganizationChange),
    () => candidateSelect.removeEventListener('change', onCandidateChange),
    () => withdrawSelect.removeEventListener('change', onStorageSelection),
    () => marketInventoryItemSelect.removeEventListener('change', onMarketInventorySelection),
    () => inviteRoleSelect.removeEventListener('change', onInput)
  )

  renderOrganizationPicker()
  renderInbox()
  renderSnapshot(null)
  updateControlState()
  void refreshWorkspace()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      cleanupButtons(inboxButtons, inboxCleanups)
      cleanupButtons(memberButtons, memberCleanups)
      for (const cleanup of staticCleanups.splice(0).reverse()) cleanup()
      cleanupButtons(staticButtons, [])
      view = null
      uncertainCommand = null
      uncertainTreasuryCurrencyCode = null
      root.remove()
    }
  }
}
