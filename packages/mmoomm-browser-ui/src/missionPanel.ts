import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { localizeUiText } from './localization.js'
import type { RemoteFactoryCommand } from './remoteFactoryPanel.js'

export type MissionCommandName =
  | 'mmoomm.mission.list'
  | 'mmoomm.mission.accept'
  | 'mmoomm.mission.decline'
  | 'mmoomm.mission.refresh'
  | 'mmoomm.mission.claim'
  | 'mmoomm.mission.abandon'

export type MissionCommand = Readonly<{
  contractVersion: 1
  operationId: string
  scope: 'runtime'
  commandName: MissionCommandName
  payload: Record<string, unknown>
}>

export interface MmoommMissionPanelClient {
  execute(command: MissionCommand | RemoteFactoryCommand): Promise<unknown>
  createOperationId(): string
}

export interface MmoommMissionPanelHandle {
  dispose(): void
}

type LocalizedText = Readonly<{ en: string; ru: string }>
type MissionStatus = 'available' | 'accepted' | 'completed' | 'claimed' | 'declined' | 'abandoned'
type Mission = Readonly<{
  code: string
  title: LocalizedText
  description: LocalizedText
  status: MissionStatus
  progress: Readonly<{ current: number; target: number }>
  rewardCredits: number
  revision: number
}>
type MissionJournalEntry = Readonly<{
  missionCode: string
  eventType: 'accepted' | 'completed' | 'claimed' | 'declined' | 'abandoned'
  message: LocalizedText
  occurredAtMs: number
}>
type MissionBoard = Readonly<{ missions: readonly Mission[]; journal: readonly MissionJournalEntry[] }>
type MissionCopyKey = Extract<Parameters<typeof localizeUiText>[0], `mission${string}`>
type MissionNoticeKey =
  | 'missionAccepted'
  | 'missionDeclined'
  | 'missionAbandoned'
  | 'missionProgressUpdated'
  | 'missionRewardClaimed'
  | 'missionRewardNotReady'
type ActionControl = Readonly<{ instance: Button; element: HTMLButtonElement; listener: () => void }>

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const MISSION_CODE_PATTERN = /^[a-z0-9][a-z0-9._-]{0,127}$/u
const MAX_MISSIONS = 100
const MAX_JOURNAL_ENTRIES = 100
const MAX_PROGRESS = 1_000_000
const MAX_REWARD_CREDITS = 1_000_000

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const hasExactKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  return actual.length === expected.length && actual.every((key, index) => key === expected[index])
}

const isBoundedText = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= maxLength && value.trim().length > 0

const isLocalizedText = (value: unknown, maxLength: number): value is LocalizedText =>
  isRecord(value) && hasExactKeys(value, ['en', 'ru']) && isBoundedText(value.en, maxLength) && isBoundedText(value.ru, maxLength)

const isMissionStatus = (value: unknown): value is MissionStatus =>
  value === 'available' ||
  value === 'accepted' ||
  value === 'completed' ||
  value === 'claimed' ||
  value === 'declined' ||
  value === 'abandoned'

const isMissionCode = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 128 && MISSION_CODE_PATTERN.test(value)

const isMission = (value: unknown): value is Mission => {
  if (!isRecord(value) || !hasExactKeys(value, ['code', 'title', 'description', 'status', 'progress', 'rewardCredits', 'revision']))
    return false
  if (
    !isMissionCode(value.code) ||
    !isLocalizedText(value.title, 256) ||
    !isLocalizedText(value.description, 2000) ||
    !isMissionStatus(value.status)
  )
    return false
  if (!isRecord(value.progress) || !hasExactKeys(value.progress, ['current', 'target'])) return false
  const { current, target } = value.progress
  return (
    typeof current === 'number' &&
    Number.isFinite(current) &&
    current >= 0 &&
    typeof target === 'number' &&
    Number.isFinite(target) &&
    target > 0 &&
    target <= MAX_PROGRESS &&
    current <= target &&
    Number.isSafeInteger(value.rewardCredits) &&
    (value.rewardCredits as number) > 0 &&
    (value.rewardCredits as number) <= MAX_REWARD_CREDITS &&
    Number.isSafeInteger(value.revision) &&
    (value.revision as number) >= 0
  )
}

const isJournalEntry = (value: unknown): value is MissionJournalEntry =>
  isRecord(value) &&
  hasExactKeys(value, ['missionCode', 'eventType', 'message', 'occurredAtMs']) &&
  isMissionCode(value.missionCode) &&
  (value.eventType === 'accepted' ||
    value.eventType === 'completed' ||
    value.eventType === 'claimed' ||
    value.eventType === 'declined' ||
    value.eventType === 'abandoned') &&
  isLocalizedText(value.message, 2000) &&
  Number.isSafeInteger(value.occurredAtMs) &&
  (value.occurredAtMs as number) >= 0

const unwrapEnvelope = (value: unknown, operationId: string): unknown | null => {
  const envelope = isRecord(value) && hasExactKeys(value, ['response']) ? value.response : value
  if (
    !isRecord(envelope) ||
    !hasExactKeys(envelope, ['contractVersion', 'operationId', 'status', 'result']) ||
    envelope.contractVersion !== 1 ||
    envelope.operationId !== operationId ||
    envelope.status !== 'completed' ||
    !isRecord(envelope.result)
  )
    return null
  return envelope.result
}

const isMissionBoard = (value: unknown): value is MissionBoard => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['missions', 'journal']) ||
    !Array.isArray(value.missions) ||
    value.missions.length > MAX_MISSIONS ||
    !value.missions.every(isMission) ||
    !Array.isArray(value.journal) ||
    value.journal.length > MAX_JOURNAL_ENTRIES ||
    !value.journal.every(isJournalEntry)
  )
    return false
  const missionCodes = new Set(value.missions.map((mission) => (mission as Mission).code))
  if (missionCodes.size !== value.missions.length) return false
  return value.journal.every((entry) => missionCodes.has((entry as MissionJournalEntry).missionCode))
}

const localized = (value: LocalizedText, locale: MmoommBrowserUiLocale): string => value[locale].trim()

const statusCopyKey: Readonly<Record<MissionStatus, MissionCopyKey>> = {
  available: 'missionStatusAvailable',
  accepted: 'missionStatusAccepted',
  completed: 'missionStatusCompleted',
  claimed: 'missionStatusClaimed',
  declined: 'missionStatusDeclined',
  abandoned: 'missionStatusAbandoned'
}

const readMissionErrorCode = (error: unknown): string | null => {
  if (!isRecord(error)) return null
  const nested = isRecord(error.error) ? error.error.code : undefined
  const code = typeof error.code === 'string' ? error.code : nested
  return typeof code === 'string' && code.length <= 64 && /^RUNTIME_MISSION_[A-Z0-9_]+$/u.test(code) ? code : null
}

const createElement = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag)
  if (className) element.className = className
  return element
}

export const createMmoommMissionPanel = (options: {
  container: HTMLElement
  client: MmoommMissionPanelClient
  locale: MmoommBrowserUiLocale
}): MmoommMissionPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = createElement(document, 'section', 'mmoomm-browser-ui__mission-panel mmoomm-browser-ui__panel')
  root.dataset.mmoommMissions = ''
  root.setAttribute('aria-label', localizeUiText('missionTitle', locale))

  const toolbar = createElement(document, 'header', 'mmoomm-browser-ui__status-line')
  const title = createElement(document, 'h3', 'mmoomm-browser-ui__panel-title')
  title.textContent = localizeUiText('missionTitle', locale)
  const refreshControl = new Button({ text: localizeUiText('missionRefresh', locale) })
  const refreshButton = refreshControl.dom as HTMLButtonElement
  refreshButton.type = 'button'
  refreshButton.dataset.missionAction = 'board-refresh'
  toolbar.append(title, refreshButton)

  const status = createElement(document, 'p', 'mmoomm-browser-ui__status-message')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const missionList = createElement(document, 'div', 'mmoomm-browser-ui__panels-region')

  root.append(toolbar, status, missionList)
  container.append(root)

  let missions: readonly Mission[] = []
  let hasSnapshot = false
  let busy = false
  let disposed = false
  let requiresRefresh = false
  const pendingMutations = new Map<string, MissionCommand>()
  const actionControls: ActionControl[] = []

  const copy = (key: MissionCopyKey): string => localizeUiText(key, locale)
  const setStatus = (message: string, tone: 'default' | 'error' | 'success' = 'default'): void => {
    if (disposed) return
    status.textContent = message
    status.dataset.tone = tone
  }

  const nextOperationId = (): string => {
    const operationId = client.createOperationId()
    if (!UUID_V7_PATTERN.test(operationId)) throw new TypeError('Invalid runtime operation identifier')
    return operationId
  }

  const makeCommand = (commandName: MissionCommandName, payload: Record<string, unknown>): MissionCommand => ({
    contractVersion: 1,
    operationId: nextOperationId(),
    scope: 'runtime',
    commandName,
    payload
  })

  const executeCommand = async (command: MissionCommand): Promise<unknown> => {
    const result = unwrapEnvelope(await client.execute(command), command.operationId)
    if (!result) throw new TypeError('Invalid mission command response')
    return result
  }

  const clearActionControls = (): void => {
    for (const { instance, element, listener } of actionControls.splice(0)) {
      element.removeEventListener('click', listener)
      instance.destroy()
    }
  }

  const addAction = (parent: HTMLElement, key: MissionCopyKey, action: string, onClick: () => void): void => {
    const instance = new Button({ text: copy(key) })
    const element = instance.dom as HTMLButtonElement
    element.type = 'button'
    element.dataset.missionAction = action
    element.disabled = busy || requiresRefresh
    const listener = (): void => onClick()
    element.addEventListener('click', listener)
    actionControls.push({ instance, element, listener })
    parent.append(element)
  }

  const render = (): void => {
    if (disposed) return
    clearActionControls()
    missionList.replaceChildren()
    if (missions.length === 0 && hasSnapshot) {
      const empty = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      empty.textContent = copy('missionEmpty')
      missionList.append(empty)
      return
    }

    for (const mission of missions) {
      const card = createElement(document, 'article', 'mmoomm-browser-ui__mission-card mmoomm-browser-ui__panel')
      const heading = createElement(document, 'h4', 'mmoomm-browser-ui__section-title')
      heading.textContent = localized(mission.title, locale)
      const description = createElement(document, 'p', 'mmoomm-browser-ui__dialog-description')
      description.textContent = localized(mission.description, locale)
      const missionStatus = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      missionStatus.textContent = `${copy(statusCopyKey[mission.status])}`

      const progressLabel = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      const numberFormat = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 2 })
      const progressLabelText = `${copy('missionProgress')}: ${numberFormat.format(mission.progress.current)} / ${numberFormat.format(
        mission.progress.target
      )}`
      progressLabel.textContent = progressLabelText
      const progress = createElement(document, 'progress')
      progress.max = mission.progress.target
      progress.value = mission.progress.current
      progress.setAttribute('aria-label', progressLabelText)

      const reward = createElement(document, 'p', 'mmoomm-browser-ui__panel-summary')
      reward.textContent = `${copy('missionReward')}: ${numberFormat.format(mission.rewardCredits)}`
      const actions = createElement(document, 'div', 'mmoomm-browser-ui__choices')

      if (mission.status === 'available') {
        addAction(actions, 'missionAccept', 'accept', () => {
          void performMutation(mission.code, 'mmoomm.mission.accept')
        })
        addAction(actions, 'missionDecline', 'decline', () => {
          void performMutation(mission.code, 'mmoomm.mission.decline')
        })
      } else if (mission.status === 'accepted') {
        addAction(actions, 'missionRefreshProgress', 'refresh-progress', () => {
          void performMutation(mission.code, 'mmoomm.mission.refresh')
        })
        addAction(actions, 'missionAbandon', 'abandon', () => {
          void performMutation(mission.code, 'mmoomm.mission.abandon')
        })
      } else if (mission.status === 'completed') {
        addAction(actions, 'missionClaim', 'claim', () => {
          void performMutation(mission.code, 'mmoomm.mission.claim')
        })
      }

      card.append(heading, description, missionStatus, progressLabel, progress, reward, actions)
      missionList.append(card)
    }
  }

  const reconcilePendingMutations = (freshMissions: readonly Mission[]): void => {
    const currentByCode = new Map(freshMissions.map((mission) => [mission.code, mission]))
    for (const [missionCode, command] of pendingMutations) {
      const mission = currentByCode.get(missionCode)
      if (!mission || command.commandName === 'mmoomm.mission.refresh') {
        pendingMutations.delete(missionCode)
      } else if (command.commandName === 'mmoomm.mission.accept' && mission.status !== 'available') {
        pendingMutations.delete(missionCode)
      } else if (command.commandName === 'mmoomm.mission.decline' && mission.status !== 'available') {
        pendingMutations.delete(missionCode)
      } else if (command.commandName === 'mmoomm.mission.abandon' && mission.status !== 'accepted') {
        pendingMutations.delete(missionCode)
      } else if (command.commandName === 'mmoomm.mission.claim' && mission.status === 'claimed') {
        pendingMutations.delete(missionCode)
      }
    }
  }

  const load = async (): Promise<void> => {
    if (disposed || busy) return
    busy = true
    refreshButton.disabled = true
    setStatus(copy('missionLoading'))
    render()
    try {
      const result = await executeCommand(makeCommand('mmoomm.mission.list', {}))
      if (disposed || !isMissionBoard(result)) throw new TypeError('Invalid mission board response')
      reconcilePendingMutations(result.missions)
      missions = result.missions
      hasSnapshot = true
      requiresRefresh = false
      setStatus(copy('missionReady'), 'success')
    } catch {
      if (!disposed) {
        requiresRefresh = hasSnapshot
        setStatus(copy('missionUnavailable'), 'error')
      }
    } finally {
      busy = false
      if (!disposed) {
        refreshButton.disabled = false
        render()
      }
    }
  }

  const performMutation = async (missionCode: string, commandName: Exclude<MissionCommandName, 'mmoomm.mission.list'>): Promise<void> => {
    if (disposed || busy || requiresRefresh) return
    const mission = missions.find((candidate) => candidate.code === missionCode)
    if (!mission) return

    let command = pendingMutations.get(missionCode)
    if (command && command.commandName !== commandName) {
      setStatus(copy('missionResolvePending'), 'error')
      return
    }
    if (!command) {
      try {
        command = makeCommand(commandName, {
          missionCode,
          ...(commandName === 'mmoomm.mission.decline' || commandName === 'mmoomm.mission.abandon'
            ? { expectedRevision: mission.revision }
            : {})
        })
      } catch {
        setStatus(copy('missionUnavailable'), 'error')
        return
      }
      pendingMutations.set(missionCode, command)
    }

    busy = true
    refreshButton.disabled = true
    setStatus(copy('missionWorking'))
    render()
    try {
      const result = await executeCommand(command)
      if (disposed) return
      const outcome = parseMutationResult(result, commandName, missionCode)
      if (!outcome) throw new TypeError('Invalid mission mutation response')
      pendingMutations.delete(missionCode)
      missions = missions.map((candidate) => (candidate.code === missionCode ? outcome.mission : candidate))
      requiresRefresh = false
      setStatus(copy(outcome.notice), outcome.notice === 'missionRewardNotReady' ? 'default' : 'success')
    } catch (error) {
      if (disposed) return
      const errorCode = readMissionErrorCode(error)
      if (errorCode) {
        pendingMutations.delete(missionCode)
        requiresRefresh = true
        const errorKey =
          errorCode === 'RUNTIME_MISSION_NOT_FOUND'
            ? 'missionNotFoundError'
            : errorCode === 'RUNTIME_MISSION_NOT_ACCEPTED'
            ? 'missionNotAcceptedError'
            : errorCode === 'RUNTIME_MISSION_CONFLICT'
            ? 'missionRevisionConflict'
            : 'missionUnavailable'
        setStatus(copy(errorKey), 'error')
      } else {
        requiresRefresh = true
        setStatus(copy('missionOperationUnconfirmed'), 'error')
      }
    } finally {
      busy = false
      if (!disposed) {
        refreshButton.disabled = false
        render()
      }
    }
  }

  const refreshListener = (): void => {
    void load()
  }
  refreshButton.addEventListener('click', refreshListener)
  setStatus(copy('missionLoading'))
  void load()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      refreshButton.removeEventListener('click', refreshListener)
      clearActionControls()
      refreshControl.destroy()
      root.remove()
    }
  }
}

const parseMutationResult = (
  result: unknown,
  commandName: Exclude<MissionCommandName, 'mmoomm.mission.list'>,
  expectedMissionCode: string
): { mission: Mission; notice: MissionNoticeKey } | null => {
  if (!isRecord(result) || !isMission(result.mission) || result.mission.code !== expectedMissionCode) return null
  const mission = result.mission

  if (commandName === 'mmoomm.mission.accept') {
    if (hasExactKeys(result, ['mission', 'accepted']) && result.accepted === true && mission.status === 'accepted') {
      return { mission, notice: 'missionAccepted' }
    }
    if (hasExactKeys(result, ['mission', 'alreadyAccepted']) && result.alreadyAccepted === true && mission.status !== 'available') {
      return { mission, notice: 'missionAccepted' }
    }
    return null
  }

  if (commandName === 'mmoomm.mission.decline') {
    if (hasExactKeys(result, ['mission', 'declined']) && result.declined === true && mission.status === 'declined') {
      return { mission, notice: 'missionDeclined' }
    }
    return null
  }

  if (commandName === 'mmoomm.mission.abandon') {
    if (hasExactKeys(result, ['mission', 'abandoned']) && result.abandoned === true && mission.status === 'abandoned') {
      return { mission, notice: 'missionAbandoned' }
    }
    return null
  }

  if (commandName === 'mmoomm.mission.refresh') {
    if (!hasExactKeys(result, ['mission', 'refreshed']) || typeof result.refreshed !== 'boolean') return null
    if (result.refreshed && mission.status !== 'accepted' && mission.status !== 'completed') return null
    return { mission, notice: 'missionProgressUpdated' }
  }

  if (hasExactKeys(result, ['mission', 'alreadyClaimed']) && result.alreadyClaimed === true && mission.status === 'claimed') {
    return { mission, notice: 'missionRewardClaimed' }
  }
  if (
    hasExactKeys(result, ['mission', 'rewardReady', 'rewardCredits']) &&
    result.rewardReady === true &&
    mission.status === 'claimed' &&
    result.rewardCredits === mission.rewardCredits
  )
    return { mission, notice: 'missionRewardClaimed' }
  if (hasExactKeys(result, ['mission', 'rewardReady']) && result.rewardReady === false && mission.status === 'accepted') {
    return { mission, notice: 'missionRewardNotReady' }
  }
  return null
}
