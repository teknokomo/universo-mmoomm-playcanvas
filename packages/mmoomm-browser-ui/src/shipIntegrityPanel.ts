import { Button } from '@playcanvas/pcui'
import type { MmoommBrowserUiLocale } from './localization.js'
import { shipIntegrityText, type ShipIntegrityCopyKey } from './shipIntegrityCopy.js'

type LocalizedText = Readonly<{ en: string; ru: string }>

export type MmoommShipIntegritySnapshot = Readonly<{
  shipName: string
  systemName: LocalizedText
  revision: number
  serverNowMs: number
  integrity: number
  maxIntegrity: number
  defenseRating: number
  disabled: boolean
  assetRetained: true
  hazard: Readonly<{
    name: LocalizedText
    description: LocalizedText
    damagePerActivation: number
    cooldownMs: number
    lastActivatedAtMs: number | null
  }>
  repair: Readonly<{
    available: boolean
    name: LocalizedText
    description: LocalizedText
    stationName: LocalizedText | null
    maximumRestorableIntegrity: number
    materials: readonly Readonly<{
      name: LocalizedText
      costPerIntegrity: number
      availableQuantity: number
    }>[]
  }>
  history: readonly (
    | Readonly<{
        kind: 'damage'
        occurredAtMs: number
        integrityBefore: number
        integrityAfter: number
        damageApplied: number
      }>
    | Readonly<{
        kind: 'repair'
        occurredAtMs: number
        integrityBefore: number
        integrityAfter: number
        materials: readonly Readonly<{ name: LocalizedText; quantity: number }>[]
      }>
  )[]
}>

export type MmoommShipIntegrityRuntimeCommand = Readonly<{
  contractVersion: 1
  operationId: string
  scope: 'runtime'
  commandName: 'mmoomm.ship-integrity.snapshot' | 'mmoomm.ship-integrity.trigger-hazard' | 'mmoomm.ship-integrity.repair'
  payload: Readonly<Record<string, unknown>>
}>

export interface MmoommShipIntegrityPanelClient {
  execute(command: MmoommShipIntegrityRuntimeCommand): Promise<unknown>
  createOperationId(): string
  dispose?(): void
}

export interface MmoommShipIntegrityPanelHandle {
  refresh(): Promise<void>
  dispose(): void
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isCount = (value: unknown, maximum = Number.MAX_SAFE_INTEGER): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= maximum

const isLocalizedText = (value: unknown): value is LocalizedText =>
  isRecord(value) &&
  Object.keys(value).length === 2 &&
  typeof value.en === 'string' &&
  value.en.trim().length > 0 &&
  value.en.length <= 120 &&
  typeof value.ru === 'string' &&
  value.ru.trim().length > 0 &&
  value.ru.length <= 120

const isHistoryEntry = (value: unknown): value is MmoommShipIntegritySnapshot['history'][number] => {
  if (
    !isRecord(value) ||
    !isCount(value.occurredAtMs) ||
    !isCount(value.integrityBefore, 100_000) ||
    !isCount(value.integrityAfter, 100_000)
  ) {
    return false
  }
  if (value.kind === 'damage') {
    return isCount(value.damageApplied, 100_000) && value.damageApplied > 0
  }
  return (
    value.kind === 'repair' &&
    Array.isArray(value.materials) &&
    value.materials.length <= 32 &&
    value.materials.every(
      (material) =>
        isRecord(material) && isLocalizedText(material.name) && isCount(material.quantity, 1_000_000_000) && material.quantity > 0
    )
  )
}

const isSnapshot = (value: unknown): value is MmoommShipIntegritySnapshot => {
  if (
    !isRecord(value) ||
    typeof value.shipName !== 'string' ||
    value.shipName.trim().length < 1 ||
    value.shipName.length > 120 ||
    !isLocalizedText(value.systemName) ||
    !isCount(value.revision) ||
    !isCount(value.serverNowMs) ||
    !isCount(value.integrity, 100_000) ||
    !isCount(value.maxIntegrity, 100_000) ||
    value.maxIntegrity < 1 ||
    value.integrity > value.maxIntegrity ||
    !isCount(value.defenseRating, 10_000) ||
    typeof value.disabled !== 'boolean' ||
    value.disabled !== (value.integrity === 0) ||
    value.assetRetained !== true ||
    !isRecord(value.hazard) ||
    !isLocalizedText(value.hazard.name) ||
    !isLocalizedText(value.hazard.description) ||
    !isCount(value.hazard.damagePerActivation, 10_000) ||
    value.hazard.damagePerActivation < 1 ||
    !isCount(value.hazard.cooldownMs, 86_400_000) ||
    value.hazard.cooldownMs < 1 ||
    (value.hazard.lastActivatedAtMs !== null && !isCount(value.hazard.lastActivatedAtMs)) ||
    !isRecord(value.repair) ||
    typeof value.repair.available !== 'boolean' ||
    !isLocalizedText(value.repair.name) ||
    !isLocalizedText(value.repair.description) ||
    (value.repair.stationName !== null && !isLocalizedText(value.repair.stationName)) ||
    !isCount(value.repair.maximumRestorableIntegrity, 100_000) ||
    !Array.isArray(value.repair.materials) ||
    value.repair.materials.length < 1 ||
    value.repair.materials.length > 32 ||
    !value.repair.materials.every(
      (material) =>
        isRecord(material) &&
        isLocalizedText(material.name) &&
        isCount(material.costPerIntegrity, 1_000_000_000) &&
        material.costPerIntegrity > 0 &&
        isCount(material.availableQuantity, 1_000_000_000)
    ) ||
    !Array.isArray(value.history) ||
    value.history.length > 128 ||
    !value.history.every(isHistoryEntry)
  )
    return false

  return true
}

const unwrapResult = (value: unknown): Record<string, unknown> | null => {
  const candidate = isRecord(value) && isRecord(value.result) ? value.result : value
  return isRecord(candidate) ? candidate : null
}

const unwrapSnapshot = (value: unknown): MmoommShipIntegritySnapshot | null => {
  const result = unwrapResult(value)
  if (!result) return null
  const candidate = result.kind === 'snapshot' && 'snapshot' in result ? result.snapshot : result
  return isSnapshot(candidate) ? candidate : null
}

const readErrorCode = (value: unknown): string | null => {
  if (value instanceof Error && /^[A-Z][A-Z0-9_]{0,95}$/u.test(value.message)) return value.message
  if (!isRecord(value)) return null
  if (typeof value.code === 'string') return value.code
  if (isRecord(value.error) && typeof value.error.code === 'string') return value.error.code
  return null
}

const errorCopyKey = (code: string | null): ShipIntegrityCopyKey => {
  switch (code) {
    case 'REVISION_CONFLICT':
    case 'STALE_REVISION':
      return 'revisionConflict'
    case 'HAZARD_COOLDOWN':
      return 'hazardCooldown'
    case 'HAZARD_UNAVAILABLE':
    case 'SHIP_DISABLED':
      return 'hazardUnavailable'
    case 'REPAIR_SERVICE_UNAVAILABLE':
    case 'INVALID_REPAIR_CONTEXT':
    case 'STATION_REPAIR_NOT_AUTHORIZED':
      return 'repairUnavailable'
    case 'INSUFFICIENT_REPAIR_RESOURCES':
      return 'insufficientMaterials'
    case 'UNAUTHORIZED':
    case 'OWNER_MISMATCH':
      return 'unauthorized'
    default:
      return 'genericError'
  }
}

const element = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

const local = (value: LocalizedText, locale: MmoommBrowserUiLocale): string => value[locale]

const formatNumber = (value: number, locale: MmoommBrowserUiLocale): string =>
  new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US').format(value)

const formatDate = (value: number, locale: MmoommBrowserUiLocale): string => {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return shipIntegrityText('unknownTime', locale)
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(date)
}

const toDateTimeValue = (value: number): string => {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : ''
}

const formatDuration = (milliseconds: number, locale: MmoommBrowserUiLocale): string => {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1_000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return locale === 'ru' ? `${minutes} мин ${seconds} с` : `${minutes}m ${seconds}s`
}

const interpolate = (template: string, values: Readonly<Record<string, string>>): string =>
  template.replace(/\{([a-z]+)\}/giu, (_match, key: string) => values[key] ?? '')

const repairablePoints = (snapshot: MmoommShipIntegritySnapshot): number => {
  if (!snapshot.repair.available || snapshot.repair.stationName === null) return 0
  let points = Math.min(snapshot.maxIntegrity - snapshot.integrity, snapshot.repair.maximumRestorableIntegrity)
  for (const material of snapshot.repair.materials) {
    points = Math.min(points, Math.floor(material.availableQuantity / material.costPerIntegrity))
  }
  return Math.max(0, Math.floor(points))
}

const cooldownRemaining = (snapshot: MmoommShipIntegritySnapshot): number => {
  const last = snapshot.hazard.lastActivatedAtMs
  if (last === null) return 0
  return Math.max(0, snapshot.hazard.cooldownMs - (snapshot.serverNowMs - last))
}

export const createMmoommShipIntegrityPanel = (options: {
  container: HTMLElement
  client: MmoommShipIntegrityPanelClient
  locale: MmoommBrowserUiLocale
}): MmoommShipIntegrityPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = element(document, 'section', 'mmoomm-browser-ui__ship-integrity mmoomm-browser-ui__pilot-skills')
  root.dataset.mmoommShipIntegrity = ''
  root.setAttribute('aria-label', shipIntegrityText('title', locale))

  const toolbar = element(document, 'div', 'mmoomm-browser-ui__ship-integrity-toolbar mmoomm-browser-ui__pilot-skills-toolbar')
  const heading = element(document, 'h3')
  heading.textContent = shipIntegrityText('title', locale)
  const refresh = new Button({ text: shipIntegrityText('refresh', locale) })
  const refreshButton = refresh.dom as HTMLButtonElement
  refreshButton.type = 'button'
  refreshButton.dataset.mmoommShipIntegrityAction = 'refresh'
  toolbar.append(heading, refreshButton)

  const status = element(document, 'p', 'mmoomm-browser-ui__ship-integrity-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  status.textContent = shipIntegrityText('loading', locale)

  const shipName = element(document, 'h4')
  const systemName = element(document, 'p')
  const integrityPanel = element(document, 'section', 'mmoomm-browser-ui__pilot-skill')
  const integrityHeading = element(document, 'h4')
  integrityHeading.textContent = shipIntegrityText('integrity', locale)
  const integrityProgress = element(document, 'progress')
  integrityProgress.max = 1
  integrityProgress.value = 0
  integrityProgress.setAttribute('aria-label', shipIntegrityText('integrity', locale))
  const integrityValue = element(document, 'p')
  const shipState = element(document, 'p')
  const defenseRating = element(document, 'p')
  integrityPanel.append(integrityHeading, integrityProgress, integrityValue, shipState, defenseRating)

  const hazardPanel = element(document, 'section', 'mmoomm-browser-ui__pilot-skill')
  const hazardHeading = element(document, 'h4')
  hazardHeading.textContent = shipIntegrityText('hazardHeading', locale)
  const hazardName = element(document, 'p')
  const hazardDescription = element(document, 'p')
  const hazardDamage = element(document, 'p')
  const hazardWarning = element(document, 'p')
  hazardWarning.textContent = shipIntegrityText('hazardWarning', locale)
  const hazardAvailability = element(document, 'p')
  const hazardButton = new Button({ text: shipIntegrityText('runHazard', locale) })
  const hazardButtonElement = hazardButton.dom as HTMLButtonElement
  hazardButtonElement.type = 'button'
  hazardButtonElement.dataset.mmoommShipIntegrityAction = 'trigger-hazard'
  hazardPanel.append(hazardHeading, hazardName, hazardDescription, hazardDamage, hazardWarning, hazardAvailability, hazardButtonElement)

  const repairPanel = element(document, 'section', 'mmoomm-browser-ui__pilot-skill')
  const repairHeading = element(document, 'h4')
  repairHeading.textContent = shipIntegrityText('repairHeading', locale)
  const repairName = element(document, 'p')
  const repairDescription = element(document, 'p')
  const repairStation = element(document, 'p')
  const repairAvailability = element(document, 'p')
  const repairMaximum = element(document, 'p')
  const repairCostsHeading = element(document, 'h5')
  repairCostsHeading.textContent = shipIntegrityText('materialCosts', locale)
  const repairCostsSection = element(document, 'div', 'mmoomm-browser-ui__pilot-skill-prerequisites')
  const repairCosts = element(document, 'ul')
  repairCostsSection.append(repairCosts)
  const repairButton = new Button({ text: shipIntegrityText('repairAction', locale) })
  const repairButtonElement = repairButton.dom as HTMLButtonElement
  repairButtonElement.type = 'button'
  repairButtonElement.dataset.mmoommShipIntegrityAction = 'repair'
  repairPanel.append(
    repairHeading,
    repairName,
    repairDescription,
    repairStation,
    repairAvailability,
    repairMaximum,
    repairCostsHeading,
    repairCostsSection,
    repairButtonElement
  )

  const historyPanel = element(document, 'section', 'mmoomm-browser-ui__pilot-skills-training')
  const historyHeading = element(document, 'h4')
  historyHeading.textContent = shipIntegrityText('history', locale)
  const historySection = element(document, 'div', 'mmoomm-browser-ui__pilot-skill-prerequisites')
  const historyList = element(document, 'ul')
  historySection.append(historyList)
  historyPanel.append(historyHeading, historySection)

  root.append(toolbar, status, shipName, systemName, integrityPanel, hazardPanel, repairPanel, historyPanel)
  container.append(root)

  let disposed = false
  let busy = false
  let requiresRefresh = false
  let queuedRefresh = false
  const queuedRefreshWaiters: Array<(refreshed: boolean) => void> = []
  let currentSnapshot: MmoommShipIntegritySnapshot | null = null

  const setStatus = (key: ShipIntegrityCopyKey, isError = false): void => {
    status.textContent = shipIntegrityText(key, locale)
    status.setAttribute('role', isError ? 'alert' : 'status')
  }

  const updateActionState = (): void => {
    refreshButton.disabled = busy
    const snapshot = currentSnapshot
    const hazardReady = snapshot !== null && !snapshot.disabled && cooldownRemaining(snapshot) === 0
    hazardButtonElement.disabled = busy || requiresRefresh || !hazardReady
    const points = snapshot ? repairablePoints(snapshot) : 0
    repairButtonElement.disabled = busy || requiresRefresh || points < 1
  }

  const setBusy = (value: boolean): void => {
    busy = value
    updateActionState()
  }

  const flushQueuedRefresh = (): void => {
    if (disposed || busy || !queuedRefresh) return
    queuedRefresh = false
    const waiters = queuedRefreshWaiters.splice(0)
    queueMicrotask(() => {
      if (disposed) {
        for (const resolve of waiters) resolve(false)
        return
      }
      void loadSnapshot(true).then((refreshed) => {
        for (const resolve of waiters) resolve(refreshed)
      })
    })
  }

  const render = (snapshot: MmoommShipIntegritySnapshot): void => {
    currentSnapshot = snapshot
    shipName.textContent = `${shipIntegrityText('ship', locale)}: ${snapshot.shipName}`
    systemName.textContent = `${shipIntegrityText('system', locale)}: ${local(snapshot.systemName, locale)}`
    integrityProgress.max = snapshot.maxIntegrity
    integrityProgress.value = snapshot.integrity
    integrityProgress.setAttribute('aria-valuenow', String(snapshot.integrity))
    integrityProgress.setAttribute('aria-valuemin', '0')
    integrityProgress.setAttribute('aria-valuemax', String(snapshot.maxIntegrity))
    integrityValue.textContent = `${shipIntegrityText('integrity', locale)}: ${formatNumber(snapshot.integrity, locale)} / ${formatNumber(
      snapshot.maxIntegrity,
      locale
    )}`
    shipState.textContent = shipIntegrityText(snapshot.disabled ? 'disabled' : 'operational', locale)
    defenseRating.textContent = `${shipIntegrityText('defenseRating', locale)}: ${formatNumber(snapshot.defenseRating, locale)}`

    hazardName.textContent = local(snapshot.hazard.name, locale)
    hazardDescription.textContent = local(snapshot.hazard.description, locale)
    hazardDamage.textContent = `${shipIntegrityText('damagePerActivation', locale)}: ${formatNumber(
      snapshot.hazard.damagePerActivation,
      locale
    )}`
    const remaining = cooldownRemaining(snapshot)
    hazardAvailability.textContent = snapshot.disabled
      ? shipIntegrityText('hazardUnavailable', locale)
      : remaining > 0
      ? interpolate(shipIntegrityText('hazardCooldownRemaining', locale), { time: formatDuration(remaining, locale) })
      : shipIntegrityText('hazardReady', locale)

    repairName.textContent = local(snapshot.repair.name, locale)
    repairDescription.textContent = local(snapshot.repair.description, locale)
    repairStation.textContent = snapshot.repair.stationName
      ? `${shipIntegrityText('repairStation', locale)}: ${local(snapshot.repair.stationName, locale)}`
      : shipIntegrityText('noRepairStation', locale)
    const points = repairablePoints(snapshot)
    repairAvailability.textContent =
      snapshot.integrity === snapshot.maxIntegrity
        ? shipIntegrityText('alreadyAtMaximum', locale)
        : snapshot.repair.available && snapshot.repair.stationName !== null && points > 0
        ? shipIntegrityText('repairAvailable', locale)
        : snapshot.repair.stationName === null
        ? shipIntegrityText('repairUnavailable', locale)
        : shipIntegrityText('repairNeedsMaterials', locale)
    repairMaximum.textContent = `${shipIntegrityText('repairMaximum', locale)}: ${formatNumber(points, locale)} ${shipIntegrityText(
      'integrityPoints',
      locale
    )}`
    repairCosts.replaceChildren()
    for (const material of snapshot.repair.materials) {
      const entry = element(document, 'li')
      entry.textContent = interpolate(shipIntegrityText('materialCostLine', locale), {
        name: local(material.name, locale),
        perPoint: formatNumber(material.costPerIntegrity, locale),
        available: formatNumber(material.availableQuantity, locale),
        total: formatNumber(material.costPerIntegrity * points, locale)
      })
      repairCosts.append(entry)
    }

    historyList.replaceChildren()
    const recentHistory = snapshot.history.slice(-10).reverse()
    if (recentHistory.length === 0) {
      const empty = element(document, 'li')
      empty.textContent = shipIntegrityText('noHistory', locale)
      historyList.append(empty)
    } else {
      for (const entry of recentHistory) {
        const row = element(document, 'li')
        const change = element(document, 'span')
        change.textContent =
          entry.kind === 'damage'
            ? interpolate(shipIntegrityText('historyDamage', locale), {
                amount: formatNumber(entry.damageApplied, locale),
                before: formatNumber(entry.integrityBefore, locale),
                after: formatNumber(entry.integrityAfter, locale)
              })
            : interpolate(shipIntegrityText('historyRepair', locale), {
                before: formatNumber(entry.integrityBefore, locale),
                after: formatNumber(entry.integrityAfter, locale)
              })
        const occurredAt = element(document, 'time')
        occurredAt.dateTime = toDateTimeValue(entry.occurredAtMs)
        occurredAt.textContent = formatDate(entry.occurredAtMs, locale)
        row.append(change, occurredAt)
        if (entry.kind === 'repair' && entry.materials.length > 0) {
          const costs = element(document, 'span')
          const items = entry.materials
            .map((material) => `${local(material.name, locale)} × ${formatNumber(material.quantity, locale)}`)
            .join(', ')
          costs.textContent = interpolate(shipIntegrityText('historyMaterials', locale), { items })
          row.append(costs)
        }
        historyList.append(row)
      }
    }
    updateActionState()
  }

  const loadSnapshot = async (announce: boolean, fromMutation = false): Promise<boolean> => {
    if (disposed) return false
    if (busy && !fromMutation) {
      queuedRefresh = true
      return new Promise<boolean>((resolve) => queuedRefreshWaiters.push(resolve))
    }
    setBusy(true)
    if (announce) setStatus('loading')
    try {
      const operationId = client.createOperationId()
      if (!UUID_V7.test(operationId)) throw new Error('INVALID_OPERATION_ID')
      const response = await client.execute({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.ship-integrity.snapshot',
        payload: {}
      })
      const snapshot = unwrapSnapshot(response)
      if (!snapshot) throw new Error('INVALID_SNAPSHOT')
      if (disposed) return false
      requiresRefresh = false
      render(snapshot)
      if (announce) setStatus('ready')
      else if (!fromMutation) status.textContent = ''
      return true
    } catch {
      if (!disposed) setStatus('unavailable', true)
      return false
    } finally {
      if (!disposed) {
        setBusy(false)
        if (!fromMutation) flushQueuedRefresh()
      }
    }
  }

  const mutate = async (kind: 'hazard' | 'repair'): Promise<void> => {
    const snapshot = currentSnapshot
    if (disposed || busy || requiresRefresh || !snapshot) return
    if (kind === 'hazard' && (snapshot.disabled || cooldownRemaining(snapshot) > 0)) return
    const integrityPoints = kind === 'repair' ? repairablePoints(snapshot) : 0
    if (kind === 'repair' && integrityPoints < 1) return

    let operationId: string
    try {
      operationId = client.createOperationId()
    } catch {
      setStatus('unavailable', true)
      return
    }
    if (!UUID_V7.test(operationId)) {
      setStatus('unavailable', true)
      return
    }

    setBusy(true)
    setStatus(kind === 'hazard' ? 'workingHazard' : 'workingRepair')
    let outcome: ShipIntegrityCopyKey = 'operationUnconfirmed'
    try {
      const response = await client.execute({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: kind === 'hazard' ? 'mmoomm.ship-integrity.trigger-hazard' : 'mmoomm.ship-integrity.repair',
        payload: kind === 'hazard' ? { expectedRevision: snapshot.revision } : { expectedRevision: snapshot.revision, integrityPoints }
      })
      const result = unwrapResult(response)
      if (result?.status === 'failed') {
        outcome = errorCopyKey(readErrorCode(result))
      } else if (result?.kind === (kind === 'hazard' ? 'hazard-triggered' : 'repaired')) {
        outcome = kind === 'hazard' ? 'hazardTriggered' : 'repaired'
      }
    } catch (error) {
      const code = readErrorCode(error)
      const mappedError = errorCopyKey(code)
      outcome = mappedError === 'genericError' ? 'operationUnconfirmed' : mappedError
    }

    if (disposed) return
    requiresRefresh = true
    const refreshed = await loadSnapshot(false, true)
    if (disposed) return
    if (!refreshed && (outcome === 'hazardTriggered' || outcome === 'repaired')) outcome = 'operationUnconfirmed'
    const isError = outcome !== 'hazardTriggered' && outcome !== 'repaired'
    setStatus(outcome, isError)
    setBusy(false)
    flushQueuedRefresh()
  }

  refresh.on('click', () => void loadSnapshot(true))
  hazardButton.on('click', () => void mutate('hazard'))
  repairButton.on('click', () => void mutate('repair'))
  void loadSnapshot(false)

  return {
    async refresh(): Promise<void> {
      await loadSnapshot(true)
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      queuedRefresh = false
      for (const resolve of queuedRefreshWaiters.splice(0)) resolve(false)
      refresh.destroy()
      hazardButton.destroy()
      repairButton.destroy()
      root.remove()
    }
  }
}
