import { describe, expect, it } from 'vitest'
import {
  MMOOMM_EXPLORATION_TEXT,
  mmoommExplorationCommandSchema,
  mmoommExplorationJournalResponseSchema,
  mmoommExplorationRuntimeCommandResponseSchema,
  mmoommExplorationRuntimeCommandSchema,
  mmoommExplorationScanResponseSchema
} from '../exploration'

describe('MMOOMM exploration contract', () => {
  it('accepts scan and bounded journal commands without client site or position data', () => {
    expect(mmoommExplorationCommandSchema.safeParse({ commandName: 'mmoomm.exploration.scan', payload: {} }).success).toBe(true)
    expect(mmoommExplorationCommandSchema.safeParse({ commandName: 'mmoomm.exploration.journal', payload: { limit: 25 } }).success).toBe(
      true
    )
    expect(
      mmoommExplorationCommandSchema.safeParse({
        commandName: 'mmoomm.exploration.scan',
        payload: { siteCode: 'hidden-site', position: { x: 0, y: 0, z: 0 } }
      }).success
    ).toBe(false)
  })

  it('validates the runtime envelope while leaving actor and workspace identity to the host', () => {
    const command = {
      contractVersion: 1,
      operationId: '019b0000-0000-7000-8000-000000000001',
      scope: 'runtime',
      commandName: 'mmoomm.exploration.scan',
      payload: {}
    }
    expect(mmoommExplorationRuntimeCommandSchema.safeParse(command).success).toBe(true)
    expect(mmoommExplorationRuntimeCommandSchema.safeParse({ ...command, actorId: 'user-id' }).success).toBe(false)
    expect(mmoommExplorationRuntimeCommandSchema.safeParse({ ...command, workspaceId: 'workspace-id' }).success).toBe(false)
  })

  it('validates only localized discovery details after a successful scan', () => {
    expect(
      mmoommExplorationScanResponseSchema.safeParse({
        status: 'discovered',
        name: { en: 'Uncharted relay', ru: 'Неизвестный ретранслятор' },
        rewardExperience: 100
      }).success
    ).toBe(true)
    expect(mmoommExplorationScanResponseSchema.safeParse({ status: 'no_signal', siteCode: 'hidden-site' }).success).toBe(false)
  })

  it('validates a bounded journal response without exposing internal site codes or coordinates', () => {
    expect(
      mmoommExplorationJournalResponseSchema.safeParse({
        journal: [{ name: { en: 'Uncharted relay', ru: 'Неизвестный ретранслятор' }, rewardExperience: 100, occurredAtMs: 10 }]
      }).success
    ).toBe(true)
    expect(
      mmoommExplorationJournalResponseSchema.safeParse({
        journal: [
          {
            name: { en: 'Uncharted relay', ru: 'Неизвестный ретранслятор' },
            rewardExperience: 100,
            occurredAtMs: 10,
            siteCode: 'hidden-site',
            position: { x: -249, y: 7, z: 274 }
          }
        ]
      }).success
    ).toBe(false)
  })

  it('validates the generic command response envelope and its exploration result', () => {
    expect(
      mmoommExplorationRuntimeCommandResponseSchema.safeParse({
        contractVersion: 1,
        operationId: '019b0000-0000-7000-8000-000000000001',
        status: 'completed',
        result: { status: 'already_discovered' }
      }).success
    ).toBe(true)
  })

  it('provides localized states for every supported UI state', () => {
    const keys = ['scan', 'scanning', 'discovered', 'alreadyDiscovered', 'noSignal', 'controlRequired', 'cooldown', 'journal'] as const
    for (const locale of ['en', 'ru'] as const) {
      for (const key of keys) expect(MMOOMM_EXPLORATION_TEXT[locale][key].trim().length).toBeGreaterThan(0)
    }
  })
})
