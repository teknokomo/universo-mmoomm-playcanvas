import { describe, expect, it } from 'vitest'
import { createMmoommOrganizationState, transitionMmoommOrganizationState, type MmoommOrganizationSnapshot } from '../organizationPolicy'

const uuidV7 = (suffix: number): string => `019f47f2-5c42-7c9a-8f11-${suffix.toString(16).padStart(12, '0')}`

const ids = {
  organization: uuidV7(1),
  owner: '550e8400-e29b-41d4-a716-446655440004',
  manager: '550e8400-e29b-41d4-a716-446655440005',
  member: '550e8400-e29b-41d4-a716-446655440006',
  outsider: '550e8400-e29b-41d4-a716-446655440007',
  ownerMembership: uuidV7(6),
  managerMembership: uuidV7(7),
  memberMembership: uuidV7(8),
  invitation: uuidV7(9),
  storageEntry: uuidV7(10),
  itemDefinition: uuidV7(11)
} as const

const nowMs = 1_800_000_000_000

const createState = (overrides: Record<string, unknown> = {}): MmoommOrganizationSnapshot => {
  const result = createMmoommOrganizationState({
    organizationId: ids.organization,
    ownerUserId: ids.owner,
    ownerMembershipId: ids.ownerMembership,
    name: 'Orbital Union',
    description: 'Shared operations',
    nowMs,
    storageCapacityUnits: 20,
    maximumStorageCapacityUnits: 100,
    maximumMembers: 10,
    maximumPendingInvitations: 10,
    invitationLifetimeMs: 7 * 24 * 60 * 60 * 1000,
    ...overrides
  })
  if (!result.ok) throw new Error(`Organization setup failed: ${result.code}`)
  return result.snapshot
}

const transition = (snapshot: MmoommOrganizationSnapshot, command: Record<string, unknown>) =>
  transitionMmoommOrganizationState({ snapshot, command })

const withMembers = (snapshot: MmoommOrganizationSnapshot): MmoommOrganizationSnapshot => ({
  ...snapshot,
  members: [
    ...snapshot.members,
    {
      membershipId: ids.managerMembership,
      userId: ids.manager,
      role: 'manager',
      status: 'active',
      joinedAtMs: nowMs,
      removedAtMs: null
    },
    {
      membershipId: ids.memberMembership,
      userId: ids.member,
      role: 'member',
      status: 'active',
      joinedAtMs: nowMs,
      removedAtMs: null
    }
  ]
})

describe('MMOOMM organization policy', () => {
  it('creates an owner-only organization with bounded product-authored storage limits', () => {
    expect(createState()).toMatchObject({
      organizationId: ids.organization,
      ownerUserId: ids.owner,
      revision: 0,
      members: [{ userId: ids.owner, role: 'owner', status: 'active' }],
      invitations: [],
      storage: [],
      storageCapacityUnits: 20
    })
    expect(
      createMmoommOrganizationState({
        organizationId: ids.organization,
        ownerUserId: ids.owner,
        ownerMembershipId: ids.ownerMembership,
        name: 'Too large',
        description: '',
        nowMs,
        storageCapacityUnits: 101,
        maximumStorageCapacityUnits: 100,
        maximumMembers: 10,
        maximumPendingInvitations: 10,
        invitationLifetimeMs: 1000
      })
    ).toMatchObject({ ok: false, code: 'invalid_capacity' })
  })

  it('fails closed when a persisted snapshot contains a second owner role', () => {
    const snapshot = createState()
    expect(
      transition(
        {
          ...snapshot,
          members: [
            ...snapshot.members,
            {
              membershipId: ids.managerMembership,
              userId: ids.manager,
              role: 'owner',
              status: 'active',
              joinedAtMs: nowMs,
              removedAtMs: null
            }
          ]
        },
        {
          type: 'remove-member',
          actorUserId: ids.owner,
          expectedRevision: snapshot.revision,
          targetUserId: ids.manager,
          nowMs
        }
      )
    ).toMatchObject({ ok: false, code: 'invalid_state' })
  })

  it('allows managers to invite members while preventing manager privilege escalation', () => {
    const snapshot = withMembers(createState())
    const memberInvite = transition(snapshot, {
      type: 'invite',
      actorUserId: ids.manager,
      expectedRevision: snapshot.revision,
      invitationId: uuidV7(20),
      invitedUserId: ids.outsider,
      role: 'member',
      nowMs,
      expiresAtMs: nowMs + 60_000
    })
    expect(memberInvite).toMatchObject({ ok: true, eventType: 'organization.invitation.created' })

    const managerInvite = transition(snapshot, {
      type: 'invite',
      actorUserId: ids.manager,
      expectedRevision: snapshot.revision,
      invitationId: uuidV7(21),
      invitedUserId: ids.outsider,
      role: 'manager',
      nowMs,
      expiresAtMs: nowMs + 60_000
    })
    expect(managerInvite).toMatchObject({ ok: false, code: 'permission_denied' })
  })

  it('expires an old invitation before issuing a replacement to the same user', () => {
    const snapshot = createState()
    const first = transition(snapshot, {
      type: 'invite',
      actorUserId: ids.owner,
      expectedRevision: snapshot.revision,
      invitationId: ids.invitation,
      invitedUserId: ids.member,
      role: 'member',
      nowMs,
      expiresAtMs: nowMs + 10
    })
    if (!first.ok) throw new Error(`Invite failed: ${first.code}`)
    const replacement = transition(first.snapshot, {
      type: 'invite',
      actorUserId: ids.owner,
      expectedRevision: first.snapshot.revision,
      invitationId: uuidV7(31),
      invitedUserId: ids.member,
      role: 'member',
      nowMs: nowMs + 10,
      expiresAtMs: nowMs + 20
    })
    expect(replacement).toMatchObject({ ok: true })
    if (replacement.ok) {
      expect(replacement.snapshot.invitations.map((invitation) => invitation.status)).toEqual(['expired', 'pending'])
    }
  })

  it('accepts only the invited actor and persists membership revocation without deleting the member record', () => {
    const initial = createState()
    const invited = transition(initial, {
      type: 'invite',
      actorUserId: ids.owner,
      expectedRevision: initial.revision,
      invitationId: ids.invitation,
      invitedUserId: ids.member,
      role: 'member',
      nowMs,
      expiresAtMs: nowMs + 60_000
    })
    if (!invited.ok) throw new Error(`Invite failed: ${invited.code}`)

    const spoofedAccept = transition(invited.snapshot, {
      type: 'accept-invitation',
      actorUserId: ids.outsider,
      expectedRevision: invited.snapshot.revision,
      invitationId: ids.invitation,
      membershipId: uuidV7(22),
      nowMs: nowMs + 1
    })
    expect(spoofedAccept).toMatchObject({ ok: false, code: 'permission_denied' })

    const accepted = transition(invited.snapshot, {
      type: 'accept-invitation',
      actorUserId: ids.member,
      expectedRevision: invited.snapshot.revision,
      invitationId: ids.invitation,
      membershipId: ids.memberMembership,
      nowMs: nowMs + 1
    })
    if (!accepted.ok) throw new Error(`Accept failed: ${accepted.code}`)
    const removed = transition(accepted.snapshot, {
      type: 'remove-member',
      actorUserId: ids.owner,
      expectedRevision: accepted.snapshot.revision,
      targetUserId: ids.member,
      nowMs: nowMs + 2
    })
    if (!removed.ok) throw new Error(`Removal failed: ${removed.code}`)
    expect(removed.snapshot.members.find((member) => member.userId === ids.member)).toMatchObject({
      membershipId: ids.memberMembership,
      status: 'removed',
      removedAtMs: nowMs + 2
    })
    expect(
      transition(removed.snapshot, {
        type: 'storage-deposit',
        actorUserId: ids.member,
        expectedRevision: removed.snapshot.revision,
        storageEntryId: ids.storageEntry,
        itemDefinitionId: ids.itemDefinition,
        resourceCode: 'ORE',
        unitCode: 'Kg',
        quantity: 1
      })
    ).toMatchObject({ ok: false, code: 'permission_denied' })
  })

  it('uses revision compare-and-set and blocks members from withdrawing shared assets', () => {
    const snapshot = withMembers(createState())
    const stale = transition(snapshot, {
      type: 'remove-member',
      actorUserId: ids.owner,
      expectedRevision: snapshot.revision + 1,
      targetUserId: ids.member,
      nowMs
    })
    expect(stale).toMatchObject({ ok: false, code: 'stale_revision' })

    const deposited = transition(snapshot, {
      type: 'storage-deposit',
      actorUserId: ids.member,
      expectedRevision: snapshot.revision,
      storageEntryId: ids.storageEntry,
      itemDefinitionId: ids.itemDefinition,
      resourceCode: 'ORE',
      unitCode: 'Kg',
      quantity: 4
    })
    if (!deposited.ok) throw new Error(`Deposit failed: ${deposited.code}`)
    expect(
      transition(deposited.snapshot, {
        type: 'storage-withdraw',
        actorUserId: ids.member,
        expectedRevision: deposited.snapshot.revision,
        itemDefinitionId: ids.itemDefinition,
        resourceCode: 'ORE',
        unitCode: 'Kg',
        quantity: 1
      })
    ).toMatchObject({ ok: false, code: 'permission_denied' })
  })

  it('rejects deposits that exceed shared capacity and does not mutate input snapshots', () => {
    const snapshot = createState({ storageCapacityUnits: 5 })
    const deposited = transition(snapshot, {
      type: 'storage-deposit',
      actorUserId: ids.owner,
      expectedRevision: snapshot.revision,
      storageEntryId: ids.storageEntry,
      itemDefinitionId: ids.itemDefinition,
      resourceCode: 'ORE',
      unitCode: 'Kg',
      quantity: 4
    })
    if (!deposited.ok) throw new Error(`Deposit failed: ${deposited.code}`)
    const full = transition(deposited.snapshot, {
      type: 'storage-deposit',
      actorUserId: ids.owner,
      expectedRevision: deposited.snapshot.revision,
      storageEntryId: uuidV7(30),
      itemDefinitionId: ids.itemDefinition,
      resourceCode: 'ALLOY',
      unitCode: 'Kg',
      quantity: 2
    })
    expect(full).toMatchObject({ ok: false, code: 'capacity_exceeded' })
    expect(snapshot.storage).toEqual([])
    expect(deposited.snapshot.storage).toHaveLength(1)
    expect(deposited.snapshot.revision).toBe(1)
  })

  it('rejects a new storage entry when its identifier is already used by another resource', () => {
    const initial = createState()
    const first = transition(initial, {
      type: 'storage-deposit',
      actorUserId: ids.owner,
      expectedRevision: initial.revision,
      storageEntryId: ids.storageEntry,
      itemDefinitionId: ids.itemDefinition,
      resourceCode: 'ORE',
      unitCode: 'Kg',
      quantity: 1
    })
    if (!first.ok) throw new Error(`Initial deposit failed: ${first.code}`)

    expect(
      transition(first.snapshot, {
        type: 'storage-deposit',
        actorUserId: ids.owner,
        expectedRevision: first.snapshot.revision,
        storageEntryId: ids.storageEntry,
        itemDefinitionId: ids.itemDefinition,
        resourceCode: 'ALLOY',
        unitCode: 'Kg',
        quantity: 1
      })
    ).toMatchObject({ ok: false, code: 'invalid_state' })
  })
})
