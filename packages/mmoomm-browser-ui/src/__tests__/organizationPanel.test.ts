import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommOrganizationPanel,
  type MmoommBrowserOrganizationClient,
  type MmoommOrganizationCommand,
  type MmoommOrganizationPanelHandle,
  type MmoommOrganizationRole
} from '../organizationPanel.js'

const organizationId = '019b0000-0000-7000-8000-000000000401'
const ownerUserId = '550e8400-e29b-41d4-a716-446655440012'
const managerUserId = '550e8400-e29b-41d4-a716-446655440013'
const memberUserId = '550e8400-e29b-41d4-a716-446655440014'
const inviteeUserId = '550e8400-e29b-41d4-a716-446655440015'
const pendingUserId = '550e8400-e29b-41d4-a716-446655440016'
const invitationId = '019b0000-0000-7000-8000-000000000407'
const secondInvitationId = '019b0000-0000-7000-8000-000000000408'
const createdOrganizationId = '019b0000-0000-7000-8000-000000000409'

const makeOrganization = (role: MmoommOrganizationRole = 'owner', id = organizationId) => ({
  organizationId: id,
  name: id === organizationId ? 'Orbital Guild' : 'New Guild',
  description: 'Shared operations and cargo.',
  role,
  revision: 4,
  memberCount: 3,
  storage: {
    capacityUnits: 20,
    usedUnits: 4,
    items: [
      {
        resourceCode: 'IRON_ORE',
        unitCode: 'Kg',
        name: { en: 'Iron ore', ru: 'Железная руда' },
        quantity: 4,
        revision: 1
      }
    ]
  },
  members: [
    { userId: ownerUserId, displayName: 'Anna Owner', role: 'owner' as const, joinedAtMs: 1_700_000_000_000 },
    { userId: managerUserId, displayName: 'Mira Manager', role: 'manager' as const, joinedAtMs: 1_700_000_100_000 },
    { userId: memberUserId, displayName: 'Noah Member', role: 'member' as const, joinedAtMs: 1_700_000_200_000 }
  ],
  invitations: [
    {
      invitationId: secondInvitationId,
      invitedUserId: pendingUserId,
      displayName: 'Riley Pilot',
      role: 'member' as const,
      expiresAtMs: 1_800_000_000_000
    }
  ]
})

const makeInbox = () => [
  {
    organizationId,
    organizationName: 'Orbital Guild',
    expectedRevision: 7,
    invitationId,
    role: 'member' as const,
    expiresAtMs: 1_800_000_000_000
  }
]

const envelope = (command: MmoommOrganizationCommand, result: unknown) => ({
  contractVersion: 1,
  operationId: command.operationId,
  status: 'completed',
  result
})

const mounted: Array<{ container: HTMLElement; handle: MmoommOrganizationPanelHandle }> = []
let operationCounter = 1

const mountPanel = (locale: 'en' | 'ru' = 'en', role: MmoommOrganizationRole = 'owner') => {
  const container = document.createElement('div')
  document.body.append(container)
  const commands: MmoommOrganizationCommand[] = []
  let organizations = [{ organizationId, name: 'Orbital Guild', role, revision: 4 }]
  let inbox = makeInbox()
  const execute = vi.fn<MmoommBrowserOrganizationClient['execute']>(async (command) => {
    commands.push(command)
    let result: unknown
    switch (command.commandName) {
      case 'mmoomm.organization.list':
        result = { organizations }
        break
      case 'mmoomm.organization.invitations.list':
        result = { invitations: inbox }
        break
      case 'mmoomm.organization.snapshot':
        result = { organization: makeOrganization(role, command.payload.organizationId) }
        break
      case 'mmoomm.organization.treasury.snapshot':
        result = {
          organizationId: command.payload.organizationId,
          currencyCode: 'ISK',
          balanceMinorUnits: '5000',
          canDeposit: true,
          canWithdraw: role === 'owner' || role === 'manager'
        }
        break
      case 'mmoomm.organization.treasury.deposit':
      case 'mmoomm.organization.treasury.withdraw':
        result = {
          organizationId: command.payload.organizationId,
          currencyCode: 'ISK',
          movement: command.commandName.endsWith('.deposit') ? 'deposit' : 'withdrawal',
          amountMinorUnits: String(command.payload.amountMinorUnits),
          balanceMinorUnits: '6234',
          playerWalletBalanceMinorUnits: '1000',
          operationId: command.operationId
        }
        break
      case 'mmoomm.organization.market-inventory.deposit':
        result = {
          organizationId: command.payload.organizationId,
          resourceCode: command.payload.resourceCode,
          quantity: command.payload.quantity,
          organizationRevision: 5
        }
        break
      case 'mmoomm.organization.directory.search':
        result = {
          users: [
            { userId: inviteeUserId, displayName: 'Mira North' },
            { userId: '019b0000-0000-7000-8000-000000000410', displayName: 'Duplicate Name' },
            { userId: '019b0000-0000-7000-8000-000000000411', displayName: 'Duplicate Name' },
            { userId: memberUserId, displayName: 'Noah Member' },
            { userId: pendingUserId, displayName: 'Riley Pilot' }
          ]
        }
        break
      case 'mmoomm.organization.create':
        organizations = [...organizations, { organizationId: createdOrganizationId, name: 'New Guild', role: 'owner', revision: 0 }]
        result = { organizationId: createdOrganizationId, revision: 0 }
        break
      default:
        result = { organizationId: command.payload.organizationId, revision: 5 }
        if (command.commandName === 'mmoomm.organization.invitation.accept') inbox = []
        break
    }
    return envelope(command, result)
  })
  const client: MmoommBrowserOrganizationClient = {
    execute,
    createOperationId: () => '019b0000-0000-7000-8000-' + String(operationCounter++).padStart(12, '0'),
    dispose: vi.fn()
  }
  const handle = createMmoommOrganizationPanel({ container, client, locale })
  mounted.push({ container, handle })
  return { container, handle, client, execute, commands }
}

const actionButton = (container: HTMLElement, action: string): HTMLButtonElement | null =>
  container.querySelector<HTMLButtonElement>('[data-organization-action="' + action + '"]')

const waitForReady = async (container: HTMLElement, locale: 'en' | 'ru' = 'en'): Promise<void> => {
  const ready = locale === 'ru' ? 'Данные организации актуальны.' : 'Organization data is up to date.'
  await vi.waitFor(() => expect(container.querySelector('[role="status"]')?.textContent).toBe(ready))
}

const commandOf = (
  commands: readonly MmoommOrganizationCommand[],
  name: MmoommOrganizationCommand['commandName']
): MmoommOrganizationCommand | undefined => commands.find((command) => command.commandName === name)

afterEach(() => {
  for (const item of mounted.splice(0)) {
    item.handle.dispose()
    item.container.remove()
  }
})

describe('MMOOMM organization panel', () => {
  it('loads the host list, inbox, and localized snapshot without showing internal IDs or JSON', async () => {
    const panel = mountPanel('ru')
    await waitForReady(panel.container, 'ru')

    expect(panel.container.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe('Управление организацией')
    expect(panel.container.textContent).toContain('Orbital Guild')
    expect(panel.container.textContent).toContain('Anna Owner')
    expect(panel.container.textContent).toContain('Железная руда')
    expect(panel.container.textContent).toContain('Входящие приглашения')
    expect(panel.container.querySelector('select')?.options[1]?.value).toBe(organizationId)
    expect(commandOf(panel.commands, 'mmoomm.organization.list')).toBeDefined()
    expect(commandOf(panel.commands, 'mmoomm.organization.invitations.list')).toBeDefined()
    expect(commandOf(panel.commands, 'mmoomm.organization.snapshot')).toMatchObject({
      commandName: 'mmoomm.organization.snapshot',
      payload: { organizationId, locale: 'ru' }
    })

    const visibleText = panel.container.textContent ?? ''
    for (const id of [
      organizationId,
      ownerUserId,
      managerUserId,
      memberUserId,
      inviteeUserId,
      pendingUserId,
      invitationId,
      secondInvitationId
    ]) {
      expect(visibleText).not.toContain(id)
    }
    expect(visibleText).not.toContain('[object Object]')
    expect(visibleText).not.toContain('{"')
  })

  it('keeps directory IDs in selected values, filters duplicate names, and sends a localized invite command', async () => {
    const panel = mountPanel('en')
    await waitForReady(panel.container)
    const search = panel.container.querySelector<HTMLInputElement>('input[type="search"]')
    const candidate = panel.container.querySelector<HTMLSelectElement>('select[aria-label="Member"]')
    if (!search || !candidate) throw new Error('Organization invite controls were not rendered.')
    search.value = 'pilot'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    search.value = organizationId
    search.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'search-directory')?.disabled).toBe(true)
    expect(actionButton(panel.container, 'search-directory')?.click()).toBeUndefined()
    expect(commandOf(panel.commands, 'mmoomm.organization.directory.search')).toBeUndefined()
    search.value = 'pilot'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(panel.container, 'search-directory')?.click()
    await vi.waitFor(() => expect(commandOf(panel.commands, 'mmoomm.organization.directory.search')).toBeDefined())
    await vi.waitFor(() => expect(candidate.options.length).toBe(2))
    await waitForReady(panel.container)
    expect(candidate.options[1]?.value).toBe(inviteeUserId)
    expect(candidate.options[1]?.textContent).toBe('Mira North')
    expect(panel.container.textContent).toContain('Members with duplicate display names are hidden')
    expect(panel.container.textContent).not.toContain(inviteeUserId)

    candidate.value = inviteeUserId
    candidate.dispatchEvent(new Event('change', { bubbles: true }))
    actionButton(panel.container, 'invite')?.click()
    await vi.waitFor(() => expect(commandOf(panel.commands, 'mmoomm.organization.invite')).toBeDefined())
    await waitForReady(panel.container)
    expect(commandOf(panel.commands, 'mmoomm.organization.directory.search')).toMatchObject({
      payload: { organizationId, search: 'pilot', locale: 'en' }
    })
    expect(commandOf(panel.commands, 'mmoomm.organization.invite')).toMatchObject({
      payload: { organizationId, expectedRevision: 4, invitedUserId: inviteeUserId, role: 'member' }
    })
    expect(commandOf(panel.commands, 'mmoomm.organization.invite')?.operationId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
    )
  })

  it('accepts inbox invitations and exposes role and removal controls only to permitted roles', async () => {
    const ownerPanel = mountPanel('en', 'owner')
    await waitForReady(ownerPanel.container)
    actionButton(ownerPanel.container, 'accept-invitation')?.click()
    await vi.waitFor(() => expect(commandOf(ownerPanel.commands, 'mmoomm.organization.invitation.accept')).toBeDefined())
    await waitForReady(ownerPanel.container)
    expect(commandOf(ownerPanel.commands, 'mmoomm.organization.invitation.accept')).toMatchObject({
      payload: { organizationId, invitationId, expectedRevision: 7 }
    })

    const memberSection = Array.from(ownerPanel.container.querySelectorAll('section')).find(
      (section) => section.querySelector('h4')?.textContent === 'Members'
    )
    const memberCard = Array.from(memberSection?.querySelectorAll<HTMLElement>(':scope > div > article') ?? []).find(
      (card) => card.querySelector('h5')?.textContent === 'Mira Manager'
    )
    const roleSelect = memberCard?.querySelector<HTMLSelectElement>('select')
    if (!roleSelect) throw new Error('Owner role controls were not rendered.')
    roleSelect.value = 'member'
    roleSelect.dispatchEvent(new Event('change', { bubbles: true }))
    memberCard?.querySelector<HTMLButtonElement>('[data-organization-action="update-role"]')?.click()
    await vi.waitFor(() => expect(commandOf(ownerPanel.commands, 'mmoomm.organization.member.role.update')).toBeDefined())
    await waitForReady(ownerPanel.container)
    expect(commandOf(ownerPanel.commands, 'mmoomm.organization.member.role.update')).toMatchObject({
      payload: { organizationId, expectedRevision: 4, targetUserId: managerUserId, role: 'member' }
    })

    const refreshedMembers = Array.from(ownerPanel.container.querySelectorAll('section')).find(
      (section) => section.querySelector('h4')?.textContent === 'Members'
    )
    const noahCard = Array.from(refreshedMembers?.querySelectorAll<HTMLElement>(':scope > div > article') ?? []).find(
      (card) => card.querySelector('h5')?.textContent === 'Noah Member'
    )
    noahCard?.querySelector<HTMLButtonElement>('[data-organization-action="remove-member"]')?.click()
    await vi.waitFor(() => expect(commandOf(ownerPanel.commands, 'mmoomm.organization.member.remove')).toBeDefined())
    await waitForReady(ownerPanel.container)
    expect(commandOf(ownerPanel.commands, 'mmoomm.organization.member.remove')).toMatchObject({
      payload: { organizationId, expectedRevision: 4, targetUserId: memberUserId }
    })

    const managerPanel = mountPanel('en', 'manager')
    await waitForReady(managerPanel.container)
    expect(managerPanel.container.querySelector('[data-organization-action="update-role"]')).toBeNull()
    const managerSelect = managerPanel.container.querySelector<HTMLSelectElement>('select[aria-label="Role"]')
    expect(managerSelect?.options.length).toBe(1)
    expect(managerSelect?.options[0]?.value).toBe('member')
    expect(managerPanel.container.querySelector('[data-organization-action="remove-member"]')).not.toBeNull()

    const memberPanel = mountPanel('en', 'member')
    await waitForReady(memberPanel.container)
    const inviteSection = Array.from(memberPanel.container.querySelectorAll('section')).find(
      (section) => section.querySelector('h4')?.textContent === 'Invite a member'
    )
    expect(inviteSection?.hidden).toBe(true)
    expect(memberPanel.container.querySelector('[data-organization-action="update-role"]')).toBeNull()
    expect(actionButton(memberPanel.container, 'withdraw')?.disabled).toBe(true)
    const memberResourceCode = memberPanel.container.querySelector<HTMLInputElement>('input[aria-label="Resource code"]')
    if (!memberResourceCode) throw new Error('Member storage deposit control was not rendered.')
    memberResourceCode.value = 'IRON_ORE'
    memberResourceCode.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(memberPanel.container, 'deposit')?.disabled).toBe(false)
  })

  it('rejects invalid resource codes and quantities, then submits valid storage deposits and withdrawals', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const resourceCode = panel.container.querySelector<HTMLInputElement>('input[aria-label="Resource code"]')
    const depositQuantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    if (!resourceCode || !depositQuantity) throw new Error('Storage deposit controls were not rendered.')
    resourceCode.value = 'bad code'
    resourceCode.dispatchEvent(new Event('input', { bubbles: true }))
    depositQuantity.value = '1.5'
    depositQuantity.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'deposit')?.disabled).toBe(true)
    expect(actionButton(panel.container, 'deposit')?.click()).toBeUndefined()
    expect(commandOf(panel.commands, 'mmoomm.organization.storage.deposit')).toBeUndefined()

    resourceCode.value = 'IRON_ORE'
    resourceCode.dispatchEvent(new Event('input', { bubbles: true }))
    depositQuantity.value = '0'
    depositQuantity.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'deposit')?.disabled).toBe(true)
    expect(commandOf(panel.commands, 'mmoomm.organization.storage.deposit')).toBeUndefined()

    depositQuantity.value = '2'
    depositQuantity.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(panel.container, 'deposit')?.click()
    await vi.waitFor(() => expect(commandOf(panel.commands, 'mmoomm.organization.storage.deposit')).toBeDefined())
    await waitForReady(panel.container)
    expect(commandOf(panel.commands, 'mmoomm.organization.storage.deposit')).toMatchObject({
      payload: { organizationId, expectedRevision: 4, resourceCode: 'IRON_ORE', quantity: 2 }
    })

    const selects = Array.from(panel.container.querySelectorAll<HTMLSelectElement>('select'))
    const withdrawSelect = selects.find((select) => select.getAttribute('aria-label') === 'Stored resource')
    const quantityInputs = Array.from(panel.container.querySelectorAll<HTMLInputElement>('input[type="number"]'))
    const withdrawQuantity = quantityInputs.at(-1)
    if (!withdrawSelect || !withdrawQuantity) throw new Error('Storage withdrawal controls were not rendered.')
    withdrawSelect.value = 'IRON_ORE'
    withdrawSelect.dispatchEvent(new Event('change', { bubbles: true }))
    withdrawQuantity.value = '1'
    withdrawQuantity.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(panel.container, 'withdraw')?.click()
    await vi.waitFor(() => expect(commandOf(panel.commands, 'mmoomm.organization.storage.withdraw')).toBeDefined())
    expect(commandOf(panel.commands, 'mmoomm.organization.storage.withdraw')).toMatchObject({
      payload: { organizationId, expectedRevision: 4, resourceCode: 'IRON_ORE', quantity: 1 }
    })
  })

  it('moves exact currency amounts through the treasury and permits market inventory transfers only to managers', async () => {
    const ownerPanel = mountPanel('en', 'owner')
    await waitForReady(ownerPanel.container)
    expect(ownerPanel.container.textContent).toContain('Treasury balance: 5 ISK')

    const treasuryAmount = ownerPanel.container.querySelector<HTMLInputElement>('input[aria-label="Amount"]')
    if (!treasuryAmount) throw new Error('The organization treasury amount control was not rendered.')
    treasuryAmount.value = '1.234'
    treasuryAmount.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(ownerPanel.container, 'treasury-deposit')?.click()
    await vi.waitFor(() => expect(commandOf(ownerPanel.commands, 'mmoomm.organization.treasury.deposit')).toBeDefined())
    expect(commandOf(ownerPanel.commands, 'mmoomm.organization.treasury.deposit')).toMatchObject({
      payload: { organizationId, amountMinorUnits: 1234 }
    })
    await waitForReady(ownerPanel.container)

    treasuryAmount.value = '10'
    treasuryAmount.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(ownerPanel.container, 'treasury-withdraw')?.disabled).toBe(true)
    treasuryAmount.value = '2.5'
    treasuryAmount.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(ownerPanel.container, 'treasury-withdraw')?.disabled).toBe(false)
    actionButton(ownerPanel.container, 'treasury-withdraw')?.click()
    await vi.waitFor(() => expect(commandOf(ownerPanel.commands, 'mmoomm.organization.treasury.withdraw')).toBeDefined())
    expect(commandOf(ownerPanel.commands, 'mmoomm.organization.treasury.withdraw')).toMatchObject({
      payload: { organizationId, amountMinorUnits: 2500 }
    })
    await waitForReady(ownerPanel.container)

    const item = ownerPanel.container.querySelector<HTMLSelectElement>('select[aria-label="Stored item"]')
    const quantity = ownerPanel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity to transfer"]')
    if (!item || !quantity) throw new Error('The organization market inventory controls were not rendered.')
    item.value = 'IRON_ORE'
    item.dispatchEvent(new Event('change', { bubbles: true }))
    quantity.value = '2'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(ownerPanel.container, 'market-inventory-deposit')?.click()
    await vi.waitFor(() => expect(commandOf(ownerPanel.commands, 'mmoomm.organization.market-inventory.deposit')).toBeDefined())
    expect(commandOf(ownerPanel.commands, 'mmoomm.organization.market-inventory.deposit')).toMatchObject({
      payload: { organizationId, expectedRevision: 4, resourceCode: 'IRON_ORE', quantity: 2 }
    })

    const memberPanel = mountPanel('en', 'member')
    await waitForReady(memberPanel.container)
    const memberAmount = memberPanel.container.querySelector<HTMLInputElement>('input[aria-label="Amount"]')
    if (!memberAmount) throw new Error('The organization treasury amount control was not rendered for a member.')
    memberAmount.value = '1'
    memberAmount.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(memberPanel.container, 'treasury-deposit')?.disabled).toBe(false)
    expect(actionButton(memberPanel.container, 'treasury-withdraw')?.disabled).toBe(true)
    expect(actionButton(memberPanel.container, 'market-inventory-deposit')?.disabled).toBe(true)
    expect(memberPanel.container.textContent).not.toContain(organizationId)
  })

  it('requires operation-specific acknowledgement for treasury and market inventory mutations', async () => {
    const treasuryPanel = mountPanel()
    await waitForReady(treasuryPanel.container)
    const treasuryAmount = treasuryPanel.container.querySelector<HTMLInputElement>('input[aria-label="Amount"]')
    if (!treasuryAmount) throw new Error('The organization treasury amount control was not rendered.')
    treasuryAmount.value = '1'
    treasuryAmount.dispatchEvent(new Event('input', { bubbles: true }))
    treasuryPanel.execute.mockImplementationOnce(async (command) =>
      envelope(command, {
        organizationId,
        revision: 5,
        currencyCode: 'ISK',
        movement: 'deposit',
        amountMinorUnits: '999',
        balanceMinorUnits: '6000',
        playerWalletBalanceMinorUnits: '1000',
        operationId: command.operationId
      })
    )
    actionButton(treasuryPanel.container, 'treasury-deposit')?.click()
    await vi.waitFor(() => expect(actionButton(treasuryPanel.container, 'retry-update')?.hidden).toBe(false))

    const inventoryPanel = mountPanel()
    await waitForReady(inventoryPanel.container)
    const item = inventoryPanel.container.querySelector<HTMLSelectElement>('select[aria-label="Stored item"]')
    const quantity = inventoryPanel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity to transfer"]')
    if (!item || !quantity) throw new Error('The organization market inventory controls were not rendered.')
    item.value = 'IRON_ORE'
    item.dispatchEvent(new Event('change', { bubbles: true }))
    quantity.value = '2'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    inventoryPanel.execute.mockImplementationOnce(async (command) =>
      envelope(command, {
        organizationId,
        revision: 5,
        organizationRevision: 5,
        resourceCode: 'WRONG_RESOURCE',
        quantity: 2
      })
    )
    actionButton(inventoryPanel.container, 'market-inventory-deposit')?.click()
    await vi.waitFor(() => expect(actionButton(inventoryPanel.container, 'retry-update')?.hidden).toBe(false))
  })

  it('validates organization creation and reports malformed host snapshots without exposing the response', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const name = panel.container.querySelector<HTMLInputElement>('input[aria-label="Name"]')
    const description = panel.container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Description"]')
    if (!name || !description) throw new Error('Organization creation controls were not rendered.')
    name.value = 'A'
    name.dispatchEvent(new Event('input', { bubbles: true }))
    description.value = 'A description'
    description.dispatchEvent(new Event('input', { bubbles: true }))
    expect(actionButton(panel.container, 'create')?.disabled).toBe(true)
    expect(commandOf(panel.commands, 'mmoomm.organization.create')).toBeUndefined()

    name.value = 'New Guild'
    name.dispatchEvent(new Event('input', { bubbles: true }))
    actionButton(panel.container, 'create')?.click()
    await vi.waitFor(() => expect(commandOf(panel.commands, 'mmoomm.organization.create')).toBeDefined())
    await waitForReady(panel.container)
    expect(commandOf(panel.commands, 'mmoomm.organization.create')).toMatchObject({
      payload: { name: 'New Guild', description: 'A description' }
    })
    expect(panel.container.textContent).not.toContain(createdOrganizationId)

    const malformedPanel = mountPanel()
    malformedPanel.execute.mockImplementation(async (command) => {
      if (command.commandName === 'mmoomm.organization.list') {
        return envelope(command, { organizations: [{ organizationId, name: 'Orbital Guild', role: 'owner', revision: 4 }] })
      }
      if (command.commandName === 'mmoomm.organization.invitations.list') return envelope(command, { invitations: [] })
      if (command.commandName === 'mmoomm.organization.snapshot') {
        return envelope(command, { organization: { organizationId, secret: 'raw JSON must not render' } })
      }
      return envelope(command, {})
    })
    await vi.waitFor(() =>
      expect(malformedPanel.container.querySelector('[role="alert"]')?.textContent).toBe(
        'Organization data is unavailable. Refresh and try again.'
      )
    )
    expect(malformedPanel.container.textContent).not.toContain(organizationId)
    expect(malformedPanel.container.textContent).not.toContain('raw JSON must not render')
  })

  it('retries an uncertain mutation with the same command and disposes panel controls', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const resourceCode = panel.container.querySelector<HTMLInputElement>('input[aria-label="Resource code"]')
    const quantity = panel.container.querySelector<HTMLInputElement>('input[aria-label="Quantity"]')
    if (!resourceCode || !quantity) throw new Error('Storage controls were not rendered.')
    resourceCode.value = 'IRON_ORE'
    resourceCode.dispatchEvent(new Event('input', { bubbles: true }))
    quantity.value = '1'
    quantity.dispatchEvent(new Event('input', { bubbles: true }))
    const mutations: MmoommOrganizationCommand[] = []
    let firstAttempt = true
    panel.execute.mockImplementation(async (command) => {
      if (command.commandName.endsWith('.deposit')) {
        mutations.push(command)
        if (firstAttempt) {
          firstAttempt = false
          throw new Error('connection lost')
        }
        return envelope(command, { organizationId, revision: 5 })
      }
      if (command.commandName === 'mmoomm.organization.list')
        return envelope(command, { organizations: [{ organizationId, name: 'Orbital Guild', role: 'owner', revision: 4 }] })
      if (command.commandName === 'mmoomm.organization.invitations.list') return envelope(command, { invitations: [] })
      if (command.commandName === 'mmoomm.organization.snapshot') return envelope(command, { organization: makeOrganization() })
      return envelope(command, {})
    })
    actionButton(panel.container, 'deposit')?.click()
    await vi.waitFor(() => expect(actionButton(panel.container, 'retry-update')?.hidden).toBe(false))
    actionButton(panel.container, 'retry-update')?.click()
    await waitForReady(panel.container)
    expect(mutations).toHaveLength(2)
    expect(mutations[0]).toBe(mutations[1])
    expect(mutations[0]?.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)

    const callsBeforeDispose = panel.execute.mock.calls.length
    const refresh = actionButton(panel.container, 'refresh')
    panel.handle.dispose()
    panel.handle.dispose()
    refresh?.click()
    expect(panel.container.querySelector('[data-mmoomm-organization]')).toBeNull()
    expect(panel.execute).toHaveBeenCalledTimes(callsBeforeDispose)
    expect(panel.client.dispose).not.toHaveBeenCalled()
  })

  it('keeps the original treasury currency for an exact retry after the treasury refresh fails', async () => {
    const panel = mountPanel()
    await waitForReady(panel.container)
    const amount = panel.container.querySelector<HTMLInputElement>('input[aria-label="Amount"]')
    if (!amount) throw new Error('The organization treasury amount control was not rendered.')
    amount.value = '1'
    amount.dispatchEvent(new Event('input', { bubbles: true }))
    const defaultExecute = panel.execute.getMockImplementation()
    if (!defaultExecute) throw new Error('Organization command mock implementation was not available.')
    let failFirstDeposit = true
    let failTreasuryRefresh = false
    const deposits: MmoommOrganizationCommand[] = []
    panel.execute.mockImplementation(async (command) => {
      if (command.commandName === 'mmoomm.organization.treasury.snapshot' && failTreasuryRefresh) {
        failTreasuryRefresh = false
        throw new Error('Treasury snapshot unavailable.')
      }
      if (command.commandName === 'mmoomm.organization.treasury.deposit') {
        deposits.push(command)
        if (failFirstDeposit) {
          failFirstDeposit = false
          failTreasuryRefresh = true
          throw new Error('Treasury acknowledgement unavailable.')
        }
      }
      return defaultExecute(command)
    })
    actionButton(panel.container, 'treasury-deposit')?.click()
    await vi.waitFor(() => expect(actionButton(panel.container, 'retry-update')?.hidden).toBe(false))
    actionButton(panel.container, 'refresh')?.click()
    await vi.waitFor(() => expect(panel.container.textContent).toContain('Treasury data is unavailable. Refresh the organization.'))
    actionButton(panel.container, 'retry-update')?.click()
    await waitForReady(panel.container)

    expect(deposits).toHaveLength(2)
    expect(deposits[0]).toBe(deposits[1])
    expect(actionButton(panel.container, 'retry-update')?.hidden).toBe(true)
  })

  it('does not continue a pending read or recreate controls after disposal', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let resolveRead!: (value: unknown) => void
    const execute = vi.fn<MmoommBrowserOrganizationClient['execute']>(
      () =>
        new Promise((resolve) => {
          resolveRead = resolve
        })
    )
    const client: MmoommBrowserOrganizationClient = {
      execute,
      createOperationId: () => '019b0000-0000-7000-8000-000000000499',
      dispose: vi.fn()
    }
    const handle = createMmoommOrganizationPanel({ container, client, locale: 'en' })
    mounted.push({ container, handle })
    const firstCommand = execute.mock.calls[0]?.[0]
    if (!firstCommand) throw new Error('The initial organization list command was not sent.')

    handle.dispose()
    resolveRead(envelope(firstCommand, { organizations: [] }))
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(execute).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-mmoomm-organization]')).toBeNull()
    expect(client.dispose).not.toHaveBeenCalled()
  })
})
