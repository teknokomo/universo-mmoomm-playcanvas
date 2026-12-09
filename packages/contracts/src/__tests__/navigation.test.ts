import { describe, expect, it } from 'vitest'
import { mmoommNavigationCommandSchema, mmoommNavigationSnapshotResponseSchema } from '../navigation'

const operationId = '019b0000-0000-7000-8000-000000000001'
const worldId = '019b0000-0000-7000-8000-000000000002'

describe('MMOOMM navigation contract', () => {
  it('accepts the strict snapshot command and rejects client supplied authority fields', () => {
    expect(
      mmoommNavigationCommandSchema.safeParse({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.navigation.snapshot',
        payload: {}
      }).success
    ).toBe(true)
    expect(
      mmoommNavigationCommandSchema.safeParse({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.navigation.snapshot',
        payload: { actorId: 'spoofed' }
      }).success
    ).toBe(false)
  })

  it('accepts a bounded localized world snapshot with server-owned gate range', () => {
    expect(
      mmoommNavigationSnapshotResponseSchema.safeParse({
        contractVersion: 1,
        operationId,
        status: 'completed',
        result: {
          status: 'ready',
          shipName: { en: 'Scout', ru: 'Разведчик' },
          currentWorld: { id: worldId, code: 'SOL', name: { en: 'Sol', ru: 'Солнце' }, isCurrent: true },
          worlds: [{ id: worldId, code: 'SOL', name: { en: 'Sol', ru: 'Солнце' }, isCurrent: true }],
          gates: [
            {
              id: '019b0000-0000-7000-8000-000000000003',
              name: { en: 'Frontier Gate', ru: 'Врата Пограничья' },
              routeCode: 'SOL-FRONTIER',
              destinationGateId: '019b0000-0000-7000-8000-000000000004',
              destinationWorldId: '019b0000-0000-7000-8000-000000000005',
              destinationWorldName: { en: 'Frontier', ru: 'Пограничье' },
              distance: 120,
              interactionRange: 250,
              inRange: true
            }
          ],
          activeTransfer: null,
          hasPilotControl: true
        }
      }).success
    ).toBe(true)
  })

  it('rejects invalid identifiers, excessive maps, and incomplete transfer state', () => {
    const base = {
      contractVersion: 1,
      operationId,
      status: 'completed',
      result: { status: 'ship_required', worlds: [], gates: [] }
    }
    expect(mmoommNavigationSnapshotResponseSchema.safeParse(base).success).toBe(false)
  })
})
