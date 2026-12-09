import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMmoommOnboardingPanel,
  type MmoommOnboardingPanelClient,
  type OnboardingCommand,
  type MmoommOnboardingPanelHandle
} from '../onboardingPanel.js'

type Snapshot = Readonly<{
  kind: 'snapshot'
  revision: number
  reconnectRequired: boolean
  selection: Readonly<{ avatarCode: string | null; shipModelCode: string | null; worldCode: string | null }>
  choices: Readonly<{
    avatars: readonly { code: string; name: Readonly<{ en: string; ru: string }> }[]
    shipModels: readonly { code: string; name: Readonly<{ en: string; ru: string }> }[]
    worlds: readonly { code: string; name: Readonly<{ en: string; ru: string }> }[]
  }>
  training: Readonly<{
    status: 'not_started' | 'in_progress' | 'skipped' | 'completed'
    currentStepId: string | null
    completedStepIds: readonly string[]
    steps: readonly { id: string; title: Readonly<{ en: string; ru: string }>; description: Readonly<{ en: string; ru: string }> }[]
  }>
  settingsConfigured: boolean
  settings: Readonly<{ locale: 'en' | 'ru'; theme: 'system' | 'light' | 'dark'; cameraSensitivity: number }>
}>

const baseSnapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  kind: 'snapshot',
  revision: 0,
  reconnectRequired: false,
  selection: { avatarCode: null, shipModelCode: null, worldCode: null },
  choices: {
    avatars: [
      { code: 'ROBOT_PILOT', name: { en: 'Robot Pilot', ru: 'Робот-пилот' } },
      { code: 'ROBOT_ENGINEER', name: { en: 'Robot Engineer', ru: 'Робот-инженер' } }
    ],
    shipModels: [
      { code: 'STARTER_SCOUT', name: { en: 'Scout', ru: 'Разведчик' } },
      { code: 'STARTER_CARGO', name: { en: 'Cargo skiff', ru: 'Грузовой катер' } }
    ],
    worlds: [
      { code: 'SOL', name: { en: 'Sol System', ru: 'Система Солнца' } },
      { code: 'FRONTIER', name: { en: 'Frontier Reach', ru: 'Пограничье' } }
    ]
  },
  training: {
    status: 'not_started',
    currentStepId: null,
    completedStepIds: [],
    steps: [
      {
        id: 'move',
        title: { en: 'Move your ship', ru: 'Переместите корабль' },
        description: { en: 'Select a destination and travel.', ru: 'Выберите цель и отправьтесь к ней.' }
      },
      {
        id: 'scan',
        title: { en: 'Scan nearby space', ru: 'Просканируйте пространство' },
        description: { en: 'Use the scanner near a signal.', ru: 'Используйте сканер рядом с сигналом.' }
      }
    ]
  },
  settingsConfigured: false,
  settings: { locale: 'en', theme: 'system', cameraSensitivity: 100 },
  ...overrides
})

const envelope = (command: OnboardingCommand, result: Snapshot, operationId = command.operationId) => ({
  contractVersion: 1,
  operationId,
  status: 'completed',
  result
})

const mountedPanels: Array<{ container: HTMLElement; handle: MmoommOnboardingPanelHandle }> = []
const createExecuteMock = () => vi.fn<MmoommOnboardingPanelClient['execute']>()

const mountPanel = async (locale: 'en' | 'ru', initial = baseSnapshot(), onSettingsApplied?: (settings: Snapshot['settings']) => void) => {
  const container = document.createElement('div')
  document.body.append(container)
  let current = initial
  let sequence = 1
  const execute = createExecuteMock()
  execute.mockImplementation(async (command) => envelope(command, current))
  const client: MmoommOnboardingPanelClient = {
    execute,
    createOperationId: () => `019b0000-0000-7000-8000-${String(sequence++).padStart(12, '0')}`
  }
  const handle = createMmoommOnboardingPanel({ container, client, locale, onSettingsApplied })
  mountedPanels.push({ container, handle })
  await vi.waitFor(() => {
    expect(['Профиль игрока актуален.', 'Your player profile is up to date.']).toContain(
      container.querySelector('[role="status"]')?.textContent
    )
  })
  return {
    container,
    execute,
    handle,
    setSnapshot: (value: Snapshot) => {
      current = value
    }
  }
}

const actionButton = (container: HTMLElement, action: string): HTMLButtonElement | null =>
  container.querySelector<HTMLButtonElement>(`[data-onboarding-action="${action}"]`)

const field = (container: HTMLElement, name: string): HTMLSelectElement | HTMLInputElement | null =>
  container.querySelector(`[data-onboarding-field="${name}"]`)

afterEach(() => {
  for (const { handle, container } of mountedPanels.splice(0)) {
    handle.dispose()
    container.remove()
  }
})

describe('MMOOMM onboarding panel', () => {
  it('localizes the first-run guide and presents names without exposing catalog codes', async () => {
    const harness = await mountPanel('ru')
    expect(harness.container.textContent).toContain('Первый полёт')
    expect(harness.container.textContent).toContain('Робот-пилот')
    expect(harness.container.textContent).toContain('Грузовой катер')
    expect(harness.container.textContent).toContain('Система Солнца')
    expect(harness.container.textContent).not.toContain('ROBOT_PILOT')
    expect(harness.container.textContent).not.toContain('STARTER_CARGO')
    expect(harness.container.textContent).not.toContain('[object Object]')
  })

  it('saves a validated avatar, ship, and starting-world choice with a UUIDv7 operation', async () => {
    const harness = await mountPanel('en')
    const avatar = field(harness.container, 'avatar')
    const ship = field(harness.container, 'ship')
    const world = field(harness.container, 'world')
    if (!avatar || !ship || !world) throw new Error('Start choice controls are required')
    avatar.value = 'ROBOT_PILOT'
    ship.value = 'STARTER_SCOUT'
    world.value = 'FRONTIER'
    harness.execute.mockImplementationOnce(async (command) => {
      const next = baseSnapshot({
        revision: 1,
        selection: { avatarCode: 'ROBOT_PILOT', shipModelCode: 'STARTER_SCOUT', worldCode: 'FRONTIER' }
      })
      harness.setSnapshot(next)
      return envelope(command, next)
    })
    actionButton(harness.container, 'save-selection')?.click()
    await vi.waitFor(() => expect(harness.container.querySelector('[role="status"]')?.textContent).toBe('Your changes have been saved.'))
    const command = harness.execute.mock.calls[1]?.[0]
    expect(command).toMatchObject({
      contractVersion: 1,
      scope: 'runtime',
      commandName: 'mmoomm.onboarding.update',
      payload: {
        expectedRevision: 0,
        change: { type: 'select-start', avatarCode: 'ROBOT_PILOT', shipModelCode: 'STARTER_SCOUT', worldCode: 'FRONTIER' }
      }
    })
    expect(command?.operationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)
  })

  it('requires all start choices and saves settings only inside the accepted range', async () => {
    const onSettingsApplied = vi.fn()
    const harness = await mountPanel('en', baseSnapshot(), onSettingsApplied)
    actionButton(harness.container, 'save-selection')?.click()
    expect(harness.container.querySelector('[role="status"]')?.textContent).toBe('Choose an avatar, ship, and starting world first.')
    const locale = field(harness.container, 'locale')
    const theme = field(harness.container, 'theme')
    const sensitivity = field(harness.container, 'camera-sensitivity')
    if (!locale || !theme || !sensitivity) throw new Error('Settings controls are required')
    locale.value = 'ru'
    theme.value = 'dark'
    sensitivity.value = '205'
    actionButton(harness.container, 'save-settings')?.click()
    expect(harness.container.querySelector('[role="status"]')?.textContent).toBe('Enter a whole camera-sensitivity value from 25 to 200.')
    sensitivity.value = '145'
    harness.execute.mockImplementationOnce(async (command) => {
      const next = baseSnapshot({
        revision: 1,
        settingsConfigured: true,
        settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 145 }
      })
      harness.setSnapshot(next)
      return envelope(command, next)
    })
    actionButton(harness.container, 'save-settings')?.click()
    await vi.waitFor(() => expect(harness.container.querySelector('[role="status"]')?.textContent).toBe('Изменения сохранены.'))
    expect(harness.execute.mock.calls[1]?.[0].payload).toEqual({
      expectedRevision: 0,
      change: { type: 'settings-update', settings: { locale: 'ru', theme: 'dark', cameraSensitivity: 145 } }
    })
    expect(onSettingsApplied).toHaveBeenCalledWith({ locale: 'ru', theme: 'dark', cameraSensitivity: 145 })
  })

  it('shows a localized reconnect action when the host applied a new starting ship or world', async () => {
    const harness = await mountPanel('ru')
    const result = baseSnapshot({
      revision: 1,
      reconnectRequired: true,
      selection: { avatarCode: 'ROBOT_PILOT', shipModelCode: 'STARTER_CARGO', worldCode: 'FRONTIER' }
    })
    harness.setSnapshot(result)
    harness.container.querySelector<HTMLButtonElement>('[data-onboarding-action="refresh"]')?.click()
    await vi.waitFor(() => expect(harness.container.querySelector('[data-onboarding-action="reconnect"]')).not.toBeNull())
    expect(harness.container.textContent).toContain('Переподключитесь, чтобы начать в выбранном месте.')
  })

  it('reapplies saved settings to the host when the player profile is restored', async () => {
    const onSettingsApplied = vi.fn()
    const savedSettings = { locale: 'ru' as const, theme: 'dark' as const, cameraSensitivity: 145 }
    const harness = await mountPanel('en', baseSnapshot({ settingsConfigured: true, settings: savedSettings }), onSettingsApplied)

    expect(onSettingsApplied).toHaveBeenCalledWith(savedSettings)
    expect(harness.container.querySelector<HTMLSelectElement>('[data-onboarding-field="locale"]')?.value).toBe('ru')
    expect(harness.container.querySelector<HTMLSelectElement>('[data-onboarding-field="theme"]')?.value).toBe('dark')
    expect(harness.container.textContent).toContain('Профиль игрока актуален.')
  })

  it('resumes and completes training in order, while exposing skip and replay controls', async () => {
    const harness = await mountPanel('en')
    const inProgress = baseSnapshot({ revision: 1, training: { ...baseSnapshot().training, status: 'in_progress', currentStepId: 'move' } })
    harness.setSnapshot(inProgress)
    harness.execute.mockImplementationOnce(async (command) => envelope(command, inProgress))
    actionButton(harness.container, 'training-resume')?.click()
    await vi.waitFor(() => expect(harness.container.textContent).toContain('Move your ship'))
    const resume = harness.execute.mock.calls[1]?.[0]
    expect(resume?.payload).toEqual({ expectedRevision: 0, change: { type: 'training-resume' } })
    expect(actionButton(harness.container, 'training-skip')).not.toBeNull()
    expect(actionButton(harness.container, 'training-replay')).not.toBeNull()

    actionButton(harness.container, 'training-complete-step')?.click()
    expect(harness.execute.mock.calls.at(-1)?.[0].payload).toEqual({
      expectedRevision: 1,
      change: { type: 'training-complete-step', stepId: 'move' }
    })
  })

  it('reuses the same operation after an uncertain result and keeps mutations blocked until confirmation', async () => {
    const harness = await mountPanel('en')
    const avatar = field(harness.container, 'avatar')
    const ship = field(harness.container, 'ship')
    const world = field(harness.container, 'world')
    if (!avatar || !ship || !world) throw new Error('Start choice controls are required')
    avatar.value = 'ROBOT_PILOT'
    ship.value = 'STARTER_SCOUT'
    world.value = 'SOL'
    harness.execute.mockImplementationOnce(async () => {
      throw new Error('connection lost')
    })
    actionButton(harness.container, 'save-selection')?.click()
    await vi.waitFor(() => expect(harness.container.querySelector('[role="status"]')?.textContent).toContain('could not be confirmed'))
    expect(actionButton(harness.container, 'save-selection')?.disabled).toBe(true)
    const first = harness.execute.mock.calls.at(-1)?.[0]
    const confirmed = baseSnapshot({
      revision: 1,
      selection: { avatarCode: 'ROBOT_PILOT', shipModelCode: 'STARTER_SCOUT', worldCode: 'SOL' }
    })
    harness.setSnapshot(confirmed)
    harness.execute.mockImplementationOnce(async (command) => envelope(command, confirmed))
    actionButton(harness.container, 'refresh')?.click()
    await vi.waitFor(() => expect(harness.container.querySelector('[role="status"]')?.textContent).toBe('Your changes have been saved.'))
    const retried = harness.execute.mock.calls.at(-1)?.[0]
    expect(retried?.operationId).toBe(first?.operationId)
  })

  it('rejects malformed host snapshots and disposes its PCUI controls', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const client: MmoommOnboardingPanelClient = {
      execute: async (command) => envelope(command, { ...baseSnapshot(), unexpected: 'raw-private-value' } as unknown as Snapshot),
      createOperationId: () => '019b0000-0000-7000-8000-000000000001'
    }
    const handle = createMmoommOnboardingPanel({ container, client, locale: 'en' })
    mountedPanels.push({ container, handle })
    await vi.waitFor(() =>
      expect(container.querySelector('[role="status"]')?.textContent).toBe('Your player profile is unavailable. Refresh and try again.')
    )
    expect(container.textContent).not.toContain('raw-private-value')
    handle.dispose()
    expect(container.querySelector('[data-mmoomm-onboarding]')).toBeNull()
  })
})
