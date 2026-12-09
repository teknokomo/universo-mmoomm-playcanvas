import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommMissionPanel,
  type MissionCommand,
  type MmoommMissionPanelClient,
  type MmoommMissionPanelHandle
} from '../missionPanel.js'

type MissionView = Readonly<{
  code: string
  title: Readonly<{ en: string; ru: string }>
  description: Readonly<{ en: string; ru: string }>
  status: 'available' | 'accepted' | 'completed' | 'claimed' | 'declined' | 'abandoned'
  progress: Readonly<{ current: number; target: number }>
  rewardCredits: number
  revision: number
}>

const makeMission = (status: MissionView['status'], current: number): MissionView => ({
  code: 'survey-frontier-relay',
  title: { en: 'Survey the frontier relay', ru: 'Обследовать пограничный ретранслятор' },
  description: { en: 'Visit the relay system and record the survey.', ru: 'Посетите систему ретранслятора и завершите обследование.' },
  status,
  progress: { current, target: 1 },
  rewardCredits: 125,
  revision: 3
})

const makeEnvelope = (command: MissionCommand, result: Record<string, unknown>, operationId = command.operationId) => ({
  contractVersion: 1,
  operationId,
  status: 'completed',
  result
})

const boardResult = (missions: readonly MissionView[]) => ({ missions, journal: [] })

const mountedPanels: Array<{ container: HTMLElement; handle: MmoommMissionPanelHandle }> = []
const createExecuteMock = () => vi.fn<MmoommMissionPanelClient['execute']>()
type MissionExecuteMock = ReturnType<typeof createExecuteMock>

const mountPanel = async (
  locale: 'en' | 'ru',
  initialMission: MissionView
): Promise<{
  container: HTMLElement
  execute: MissionExecuteMock
  handle: MmoommMissionPanelHandle
}> => {
  const container = document.createElement('div')
  document.body.append(container)
  const mission = initialMission
  let operationCounter = 1
  const execute = createExecuteMock()
  execute.mockImplementation(async (command) => makeEnvelope(command as MissionCommand, boardResult([mission])))
  const client: MmoommMissionPanelClient = {
    execute,
    createOperationId: () => `019b0000-0000-7000-8000-${String(operationCounter++).padStart(12, '0')}`
  }
  const handle = createMmoommMissionPanel({ container, client, locale })
  mountedPanels.push({ container, handle })
  await vi.waitFor(() =>
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      locale === 'ru' ? 'Доска миссий обновлена.' : 'Mission board is up to date.'
    )
  )
  return { container, execute, handle }
}

const actionButton = (container: HTMLElement, action: string): HTMLButtonElement | null =>
  container.querySelector<HTMLButtonElement>(`[data-mission-action="${action}"]`)

afterEach(() => {
  for (const { handle, container } of mountedPanels.splice(0)) {
    handle.dispose()
    container.remove()
  }
})

describe('MMOOMM mission panel', () => {
  it('accepts, refreshes progress and claims through the existing host commands', async () => {
    const harness = await mountPanel('en', makeMission('available', 0))
    let mission = makeMission('available', 0)
    harness.execute.mockImplementation(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      if (command.commandName === 'mmoomm.mission.list') return makeEnvelope(command, boardResult([mission]))
      if (command.commandName === 'mmoomm.mission.accept') {
        mission = makeMission('accepted', 0)
        return makeEnvelope(command, { mission, accepted: true })
      }
      if (command.commandName === 'mmoomm.mission.refresh') {
        mission = makeMission('completed', 1)
        return makeEnvelope(command, { mission, refreshed: true })
      }
      mission = makeMission('claimed', 1)
      return makeEnvelope(command, { mission, rewardReady: true, rewardCredits: mission.rewardCredits })
    })

    actionButton(harness.container, 'accept')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission accepted.'))
    expect(actionButton(harness.container, 'refresh-progress')).not.toBeNull()

    actionButton(harness.container, 'refresh-progress')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission progress updated.'))
    expect(harness.container.querySelector('progress')?.value).toBe(1)
    expect(actionButton(harness.container, 'claim')).not.toBeNull()

    actionButton(harness.container, 'claim')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission reward claimed.'))
    expect(actionButton(harness.container, 'claim')).toBeNull()

    const commands = harness.execute.mock.calls.map(([command]) => command as MissionCommand)
    expect(commands.map((command) => command.commandName)).toEqual([
      'mmoomm.mission.list',
      'mmoomm.mission.accept',
      'mmoomm.mission.refresh',
      'mmoomm.mission.claim'
    ])
    for (const command of commands) {
      expect(command).toMatchObject({ contractVersion: 1, scope: 'runtime' })
      expect(command.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
    }
    expect(commands[1]?.payload).toEqual({ missionCode: 'survey-frontier-relay' })
    expect(commands[2]?.payload).toEqual({ missionCode: 'survey-frontier-relay' })
    expect(commands[3]?.payload).toEqual({ missionCode: 'survey-frontier-relay' })
    expect(harness.container.textContent).not.toContain('survey-frontier-relay')
    expect(harness.container.textContent).not.toContain(commands[3]?.operationId)
    expect(harness.container.textContent).not.toContain('[object Object]')
  })

  it('declines available missions and abandons accepted missions with the displayed revision in EN and RU', async () => {
    const english = await mountPanel('en', makeMission('available', 0))
    let englishMission = makeMission('available', 0)
    english.execute.mockImplementation(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      if (command.commandName === 'mmoomm.mission.list') return makeEnvelope(command, boardResult([englishMission]))
      englishMission = { ...makeMission('declined', 0), revision: 4 }
      return makeEnvelope(command, { mission: englishMission, declined: true })
    })

    actionButton(english.container, 'decline')?.click()
    await vi.waitFor(() => expect(english.container.textContent).toContain('Mission declined.'))
    expect(english.container.textContent).toContain('Declined')
    expect(actionButton(english.container, 'decline')).toBeNull()
    const declineCommand = english.execute.mock.calls
      .map(([command]) => command as MissionCommand)
      .find((command) => command.commandName === 'mmoomm.mission.decline')
    expect(declineCommand?.payload).toEqual({ missionCode: 'survey-frontier-relay', expectedRevision: 3 })

    const russian = await mountPanel('ru', makeMission('accepted', 0))
    let russianMission = makeMission('accepted', 0)
    russian.execute.mockImplementation(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      if (command.commandName === 'mmoomm.mission.list') return makeEnvelope(command, boardResult([russianMission]))
      russianMission = { ...makeMission('abandoned', 0), revision: 4 }
      return makeEnvelope(command, { mission: russianMission, abandoned: true })
    })

    actionButton(russian.container, 'abandon')?.click()
    await vi.waitFor(() => expect(russian.container.textContent).toContain('Миссия заброшена.'))
    expect(russian.container.textContent).toContain('Заброшена')
    expect(actionButton(russian.container, 'abandon')).toBeNull()
    const abandonCommand = russian.execute.mock.calls
      .map(([command]) => command as MissionCommand)
      .find((command) => command.commandName === 'mmoomm.mission.abandon')
    expect(abandonCommand?.payload).toEqual({ missionCode: 'survey-frontier-relay', expectedRevision: 3 })
  })

  it('reuses the same decline receipt key after an uncertain response', async () => {
    const harness = await mountPanel('en', makeMission('available', 0))
    let mission = makeMission('available', 0)
    let declineAttempt = 0
    harness.execute.mockImplementation(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      if (command.commandName === 'mmoomm.mission.list') return makeEnvelope(command, boardResult([mission]))
      declineAttempt += 1
      if (declineAttempt === 1) throw new Error('connection lost')
      mission = { ...makeMission('declined', 0), revision: 4 }
      return makeEnvelope(command, { mission, declined: true })
    })

    actionButton(harness.container, 'decline')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('The mission update could not be confirmed.'))
    actionButton(harness.container, 'board-refresh')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission board is up to date.'))
    actionButton(harness.container, 'decline')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission declined.'))

    const commands = harness.execute.mock.calls
      .map(([command]) => command as MissionCommand)
      .filter((command) => command.commandName === 'mmoomm.mission.decline')
    expect(commands).toHaveLength(2)
    expect(commands[0]?.operationId).toBe(commands[1]?.operationId)
    expect(commands[0]?.payload).toEqual({ missionCode: 'survey-frontier-relay', expectedRevision: 3 })
  })

  it('reuses the same operation ID after an uncertain mutation until a fresh board is loaded', async () => {
    const harness = await mountPanel('en', makeMission('available', 0))
    harness.execute.mockImplementation(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      if (command.commandName === 'mmoomm.mission.list') return makeEnvelope(command, boardResult([makeMission('available', 0)]))
      if (harness.execute.mock.calls.filter(([value]) => (value as MissionCommand).commandName === 'mmoomm.mission.accept').length === 1) {
        throw new Error('connection lost')
      }
      return makeEnvelope(command, { mission: makeMission('accepted', 0), accepted: true })
    })

    actionButton(harness.container, 'accept')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('The mission update could not be confirmed.'))
    expect(actionButton(harness.container, 'accept')?.disabled).toBe(true)

    actionButton(harness.container, 'board-refresh')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission board is up to date.'))
    actionButton(harness.container, 'accept')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission accepted.'))

    const acceptedCommands = harness.execute.mock.calls
      .map(([command]) => command as MissionCommand)
      .filter((command) => command.commandName === 'mmoomm.mission.accept')
    expect(acceptedCommands).toHaveLength(2)
    expect(acceptedCommands[0]?.operationId).toBe(acceptedCommands[1]?.operationId)
  })

  it('rejects malformed host response data and shows only a localized Russian error', async () => {
    const malformedHarness = await mountPanel('en', makeMission('available', 0))
    malformedHarness.execute.mockImplementationOnce(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      return makeEnvelope(command, {
        ...boardResult([makeMission('available', 0)]),
        debug: { privateId: '019b0000-0000-7000-8000-000000000099' }
      })
    })
    actionButton(malformedHarness.container, 'board-refresh')?.click()
    await vi.waitFor(() => expect(malformedHarness.container.textContent).toContain('Mission data is unavailable.'))
    expect(malformedHarness.container.textContent).not.toContain('019b0000-0000-7000-8000-000000000099')
    expect(malformedHarness.container.textContent).not.toContain('[object Object]')

    const russianHarness = await mountPanel('ru', makeMission('completed', 1))
    russianHarness.execute.mockImplementation(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      if (command.commandName === 'mmoomm.mission.list') return makeEnvelope(command, boardResult([makeMission('completed', 1)]))
      const error = new Error('private server detail')
      Object.assign(error, { code: 'RUNTIME_MISSION_NOT_ACCEPTED' })
      throw error
    })
    actionButton(russianHarness.container, 'claim')?.click()
    await vi.waitFor(() => expect(russianHarness.container.textContent).toContain('Сначала примите миссию, чтобы получить награду.'))
    expect(russianHarness.container.textContent).not.toContain('RUNTIME_MISSION_NOT_ACCEPTED')
  })

  it('validates the operation ID and status in every response envelope', async () => {
    const harness = await mountPanel('en', makeMission('available', 0))
    harness.execute.mockImplementationOnce(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      return makeEnvelope(command, boardResult([makeMission('available', 0)]), '019b0000-0000-7000-8000-000000000999')
    })
    actionButton(harness.container, 'board-refresh')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Mission data is unavailable.'))
    expect(harness.container.textContent).not.toContain('000000000999')

    harness.execute.mockImplementationOnce(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      return { ...makeEnvelope(command, boardResult([makeMission('available', 0)])), status: 'rejected' }
    })
    actionButton(harness.container, 'board-refresh')?.click()
    await vi.waitFor(() => expect(actionButton(harness.container, 'board-refresh')?.disabled).toBe(false))
    expect(harness.container.querySelector('[role="status"]')?.textContent).toContain('Mission data is unavailable.')

    harness.execute.mockImplementationOnce(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      return makeEnvelope(command, boardResult([makeMission('available', 0)]))
    })
    actionButton(harness.container, 'board-refresh')?.click()
    await vi.waitFor(() => expect(harness.container.querySelector('[role="status"]')?.textContent).toBe('Mission board is up to date.'))

    harness.execute.mockImplementationOnce(async (rawCommand) => {
      const command = rawCommand as MissionCommand
      return makeEnvelope(command, { mission: makeMission('accepted', 0), accepted: true, internalTrace: 'private detail' })
    })
    actionButton(harness.container, 'accept')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('The mission update could not be confirmed.'))
    expect(harness.container.textContent).not.toContain('private detail')
  })

  it('disposes its DOM and PCUI controls safely', async () => {
    const harness = await mountPanel('en', makeMission('available', 0))
    harness.handle.dispose()
    expect(harness.container.querySelector('[data-mmoomm-missions]')).toBeNull()
    harness.handle.dispose()
  })
})
