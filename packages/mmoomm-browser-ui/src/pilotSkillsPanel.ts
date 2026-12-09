import { Button } from '@playcanvas/pcui'
import type { MmoommPilotSkillRuntimeCommand, MmoommPilotSkillsSnapshot } from '@teknokomo/mmoomm-contracts'
import type { MmoommBrowserUiLocale } from './localization.js'
import { pilotSkillsText, type PilotSkillsCopyKey } from './pilotSkillsCopy.js'

export interface MmoommPilotSkillsPanelClient {
  execute(command: MmoommPilotSkillRuntimeCommand): Promise<unknown>
  createOperationId(): string
}

export interface MmoommPilotSkillsPanelHandle {
  dispose(): void
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const SKILL_CODE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const hasExactKeys = (value: Record<string, unknown>, expected: readonly string[]): boolean => {
  const actual = Object.keys(value).sort()
  const keys = [...expected].sort()
  return actual.length === keys.length && actual.every((key, index) => key === keys[index])
}

const isLocalized = (value: unknown): value is Readonly<{ en: string; ru: string }> =>
  isRecord(value) &&
  hasExactKeys(value, ['en', 'ru']) &&
  typeof value.en === 'string' &&
  value.en.trim().length > 0 &&
  value.en.length <= 120 &&
  typeof value.ru === 'string' &&
  value.ru.trim().length > 0 &&
  value.ru.length <= 120

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const local = (value: Readonly<{ en: string; ru: string }>, locale: MmoommBrowserUiLocale): string => value[locale]

const isSnapshot = (value: unknown): value is MmoommPilotSkillsSnapshot => {
  if (
    !isRecord(value) ||
    !isCount(value.catalogVersion) ||
    value.catalogVersion < 1 ||
    !isCount(value.revision) ||
    !isCount(value.serverNowMs) ||
    !Array.isArray(value.skills) ||
    value.skills.length < 1 ||
    value.skills.length > 64 ||
    !isRecord(value.effects) ||
    !isCount(value.effects.miningYieldBonusBps) ||
    value.effects.miningYieldBonusBps > 10_000 ||
    !isCount(value.effects.productionSpeedBonusBps) ||
    value.effects.productionSpeedBonusBps > 10_000
  )
    return false

  if (
    !value.skills.every((skill) => {
      if (
        !isRecord(skill) ||
        !SKILL_CODE.test(String(skill.skillCode)) ||
        !isLocalized(skill.name) ||
        !isLocalized(skill.description) ||
        !isCount(skill.level) ||
        skill.level > 5 ||
        skill.maxLevel !== 5 ||
        !isCount(skill.miningYieldBonusBpsPerLevel) ||
        skill.miningYieldBonusBpsPerLevel > 2_000 ||
        !isCount(skill.productionSpeedBonusBpsPerLevel) ||
        skill.productionSpeedBonusBpsPerLevel > 2_000 ||
        !Array.isArray(skill.prerequisites) ||
        skill.prerequisites.length > 16
      )
        return false
      return skill.prerequisites.every(
        (prerequisite) =>
          isRecord(prerequisite) &&
          SKILL_CODE.test(String(prerequisite.skillCode)) &&
          isLocalized(prerequisite.name) &&
          isCount(prerequisite.requiredLevel) &&
          prerequisite.requiredLevel >= 1 &&
          prerequisite.requiredLevel <= 5 &&
          isCount(prerequisite.currentLevel) &&
          prerequisite.currentLevel <= 5 &&
          typeof prerequisite.met === 'boolean'
      )
    })
  )
    return false

  if (value.training === null) return true
  const training = value.training
  return (
    isRecord(training) &&
    SKILL_CODE.test(String(training.skillCode)) &&
    isLocalized(training.skillName) &&
    isCount(training.targetLevel) &&
    training.targetLevel >= 1 &&
    training.targetLevel <= 5 &&
    isCount(training.startedAtMs) &&
    isCount(training.completesAtMs) &&
    training.completesAtMs > training.startedAtMs
  )
}

const unwrapSnapshot = (value: unknown): MmoommPilotSkillsSnapshot | null => {
  const envelope = isRecord(value) && isRecord(value.result) ? value.result : value
  if (!isRecord(envelope)) return null
  const candidate = envelope.kind === 'snapshot' && 'snapshot' in envelope ? envelope.snapshot : envelope
  return isSnapshot(candidate) ? candidate : null
}

const readErrorCode = (value: unknown): string | null => {
  if (!isRecord(value)) return null
  if (typeof value.code === 'string') return value.code
  if (isRecord(value.error) && typeof value.error.code === 'string') return value.error.code
  return null
}

const errorCopyKey = (code: string | null): PilotSkillsCopyKey => {
  switch (code) {
    case 'INVALID_CATALOG':
    case 'CATALOG_VERSION_MISMATCH':
    case 'CATALOG_UNAVAILABLE':
      return 'catalogUnavailable'
    case 'SKILL_NOT_FOUND':
      return 'skillUnavailable'
    case 'PREREQUISITE_NOT_MET':
      return 'prerequisiteMissing'
    case 'TRAINING_ALREADY_ACTIVE':
      return 'trainingAlreadyActive'
    case 'TRAINING_NOT_ACTIVE':
      return 'trainingNotActive'
    case 'TRAINING_NOT_READY':
      return 'trainingNotReady'
    case 'REVISION_CONFLICT':
    case 'STALE_REVISION':
      return 'revisionConflict'
    default:
      return 'genericError'
  }
}

const element = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

const formatPercent = (basisPoints: number, locale: MmoommBrowserUiLocale): string =>
  new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 2 }).format(basisPoints / 100) + '%'

const formatRemaining = (milliseconds: number, locale: MmoommBrowserUiLocale): string => {
  const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60_000))
  const days = Math.floor(totalMinutes / 1_440)
  const hours = Math.floor((totalMinutes % 1_440) / 60)
  const minutes = totalMinutes % 60
  if (locale === 'ru') {
    if (days > 0) return days + ' д ' + hours + ' ч'
    if (hours > 0) return hours + ' ч ' + minutes + ' мин'
    return minutes + ' мин'
  }
  if (days > 0) return days + 'd ' + hours + 'h'
  if (hours > 0) return hours + 'h ' + minutes + 'm'
  return minutes + 'm'
}

type PendingMutation = Readonly<{
  operationId: string
  commandName: 'mmoomm.pilot-skills.training.start' | 'mmoomm.pilot-skills.training.complete' | 'mmoomm.pilot-skills.training.cancel'
  payload: Record<string, unknown>
}>

export const createMmoommPilotSkillsPanel = (options: {
  container: HTMLElement
  client: MmoommPilotSkillsPanelClient
  locale: MmoommBrowserUiLocale
}): MmoommPilotSkillsPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = element(document, 'section', 'mmoomm-browser-ui__pilot-skills')
  root.dataset.mmoommPilotSkills = ''
  root.setAttribute('aria-label', pilotSkillsText('title', locale))
  const toolbar = element(document, 'div', 'mmoomm-browser-ui__pilot-skills-toolbar')
  const heading = element(document, 'h3')
  heading.textContent = pilotSkillsText('title', locale)
  const refresh = new Button({ text: pilotSkillsText('refresh', locale) })
  const refreshButton = refresh.dom as HTMLButtonElement
  refreshButton.type = 'button'
  toolbar.append(heading, refreshButton)
  const status = element(document, 'p')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const effects = element(document, 'section', 'mmoomm-browser-ui__pilot-skills-effects')
  const effectsHeading = element(document, 'h4')
  effectsHeading.textContent = pilotSkillsText('totalEffects', locale)
  const effectsList = element(document, 'dl')
  effects.append(effectsHeading, effectsList)
  const training = element(document, 'section', 'mmoomm-browser-ui__pilot-skills-training')
  const skillsHeading = element(document, 'h4')
  skillsHeading.textContent = pilotSkillsText('title', locale)
  const skills = element(document, 'div', 'mmoomm-browser-ui__pilot-skills-list')
  root.append(toolbar, status, effects, training, skillsHeading, skills)
  container.append(root)

  let disposed = false
  let busy = false
  let requiresRefresh = false
  let currentSnapshot: MmoommPilotSkillsSnapshot | null = null
  let pendingMutation: PendingMutation | null = null
  const controls: Button[] = [refresh]

  const destroyControls = (): void => {
    for (const control of controls.splice(1)) control.destroy()
  }
  const setBusy = (value: boolean): void => {
    busy = value
    for (const control of controls) {
      const dom = control.dom as HTMLButtonElement
      dom.disabled = value || dom.dataset.mmoommBlocked === 'true'
    }
    refreshButton.disabled = value
  }
  const createButton = (parent: HTMLElement, label: string, action: () => void): Button => {
    const button = new Button({ text: label })
    const dom = button.dom as HTMLButtonElement
    dom.type = 'button'
    dom.dataset.mmoommBlocked = 'false'
    dom.disabled = busy
    parent.append(dom)
    button.on('click', action)
    controls.push(button)
    return button
  }

  const render = (snapshot: MmoommPilotSkillsSnapshot): void => {
    currentSnapshot = snapshot
    destroyControls()
    effectsList.replaceChildren()
    const effectRows = [
      [pilotSkillsText('miningBonus', locale), formatPercent(snapshot.effects.miningYieldBonusBps, locale)],
      [pilotSkillsText('productionBonus', locale), formatPercent(snapshot.effects.productionSpeedBonusBps, locale)]
    ] as const
    for (const [label, value] of effectRows) {
      const term = element(document, 'dt')
      const description = element(document, 'dd')
      term.textContent = label
      description.textContent = value
      effectsList.append(term, description)
    }

    training.replaceChildren()
    if (snapshot.training) {
      const active = element(document, 'div', 'mmoomm-browser-ui__pilot-skills-active')
      const activeHeading = element(document, 'h4')
      activeHeading.textContent = pilotSkillsText('activeTraining', locale)
      const activeLabel = element(document, 'p')
      activeLabel.textContent =
        local(snapshot.training.skillName, locale) + ' · ' + pilotSkillsText('level', locale) + ' ' + snapshot.training.targetLevel
      const ready = snapshot.serverNowMs >= snapshot.training.completesAtMs
      const remaining = element(document, 'p')
      remaining.textContent = ready
        ? pilotSkillsText('trainingReady', locale)
        : pilotSkillsText('trainingRemaining', locale) +
          ': ' +
          formatRemaining(snapshot.training.completesAtMs - snapshot.serverNowMs, locale)
      active.append(activeHeading, activeLabel, remaining)
      const actions = element(document, 'div', 'mmoomm-browser-ui__pilot-skills-actions')
      const complete = createButton(actions, pilotSkillsText('completeTraining', locale), () => {
        if (ready) void mutate('mmoomm.pilot-skills.training.complete', {})
      })
      const completeButton = complete.dom as HTMLButtonElement
      completeButton.dataset.mmoommBlocked = String(!ready)
      completeButton.disabled = busy || !ready
      createButton(actions, pilotSkillsText('cancelTraining', locale), () => {
        void mutate('mmoomm.pilot-skills.training.cancel', {})
      })
      active.append(actions)
      training.append(active)
    } else {
      const empty = element(document, 'p')
      empty.textContent = pilotSkillsText('noActiveTraining', locale)
      training.append(empty)
    }

    skills.replaceChildren()
    for (const skill of snapshot.skills) {
      const card = element(document, 'article', 'mmoomm-browser-ui__pilot-skill')
      const title = element(document, 'h4')
      title.textContent = local(skill.name, locale)
      const description = element(document, 'p')
      description.textContent = local(skill.description, locale)
      const level = element(document, 'p')
      level.textContent = pilotSkillsText('level', locale) + ' ' + skill.level + '/' + skill.maxLevel
      card.append(title, description, level)

      const prerequisites = element(document, 'div', 'mmoomm-browser-ui__pilot-skill-prerequisites')
      const prerequisiteHeading = element(document, 'h5')
      prerequisiteHeading.textContent = pilotSkillsText('prerequisites', locale)
      prerequisites.append(prerequisiteHeading)
      if (skill.prerequisites.length === 0) {
        const none = element(document, 'p')
        none.textContent = pilotSkillsText('noPrerequisites', locale)
        prerequisites.append(none)
      } else {
        const list = element(document, 'ul')
        for (const prerequisite of skill.prerequisites) {
          const entry = element(document, 'li')
          const label = prerequisite.met ? pilotSkillsText('prerequisiteMet', locale) : pilotSkillsText('prerequisiteNeeded', locale)
          entry.textContent =
            local(prerequisite.name, locale) + ' ' + prerequisite.currentLevel + '/' + prerequisite.requiredLevel + ' · ' + label
          list.append(entry)
        }
        prerequisites.append(list)
      }
      card.append(prerequisites)

      const bonus = element(document, 'p')
      const mining =
        skill.miningYieldBonusBpsPerLevel > 0
          ? pilotSkillsText('miningBonus', locale) +
            ' +' +
            formatPercent(skill.miningYieldBonusBpsPerLevel, locale) +
            ' ' +
            pilotSkillsText('perLevel', locale)
          : ''
      const production =
        skill.productionSpeedBonusBpsPerLevel > 0
          ? pilotSkillsText('productionBonus', locale) +
            ' +' +
            formatPercent(skill.productionSpeedBonusBpsPerLevel, locale) +
            ' ' +
            pilotSkillsText('perLevel', locale)
          : ''
      bonus.textContent = [mining, production].filter(Boolean).join(' · ')
      if (bonus.textContent) card.append(bonus)

      if (skill.level >= skill.maxLevel) {
        const maxed = element(document, 'p')
        maxed.textContent = pilotSkillsText('maxLevel', locale)
        card.append(maxed)
      } else {
        const canTrain = skill.prerequisites.every((prerequisite) => prerequisite.met)
        const button = createButton(card, pilotSkillsText('startTraining', locale), () => {
          if (!currentSnapshot || currentSnapshot.training || !canTrain) return
          void mutate('mmoomm.pilot-skills.training.start', { skillCode: skill.skillCode })
        })
        const dom = button.dom as HTMLButtonElement
        dom.dataset.mmoommBlocked = String(Boolean(snapshot.training) || !canTrain)
        dom.disabled = busy || Boolean(snapshot.training) || !canTrain
        if (!canTrain) dom.title = pilotSkillsText('prerequisiteMissing', locale)
      }
      skills.append(card)
    }
  }

  const loadSnapshot = async (announce: boolean, fromMutation = false): Promise<void> => {
    if (disposed || (busy && !fromMutation)) return
    setBusy(true)
    status.textContent = pilotSkillsText('loading', locale)
    try {
      const operationId = client.createOperationId()
      if (!UUID_V7.test(operationId)) throw new Error('INVALID_OPERATION_ID')
      const response = await client.execute({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.pilot-skills.snapshot',
        payload: {}
      })
      const snapshot = unwrapSnapshot(response)
      if (!snapshot) throw new Error('INVALID_SNAPSHOT')
      if (disposed) return
      pendingMutation = null
      requiresRefresh = false
      render(snapshot)
      status.textContent = announce ? pilotSkillsText('ready', locale) : ''
    } catch {
      if (!disposed) status.textContent = pilotSkillsText('unavailable', locale)
    } finally {
      if (!disposed) setBusy(false)
    }
  }

  const mutate = async (commandName: PendingMutation['commandName'], payload: Record<string, unknown>): Promise<void> => {
    if (disposed || busy || requiresRefresh || !currentSnapshot) return
    let command = pendingMutation
    if (!command) {
      const operationId = client.createOperationId()
      if (!UUID_V7.test(operationId)) {
        status.textContent = pilotSkillsText('unavailable', locale)
        return
      }
      command = { operationId, commandName, payload }
      pendingMutation = command
    } else if (command.commandName !== commandName || JSON.stringify(command.payload) !== JSON.stringify(payload)) {
      return
    }

    setBusy(true)
    status.textContent = pilotSkillsText('working', locale)
    try {
      const response = await client.execute({
        contractVersion: 1,
        operationId: command.operationId,
        scope: 'runtime',
        commandName: command.commandName,
        payload: command.payload
      } as MmoommPilotSkillRuntimeCommand)
      if (isRecord(response) && response.status === 'failed') {
        const code = readErrorCode(response)
        pendingMutation = null
        requiresRefresh = true
        status.textContent = pilotSkillsText(errorCopyKey(code), locale)
        return
      }
      pendingMutation = null
      requiresRefresh = true
      const result = isRecord(response) && isRecord(response.result) ? response.result : response
      const outcome =
        isRecord(result) && result.kind === 'training-started'
          ? pilotSkillsText('trainingStarted', locale)
          : isRecord(result) && result.kind === 'training-completed'
          ? pilotSkillsText('trainingCompleted', locale)
          : isRecord(result) && result.kind === 'training-cancelled'
          ? pilotSkillsText('trainingCancelled', locale)
          : pilotSkillsText('operationUnconfirmed', locale)
      await loadSnapshot(false, true)
      if (!disposed && currentSnapshot) status.textContent = outcome
    } catch (error) {
      if (!disposed) {
        requiresRefresh = true
        status.textContent = pendingMutation
          ? pilotSkillsText('operationUnconfirmed', locale)
          : pilotSkillsText(errorCopyKey(readErrorCode(error)), locale)
      }
    } finally {
      if (!disposed) setBusy(false)
    }
  }

  refresh.on('click', () => void loadSnapshot(true))
  void loadSnapshot(false)

  return {
    dispose(): void {
      if (disposed) return
      disposed = true
      destroyControls()
      refresh.destroy()
      root.remove()
    }
  }
}
