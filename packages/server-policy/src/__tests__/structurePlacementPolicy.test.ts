import { describe, expect, it } from 'vitest'
import {
  createMmoommStructurePlacementState,
  transitionMmoommStructurePlacement,
  type MmoommStructurePlacementRules,
  type MmoommStructurePlacementState
} from '../structurePlacementPolicy'

const worldId = '019f0000-0000-7000-8000-000000000101'
const ownerUserId = '550e8400-e29b-41d4-a716-446655440008'
const operationId = '019f0000-0000-7000-8000-000000000103'
const placementId = '019f0000-0000-7000-8000-000000000104'

const rules: MmoommStructurePlacementRules = {
  rulesVersion: 1,
  zones: [
    {
      zoneCode: 'orbital-field',
      zoneType: 'orbital',
      center: { x: 0, y: 0, z: 0 },
      radiusMm: 100_000
    }
  ],
  blueprints: [
    {
      blueprintCode: 'orbital-factory',
      name: { en: 'Orbital factory', ru: 'Орбитальная фабрика' },
      description: { en: 'A small remote factory.', ru: 'Небольшая удалённая фабрика.' },
      allowedZoneTypes: ['orbital'],
      collisionRadiusMm: 1_000,
      costs: [{ itemCode: 'alloy', quantity: 2 }]
    }
  ]
}

const createState = (): MmoommStructurePlacementState => {
  const result = createMmoommStructurePlacementState({ worldId, rules, nowMs: 1_000 })
  if (!result.ok) throw new Error('Expected a valid structure placement state')
  return result.value
}

const place = (
  state: MmoommStructurePlacementState,
  overrides: Partial<{
    operationId: string
    actorUserId: string
    placementId: string
    expectedRevision: number
    nowMs: number
    blueprintCode: string
    position: Readonly<{ x: number; y: number; z: number }>
  }> = {},
  role: 'operator' | 'denied' = 'operator',
  inventory = [{ itemCode: 'alloy', quantity: 5 }]
) =>
  transitionMmoommStructurePlacement({
    state,
    rules,
    operation: {
      type: 'place',
      operationId,
      actorUserId: ownerUserId,
      placementId,
      expectedRevision: state.revision,
      nowMs: 1_001,
      blueprintCode: 'orbital-factory',
      position: { x: 0, y: 0, z: 0 },
      ...overrides
    },
    authorization: { actorUserId: ownerUserId, worldId, role },
    inventory
  })

describe('MMOOMM structure placement policy', () => {
  it('places a primitive inside an allowed world zone, deducts integer costs, and returns a CAS host intent', () => {
    const state = createState()
    const result = place(state)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.placement).toMatchObject({
      placementId,
      ownerUserId,
      blueprintCode: 'orbital-factory',
      zoneCode: 'orbital-field',
      position: { x: 0, y: 0, z: 0 },
      placedAtMs: 1_001
    })
    expect(result.hostCommands).toMatchObject([
      {
        type: 'compare_and_set_structure_placement_state',
        expectedRevision: 0,
        inventoryDebits: [{ itemCode: 'alloy', quantity: 2 }]
      }
    ])
    expect(state.placements).toEqual([])
  })

  it('fails closed for denied placement, out-of-zone requests, and insufficient stock', () => {
    const state = createState()
    expect(place(state, {}, 'denied')).toMatchObject({ ok: false, code: 'UNAUTHORIZED' })
    expect(place(state, { position: { x: 100_001, y: 0, z: 0 } })).toMatchObject({
      ok: false,
      code: 'ZONE_NOT_ALLOWED'
    })
    expect(place(state, {}, 'operator', [{ itemCode: 'alloy', quantity: 1 }])).toMatchObject({
      ok: false,
      code: 'INSUFFICIENT_STOCK'
    })
  })

  it('prevents duplicate or colliding placements and permits a non-overlapping placement', () => {
    const first = place(createState())
    expect(first.ok).toBe(true)
    if (!first.ok) return

    expect(
      place(first.state, {
        operationId: '019f0000-0000-7000-8000-000000000105',
        placementId: '019f0000-0000-7000-8000-000000000106',
        nowMs: 1_002
      })
    ).toMatchObject({ ok: false, code: 'DUPLICATE_PLACEMENT' })
    expect(
      place(first.state, {
        operationId: '019f0000-0000-7000-8000-000000000107',
        placementId: '019f0000-0000-7000-8000-000000000108',
        nowMs: 1_002,
        position: { x: 1_999, y: 0, z: 0 }
      })
    ).toMatchObject({ ok: false, code: 'PLACEMENT_COLLISION' })

    const separated = place(first.state, {
      operationId: '019f0000-0000-7000-8000-000000000109',
      placementId: '019f0000-0000-7000-8000-000000000110',
      nowMs: 1_002,
      position: { x: 2_000, y: 0, z: 0 }
    })
    expect(separated.ok).toBe(true)
  })

  it('uses one world state for every operator so placements collide across players', () => {
    const first = place(createState())
    expect(first.ok).toBe(true)
    if (!first.ok) return

    const secondActor = '019f0000-0000-7000-8000-000000000111'
    const second = transitionMmoommStructurePlacement({
      state: first.state,
      rules,
      operation: {
        type: 'place',
        operationId: '019f0000-0000-7000-8000-000000000112',
        actorUserId: secondActor,
        placementId: '019f0000-0000-7000-8000-000000000113',
        expectedRevision: first.state.revision,
        nowMs: 1_002,
        blueprintCode: 'orbital-factory',
        position: { x: 1_999, y: 0, z: 0 }
      },
      authorization: { actorUserId: secondActor, worldId, role: 'operator' },
      inventory: [{ itemCode: 'alloy', quantity: 5 }]
    })

    expect(second).toMatchObject({ ok: false, code: 'PLACEMENT_COLLISION' })
  })

  it('replays an accepted operation once and rejects operation ID reuse with changed placement data', () => {
    const state = createState()
    const first = place(state)
    expect(first.ok).toBe(true)
    if (!first.ok) return

    expect(
      place(first.state, {
        expectedRevision: 0,
        nowMs: 1_050
      })
    ).toMatchObject({ ok: true, changed: false, replayed: true, hostCommands: [] })
    expect(
      place(first.state, {
        position: { x: 3_000, y: 0, z: 0 }
      })
    ).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT' })

    expect(
      transitionMmoommStructurePlacement({
        state: first.state,
        rules,
        operation: {
          type: 'place',
          operationId,
          actorUserId: '019f0000-0000-7000-8000-000000000114',
          placementId,
          expectedRevision: 0,
          nowMs: 1_050,
          blueprintCode: 'orbital-factory',
          position: { x: 0, y: 0, z: 0 }
        },
        authorization: {
          actorUserId: '019f0000-0000-7000-8000-000000000114',
          worldId,
          role: 'operator'
        },
        inventory: [{ itemCode: 'alloy', quantity: 5 }]
      })
    ).toMatchObject({ ok: false, code: 'OPERATION_ID_CONFLICT' })
  })
})
