import { describe, expect, it, vi } from 'vitest'
import { createMmoommMissionManager } from '../adapter/missionWidgetController.js'

const operationIds = [
  '00000000-0000-7000-8000-000000000001',
  '00000000-0000-7000-8000-000000000002',
  '00000000-0000-7000-8000-000000000003',
  '00000000-0000-7000-8000-000000000004',
  '00000000-0000-7000-8000-000000000005',
  '00000000-0000-7000-8000-000000000006'
]

type MissionCommandInput = { operationId: string; commandName: string; payload: Record<string, unknown> }

const missionResult = {
  missions: [
    {
      code: 'visit-frontier',
      title: { en: 'Frontier visit', ru: 'Визит на рубеж' },
      description: { en: 'Travel to the frontier system.', ru: 'Перелетите в пограничную систему.' },
      status: 'available',
      progress: { current: 0, target: 1 },
      rewardCredits: 150,
      revision: 0
    }
  ],
  journal: []
}

const response = (operationId: string, result: Record<string, unknown>) => ({
  contractVersion: 1,
  operationId,
  status: 'completed',
  result
})

describe('MMOOMM mission widget manager', () => {
  it('loads localized missions and formats progress through the dialog contract', async () => {
    const publish = vi.fn()
    const requestCommand = vi.fn(async (command: MissionCommandInput) => response(command.operationId, missionResult))
    const manager = createMmoommMissionManager({
      canUseHost: () => true,
      createUuidV7: () => operationIds[0]!,
      requestCommand,
      publish
    })

    try {
      await manager.load()

      const dialog = manager.getDialog()
      expect(dialog.id).toBe('missions')
      expect(dialog.sections.some((section) => section.id === 'mission-visit-frontier')).toBe(true)
      expect(dialog.sections.find((section) => section.id === 'mission-visit-frontier')?.progress).toMatchObject({
        value: 0,
        max: 1,
        label: {
          key: 'playcanvasCanvas.missions.progress',
          values: { current: '0', target: '1' }
        }
      })
      expect(requestCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          contractVersion: 1,
          operationId: operationIds[0],
          commandName: 'mmoomm.mission.list',
          payload: {}
        })
      )
      expect(publish).toHaveBeenCalled()
    } finally {
      manager.dispose()
    }
  })

  it('accepts an action acknowledgement and reloads the authoritative board', async () => {
    const requestCommand = vi
      .fn(async (_command: MissionCommandInput): Promise<unknown> => {
        throw new Error('Unexpected mission command')
      })
      .mockResolvedValueOnce(response(operationIds[0]!, missionResult))
      .mockResolvedValueOnce(response(operationIds[1]!, { accepted: true }))
      .mockResolvedValueOnce(
        response(operationIds[2]!, { ...missionResult, missions: [{ ...missionResult.missions[0], status: 'accepted' }] })
      )
    const manager = createMmoommMissionManager({
      canUseHost: () => true,
      createUuidV7: (() => {
        let sequence = 0
        return () => operationIds[sequence++]!
      })(),
      requestCommand,
      publish: vi.fn()
    })

    try {
      await manager.load()
      expect(manager.activate('mission-accept:visit-frontier')).toBe(true)
      await vi.waitFor(() => expect(requestCommand).toHaveBeenCalledTimes(3))
      await vi.waitFor(() =>
        expect(manager.getDialog().sections.find((section) => section.id === 'mission-visit-frontier')?.rows?.[0]?.value).toMatchObject({
          defaultValue: 'In progress'
        })
      )
      expect(requestCommand.mock.calls[1]?.[0]).toMatchObject({
        operationId: '00000000-0000-7000-8000-000000000002',
        commandName: 'mmoomm.mission.accept',
        payload: { missionCode: 'visit-frontier' }
      })
    } finally {
      manager.dispose()
    }
  })

  it('offers localized decline and abandon actions with the current board revision', async () => {
    const availableBoard = missionResult
    const declinedBoard = {
      ...missionResult,
      missions: [{ ...missionResult.missions[0], status: 'declined', revision: 1 }],
      journal: [{ eventType: 'declined', message: { en: 'Mission declined', ru: 'Миссия отклонена' }, occurredAtMs: 1_800_000_000_000 }]
    }
    const requestCommand = vi
      .fn(async (_command: MissionCommandInput): Promise<unknown> => {
        throw new Error('Unexpected mission command')
      })
      .mockResolvedValueOnce(response(operationIds[0]!, availableBoard))
      .mockResolvedValueOnce(response(operationIds[1]!, { declined: true }))
      .mockResolvedValueOnce(response(operationIds[2]!, declinedBoard))
    const manager = createMmoommMissionManager({
      canUseHost: () => true,
      createUuidV7: (() => {
        let sequence = 0
        return () => operationIds[sequence++]!
      })(),
      requestCommand,
      publish: vi.fn()
    })
    try {
      await manager.load()
      const available = manager.getDialog().sections.find((section) => section.id === 'mission-visit-frontier')
      expect(available?.actions?.map((action) => action.id)).toContain('mission-decline:visit-frontier')
      expect(available?.actions?.find((action) => action.id === 'mission-decline:visit-frontier')?.label).toMatchObject({
        defaultValue: 'Decline mission',
        localized: { en: 'Decline mission', ru: 'Отклонить миссию' }
      })
      expect(manager.activate('mission-decline:visit-frontier')).toBe(true)
      await vi.waitFor(() => expect(requestCommand).toHaveBeenCalledTimes(3))
      expect(requestCommand.mock.calls[1]?.[0]).toMatchObject({
        commandName: 'mmoomm.mission.decline',
        payload: { missionCode: 'visit-frontier', expectedRevision: 0 }
      })
      expect(manager.getDialog().sections.find((section) => section.id === 'mission-visit-frontier')?.rows?.[0]?.value).toMatchObject({
        defaultValue: 'Declined'
      })
    } finally {
      manager.dispose()
    }

    const acceptedBoard = { ...missionResult, missions: [{ ...missionResult.missions[0], status: 'accepted', revision: 2 }] }
    const abandonedBoard = {
      ...missionResult,
      missions: [{ ...missionResult.missions[0], status: 'abandoned', revision: 3 }],
      journal: [{ eventType: 'abandoned', message: { en: 'Mission abandoned', ru: 'Миссия заброшена' }, occurredAtMs: 1_800_000_000_001 }]
    }
    const abandonCommand = vi
      .fn(async (_command: MissionCommandInput): Promise<unknown> => {
        throw new Error('Unexpected mission command')
      })
      .mockResolvedValueOnce(response(operationIds[3]!, acceptedBoard))
      .mockResolvedValueOnce(response(operationIds[4]!, { abandoned: true }))
      .mockResolvedValueOnce(response(operationIds[5]!, abandonedBoard))
    const abandonManager = createMmoommMissionManager({
      canUseHost: () => true,
      createUuidV7: (() => {
        let sequence = 3
        return () => operationIds[sequence++]!
      })(),
      requestCommand: abandonCommand,
      publish: vi.fn()
    })
    try {
      await abandonManager.load()
      const accepted = abandonManager.getDialog().sections.find((section) => section.id === 'mission-visit-frontier')
      expect(accepted?.actions?.map((action) => action.id)).toContain('mission-abandon:visit-frontier')
      expect(accepted?.actions?.find((action) => action.id === 'mission-abandon:visit-frontier')?.label).toMatchObject({
        defaultValue: 'Abandon mission',
        localized: { en: 'Abandon mission', ru: 'Отказаться от миссии' }
      })
      expect(abandonManager.activate('mission-abandon:visit-frontier')).toBe(true)
      await vi.waitFor(() => expect(abandonCommand).toHaveBeenCalledTimes(3))
      expect(abandonCommand.mock.calls[1]?.[0]).toMatchObject({
        commandName: 'mmoomm.mission.abandon',
        payload: { missionCode: 'visit-frontier', expectedRevision: 2 }
      })
      expect(
        abandonManager.getDialog().sections.find((section) => section.id === 'mission-visit-frontier')?.rows?.[0]?.value
      ).toMatchObject({
        defaultValue: 'Abandoned'
      })
    } finally {
      abandonManager.dispose()
    }
  })

  it('keeps an uncertain action pending and disables a board refresh until retry', async () => {
    const requestCommand = vi
      .fn(async (_command: MissionCommandInput): Promise<unknown> => {
        throw new Error('Network unavailable')
      })
      .mockResolvedValueOnce(response(operationIds[0]!, missionResult))
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockRejectedValueOnce(new Error('network unavailable'))
    const manager = createMmoommMissionManager({
      canUseHost: () => true,
      createUuidV7: (() => {
        let sequence = 0
        return () => operationIds[sequence++]!
      })(),
      requestCommand,
      publish: vi.fn()
    })

    try {
      await manager.load()
      manager.activate('mission-accept:visit-frontier')
      await vi.waitFor(() => expect(requestCommand).toHaveBeenCalledTimes(4), { timeout: 3000 })
      expect(manager.getDialog().sections[0]?.actions?.find((action) => action.id === 'mission-refresh-all')).toMatchObject({
        disabled: true
      })
      expect(manager.getDialog().sections[0]?.actions?.some((action) => action.id === 'mission-retry')).toBe(true)
      const ids = requestCommand.mock.calls.slice(1).map(([command]) => command?.operationId)
      expect(ids).toEqual([operationIds[1], operationIds[1], operationIds[1]])
    } finally {
      manager.dispose()
    }
  })
})
