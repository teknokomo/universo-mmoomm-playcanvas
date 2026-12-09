import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'

export type OnboardingCommandName = 'mmoomm.onboarding.snapshot' | 'mmoomm.onboarding.update'
export type OnboardingCommand = Readonly<{
  contractVersion: 1
  operationId: string
  scope: 'runtime'
  commandName: OnboardingCommandName
  payload: Record<string, unknown>
}>

export interface MmoommOnboardingPanelClient {
  execute(command: OnboardingCommand): Promise<unknown>
  createOperationId(): string
}

export interface MmoommOnboardingPanelHandle {
  dispose(): void
}

type LocalizedText = Readonly<{ en: string; ru: string }>
type CatalogOption = Readonly<{ code: string; name: LocalizedText }>
type TrainingStatus = 'not_started' | 'in_progress' | 'skipped' | 'completed'
type OnboardingSnapshot = Readonly<{
  kind: 'snapshot'
  revision: number
  reconnectRequired: boolean
  selection: Readonly<{ avatarCode: string | null; shipModelCode: string | null; worldCode: string | null }>
  choices: Readonly<{
    avatars: readonly CatalogOption[]
    shipModels: readonly CatalogOption[]
    worlds: readonly CatalogOption[]
  }>
  training: Readonly<{
    status: TrainingStatus
    currentStepId: string | null
    completedStepIds: readonly string[]
    steps: readonly Readonly<{ id: string; title: LocalizedText; description: LocalizedText }>[]
  }>
  settingsConfigured: boolean
  settings: Readonly<{ locale: 'en' | 'ru'; theme: 'system' | 'light' | 'dark'; cameraSensitivity: number }>
}>

type OnboardingCopyKey = Extract<Parameters<typeof localizeUiText>[0], `onboarding${string}`>
type OnboardingChange =
  | Readonly<{ type: 'select-start'; avatarCode: string; shipModelCode: string; worldCode: string }>
  | Readonly<{ type: 'training-resume' }>
  | Readonly<{ type: 'training-skip' }>
  | Readonly<{ type: 'training-replay' }>
  | Readonly<{ type: 'training-complete-step'; stepId: string }>
  | Readonly<{ type: 'settings-update'; settings: OnboardingSnapshot['settings'] }>
type PendingMutation = Readonly<{ command: OnboardingCommand; expectedRevision: number }>

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/u
const MAX_OPTIONS = 64
const MAX_TRAINING_STEPS = 64

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const hasExactKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  return actual.length === expected.length && actual.every((key, index) => key === expected[index])
}

const isLocalizedText = (value: unknown): value is LocalizedText =>
  isRecord(value) &&
  hasExactKeys(value, ['en', 'ru']) &&
  typeof value.en === 'string' &&
  value.en.trim().length > 0 &&
  value.en.length <= 256 &&
  typeof value.ru === 'string' &&
  value.ru.trim().length > 0 &&
  value.ru.length <= 256

const isOption = (value: unknown): value is CatalogOption =>
  isRecord(value) &&
  hasExactKeys(value, ['code', 'name']) &&
  typeof value.code === 'string' &&
  CODE_PATTERN.test(value.code) &&
  isLocalizedText(value.name)

const isNullableCode = (value: unknown): value is string | null => value === null || (typeof value === 'string' && CODE_PATTERN.test(value))

const isOptionList = (value: unknown): value is CatalogOption[] =>
  Array.isArray(value) && value.length > 0 && value.length <= MAX_OPTIONS && value.every(isOption)

const isSnapshot = (value: unknown): value is OnboardingSnapshot => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['kind', 'revision', 'reconnectRequired', 'selection', 'choices', 'training', 'settingsConfigured', 'settings']) ||
    value.kind !== 'snapshot' ||
    typeof value.reconnectRequired !== 'boolean' ||
    typeof value.settingsConfigured !== 'boolean'
  )
    return false
  if (!Number.isSafeInteger(value.revision) || (value.revision as number) < 0) return false
  if (!isRecord(value.selection) || !hasExactKeys(value.selection, ['avatarCode', 'shipModelCode', 'worldCode'])) return false
  const avatarCode = value.selection.avatarCode
  const shipModelCode = value.selection.shipModelCode
  const worldCode = value.selection.worldCode
  if (!isNullableCode(avatarCode) || !isNullableCode(shipModelCode) || !isNullableCode(worldCode)) return false
  if (!isRecord(value.choices) || !hasExactKeys(value.choices, ['avatars', 'shipModels', 'worlds'])) return false
  const avatarChoices = value.choices.avatars
  const shipChoices = value.choices.shipModels
  const worldChoices = value.choices.worlds
  if (!isOptionList(avatarChoices) || !isOptionList(shipChoices) || !isOptionList(worldChoices)) return false
  for (const choices of [avatarChoices, shipChoices, worldChoices]) {
    if (new Set(choices.map(({ code }) => code)).size !== choices.length) return false
  }
  if (
    (avatarCode !== null && !avatarChoices.some(({ code }) => code === avatarCode)) ||
    (shipModelCode !== null && !shipChoices.some(({ code }) => code === shipModelCode)) ||
    (worldCode !== null && !worldChoices.some(({ code }) => code === worldCode))
  )
    return false
  if (!isRecord(value.training) || !hasExactKeys(value.training, ['status', 'currentStepId', 'completedStepIds', 'steps'])) return false
  if (!['not_started', 'in_progress', 'skipped', 'completed'].includes(String(value.training.status))) return false
  if (
    value.training.currentStepId !== null &&
    (typeof value.training.currentStepId !== 'string' || !CODE_PATTERN.test(value.training.currentStepId))
  )
    return false
  if (
    !Array.isArray(value.training.completedStepIds) ||
    value.training.completedStepIds.length > MAX_TRAINING_STEPS ||
    !value.training.completedStepIds.every((id) => typeof id === 'string' && CODE_PATTERN.test(id))
  )
    return false
  if (!Array.isArray(value.training.steps) || value.training.steps.length > MAX_TRAINING_STEPS) return false
  if (
    !value.training.steps.every(
      (step) =>
        isRecord(step) &&
        hasExactKeys(step, ['id', 'title', 'description']) &&
        typeof step.id === 'string' &&
        CODE_PATTERN.test(step.id) &&
        isLocalizedText(step.title) &&
        isLocalizedText(step.description)
    )
  )
    return false
  const stepIds = value.training.steps.map((step) => (step as { id: string }).id)
  if (new Set(stepIds).size !== stepIds.length || new Set(value.training.completedStepIds).size !== value.training.completedStepIds.length)
    return false
  if (value.training.completedStepIds.some((id) => !stepIds.includes(id))) return false
  if (value.training.currentStepId !== null && !stepIds.includes(value.training.currentStepId)) return false
  if (!isRecord(value.settings) || !hasExactKeys(value.settings, ['locale', 'theme', 'cameraSensitivity'])) return false
  return (
    (value.settings.locale === 'en' || value.settings.locale === 'ru') &&
    (value.settings.theme === 'system' || value.settings.theme === 'light' || value.settings.theme === 'dark') &&
    Number.isSafeInteger(value.settings.cameraSensitivity) &&
    (value.settings.cameraSensitivity as number) >= 25 &&
    (value.settings.cameraSensitivity as number) <= 200
  )
}

const unwrap = (value: unknown, operationId: string): unknown => {
  const response = isRecord(value) && hasExactKeys(value, ['response']) ? value.response : value
  if (
    !isRecord(response) ||
    !hasExactKeys(response, ['contractVersion', 'operationId', 'status', 'result']) ||
    response.contractVersion !== 1 ||
    response.operationId !== operationId ||
    response.status !== 'completed'
  ) {
    throw new TypeError('Invalid onboarding response')
  }
  return response.result
}

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

export const createMmoommOnboardingPanel = (options: {
  container: HTMLElement
  client: MmoommOnboardingPanelClient
  locale: MmoommBrowserUiLocale
  onSettingsApplied?: (settings: OnboardingSnapshot['settings']) => void
}): MmoommOnboardingPanelHandle => {
  const { container, client, locale } = options
  let displayLocale = locale
  const copy = (key: OnboardingCopyKey): string => localizeUiText(key, displayLocale)
  const localized = (text: LocalizedText): string => text[displayLocale]
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__onboarding mmoomm-browser-ui__panel')
  root.dataset.mmoommOnboarding = ''
  root.setAttribute('aria-label', copy('onboardingTitle'))
  const heading = createElement(document, 'h3', 'mmoomm-browser-ui__panel-title')
  heading.textContent = copy('onboardingTitle')
  const status = createElement(document, 'p', 'mmoomm-browser-ui__status-message')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const selectionSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const selectionHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  selectionHeading.textContent = copy('onboardingStartSelection')
  const selectionFields = createElement(document, 'div', 'mmoomm-browser-ui__panels-region')
  const trainingSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const trainingHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  trainingHeading.textContent = copy('onboardingTraining')
  const trainingContent = createElement(document, 'div', 'mmoomm-browser-ui__panel-summary')
  const settingsSection = createElement(document, 'section', 'mmoomm-browser-ui__panel')
  const settingsHeading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
  settingsHeading.textContent = copy('onboardingSettings')
  const settingsFields = createElement(document, 'div', 'mmoomm-browser-ui__panels-region')
  const toolbar = createElement(document, 'div', 'mmoomm-browser-ui__status-line')
  const refresh = new Button({ text: copy('onboardingRefresh') })
  const refreshButton = refresh.dom as HTMLButtonElement
  refreshButton.type = 'button'
  refreshButton.dataset.onboardingAction = 'refresh'
  toolbar.append(refreshButton)
  selectionSection.append(selectionHeading, selectionFields)
  trainingSection.append(trainingHeading, trainingContent)
  settingsSection.append(settingsHeading, settingsFields)
  root.append(heading, status, toolbar, selectionSection, trainingSection, settingsSection)
  container.append(root)

  let disposed = false
  let busy = false
  let requiresRefresh = false
  let snapshot: OnboardingSnapshot | null = null
  let pendingMutation: PendingMutation | null = null
  const controls: Button[] = [refresh]
  const listeners: Array<() => void> = []

  const destroyDynamicControls = (): void => {
    for (const control of controls.splice(1)) control.destroy()
    controls.push(refresh)
    for (const cleanup of listeners.splice(0).reverse()) cleanup()
  }

  const setStatus = (key: OnboardingCopyKey): void => {
    if (!disposed) status.textContent = copy(key)
  }

  const applyCommittedSettings = (settings: OnboardingSnapshot['settings']): void => {
    displayLocale = settings.locale
    try {
      options.onSettingsApplied?.(settings)
    } catch {
      // The preference is committed; host navigation failure must not make the mutation look unconfirmed.
    }
  }

  const makeCommand = (commandName: OnboardingCommandName, payload: Record<string, unknown>): OnboardingCommand => {
    const operationId = client.createOperationId()
    if (!UUID_V7_PATTERN.test(operationId)) throw new TypeError('Invalid runtime operation identifier')
    return { contractVersion: 1, operationId, scope: 'runtime', commandName, payload }
  }

  const runSnapshot = async (): Promise<void> => {
    if (disposed || busy) return
    busy = true
    refreshButton.disabled = true
    setStatus('onboardingLoading')
    try {
      const command = makeCommand('mmoomm.onboarding.snapshot', {})
      const result = unwrap(await client.execute(command), command.operationId)
      if (!isSnapshot(result)) throw new TypeError('Invalid onboarding snapshot')
      snapshot = result
      if (result.settingsConfigured) applyCommittedSettings(result.settings)
      if (pendingMutation && result.revision > pendingMutation.expectedRevision) pendingMutation = null
      requiresRefresh = Boolean(pendingMutation)
      setStatus(
        requiresRefresh ? 'onboardingOperationUnconfirmed' : result.reconnectRequired ? 'onboardingReconnectRequired' : 'onboardingReady'
      )
    } catch {
      setStatus('onboardingUnavailable')
    } finally {
      busy = false
      refreshButton.disabled = false
      render()
    }
  }

  const submit = async (change: OnboardingChange): Promise<void> => {
    if (disposed || busy || requiresRefresh || !snapshot) return
    busy = true
    refreshButton.disabled = true
    setStatus('onboardingWorking')
    try {
      const expectedRevision = snapshot.revision
      const pending = pendingMutation ?? {
        command: makeCommand('mmoomm.onboarding.update', { expectedRevision, change }),
        expectedRevision
      }
      pendingMutation = pending
      const result = unwrap(await client.execute(pending.command), pending.command.operationId)
      if (!isSnapshot(result)) throw new TypeError('Invalid onboarding update')
      if (result.revision <= pending.expectedRevision) throw new TypeError('Onboarding revision did not advance')
      snapshot = result
      pendingMutation = null
      requiresRefresh = false
      if (change.type === 'settings-update') applyCommittedSettings(result.settings)
      setStatus(result.reconnectRequired ? 'onboardingReconnectRequired' : 'onboardingUpdated')
    } catch {
      requiresRefresh = true
      setStatus('onboardingOperationUnconfirmed')
    } finally {
      busy = false
      refreshButton.disabled = false
      render()
    }
  }

  const createSelect = (
    field: string,
    labelText: string,
    choices: readonly CatalogOption[],
    selected: string | null
  ): HTMLSelectElement => {
    const label = createElement(document, 'label')
    label.textContent = labelText
    const select = createElement(document, 'select')
    select.dataset.onboardingField = field
    const placeholder = createElement(document, 'option')
    placeholder.value = ''
    placeholder.textContent = copy('onboardingChoose')
    select.append(placeholder)
    for (const choice of choices) {
      const option = createElement(document, 'option')
      option.value = choice.code
      option.textContent = localized(choice.name)
      select.append(option)
    }
    select.value = selected ?? ''
    label.append(select)
    selectionFields.append(label)
    return select
  }

  const addButton = (parent: HTMLElement, key: OnboardingCopyKey, action: string, callback: () => void): HTMLButtonElement => {
    const control = new Button({ text: copy(key) })
    const button = control.dom as HTMLButtonElement
    button.type = 'button'
    button.dataset.onboardingAction = action
    button.disabled = busy || requiresRefresh
    button.addEventListener('click', callback)
    listeners.push(() => button.removeEventListener('click', callback))
    controls.push(control)
    parent.append(button)
    return button
  }

  const createSettingsSelect = <T extends string>(
    labelText: string,
    field: string,
    values: readonly T[],
    current: T
  ): HTMLSelectElement => {
    const label = createElement(document, 'label')
    label.textContent = labelText
    const select = createElement(document, 'select')
    select.dataset.onboardingField = field
    for (const value of values) {
      const option = createElement(document, 'option')
      option.value = value
      option.textContent = copy(`onboardingValue${value[0]?.toUpperCase()}${value.slice(1)}` as OnboardingCopyKey)
      select.append(option)
    }
    select.value = current
    label.append(select)
    settingsFields.append(label)
    return select
  }

  function render(): void {
    if (disposed) return
    root.setAttribute('aria-label', copy('onboardingTitle'))
    heading.textContent = copy('onboardingTitle')
    selectionHeading.textContent = copy('onboardingStartSelection')
    trainingHeading.textContent = copy('onboardingTraining')
    settingsHeading.textContent = copy('onboardingSettings')
    refreshButton.setAttribute('aria-label', copy('onboardingRefresh'))
    destroyDynamicControls()
    selectionFields.replaceChildren()
    trainingContent.replaceChildren()
    settingsFields.replaceChildren()
    selectionSection.hidden = !snapshot
    trainingSection.hidden = !snapshot
    settingsSection.hidden = !snapshot
    if (!snapshot) return
    const currentSnapshot = snapshot

    if (currentSnapshot.reconnectRequired) {
      addButton(toolbar, 'onboardingReconnect', 'reconnect', () => {
        setStatus('onboardingReconnectRequired')
        document.defaultView?.location.reload()
      })
    }

    const avatar = createSelect('avatar', copy('onboardingAvatar'), currentSnapshot.choices.avatars, currentSnapshot.selection.avatarCode)
    const ship = createSelect('ship', copy('onboardingShip'), currentSnapshot.choices.shipModels, currentSnapshot.selection.shipModelCode)
    const world = createSelect('world', copy('onboardingWorld'), currentSnapshot.choices.worlds, currentSnapshot.selection.worldCode)
    addButton(selectionFields, 'onboardingSaveSelection', 'save-selection', () => {
      if (!avatar.value || !ship.value || !world.value) {
        setStatus('onboardingSelectionRequired')
        return
      }
      void submit({ type: 'select-start', avatarCode: avatar.value, shipModelCode: ship.value, worldCode: world.value })
    })

    const state = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
    state.textContent = copy(
      `onboardingTrainingStatus${currentSnapshot.training.status.replace(/(^|_)([a-z])/gu, (_match, _separator: string, letter: string) =>
        letter.toUpperCase()
      )}` as OnboardingCopyKey
    )
    trainingContent.append(state)
    const currentStep = currentSnapshot.training.steps.find(({ id }) => id === currentSnapshot.training.currentStepId)
    if (currentStep) {
      const stepTitle = createElement(document, 'strong')
      stepTitle.textContent = localized(currentStep.title)
      const stepDescription = createElement(document, 'p')
      stepDescription.textContent = localized(currentStep.description)
      trainingContent.append(stepTitle, stepDescription)
    }
    const progress = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
    progress.textContent = `${copy('onboardingProgress')}: ${currentSnapshot.training.completedStepIds.length}/${
      currentSnapshot.training.steps.length
    }`
    trainingContent.append(progress)
    addButton(trainingContent, 'onboardingResume', 'training-resume', () => void submit({ type: 'training-resume' }))
    addButton(trainingContent, 'onboardingSkip', 'training-skip', () => void submit({ type: 'training-skip' }))
    addButton(trainingContent, 'onboardingReplay', 'training-replay', () => void submit({ type: 'training-replay' }))
    if (currentStep && currentSnapshot.training.status === 'in_progress') {
      addButton(
        trainingContent,
        'onboardingCompleteStep',
        'training-complete-step',
        () => void submit({ type: 'training-complete-step', stepId: currentStep.id })
      )
    }

    const localeField = createSettingsSelect(copy('onboardingLocale'), 'locale', ['en', 'ru'] as const, currentSnapshot.settings.locale)
    const themeField = createSettingsSelect(
      copy('onboardingTheme'),
      'theme',
      ['system', 'light', 'dark'] as const,
      currentSnapshot.settings.theme
    )
    const sensitivityLabel = createElement(document, 'label')
    sensitivityLabel.textContent = copy('onboardingCameraSensitivity')
    const sensitivity = createElement(document, 'input')
    sensitivity.type = 'number'
    sensitivity.min = '25'
    sensitivity.max = '200'
    sensitivity.step = '5'
    sensitivity.value = String(currentSnapshot.settings.cameraSensitivity)
    sensitivity.dataset.onboardingField = 'camera-sensitivity'
    sensitivityLabel.append(sensitivity)
    settingsFields.append(sensitivityLabel)
    addButton(settingsFields, 'onboardingSaveSettings', 'save-settings', () => {
      const cameraSensitivity = Number(sensitivity.value)
      if (!Number.isSafeInteger(cameraSensitivity) || cameraSensitivity < 25 || cameraSensitivity > 200) {
        setStatus('onboardingInvalidSettings')
        return
      }
      void submit({
        type: 'settings-update',
        settings: { locale: localeField.value as 'en' | 'ru', theme: themeField.value as 'system' | 'light' | 'dark', cameraSensitivity }
      })
    })
  }

  const refreshListener = (): void => {
    if (disposed || busy) return
    if (pendingMutation && snapshot && snapshot.revision === pendingMutation.expectedRevision) {
      busy = true
      refreshButton.disabled = true
      setStatus('onboardingWorking')
      void (async () => {
        try {
          const pending = pendingMutation
          if (!pending) return
          const value = await client.execute(pending.command)
          const result = unwrap(value, pending.command.operationId)
          if (!isSnapshot(result)) throw new TypeError('Invalid onboarding update')
          if (result.revision <= pending.expectedRevision) throw new TypeError('Onboarding revision did not advance')
          snapshot = result
          pendingMutation = null
          requiresRefresh = false
          if (
            pending.command.payload.change &&
            isRecord(pending.command.payload.change) &&
            pending.command.payload.change.type === 'settings-update'
          ) {
            applyCommittedSettings(result.settings)
          }
          setStatus('onboardingUpdated')
        } catch {
          setStatus('onboardingOperationUnconfirmed')
        } finally {
          busy = false
          refreshButton.disabled = false
          render()
        }
        if (pendingMutation) await runSnapshot()
      })()
      return
    }
    void runSnapshot()
  }
  refreshButton.addEventListener('click', refreshListener)
  void runSnapshot()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      destroyDynamicControls()
      refreshButton.removeEventListener('click', refreshListener)
      refresh.destroy()
      root.remove()
    }
  }
}
