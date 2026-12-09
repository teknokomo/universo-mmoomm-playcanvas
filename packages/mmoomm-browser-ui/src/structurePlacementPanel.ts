import { Button } from '@playcanvas/pcui'
import type { MmoommStructurePlacementRuntimeCommand, MmoommStructurePlacementSnapshot } from '@teknokomo/mmoomm-contracts'
import type { MmoommBrowserUiLocale } from './localization.js'
import { structurePlacementText, type StructurePlacementCopyKey } from './structurePlacementCopy.js'

export interface MmoommStructurePlacementPanelClient {
  execute(command: MmoommStructurePlacementRuntimeCommand): Promise<unknown>
  createOperationId(): string
}

export interface MmoommStructurePlacementPanelHandle {
  refresh(): void
  dispose(): void
}

export interface MmoommStructurePlacementPanelOptions {
  container: HTMLElement
  client: MmoommStructurePlacementPanelClient
  locale: MmoommBrowserUiLocale
  onSnapshot?(snapshot: MmoommStructurePlacementSnapshot): void
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const CODE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u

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

const isPosition = (value: unknown): value is Readonly<{ x: number; y: number; z: number }> =>
  isRecord(value) &&
  hasExactKeys(value, ['x', 'y', 'z']) &&
  [value.x, value.y, value.z].every((coordinate) => Number.isSafeInteger(coordinate) && Math.abs(coordinate as number) <= 1_000_000_000)

const isSnapshot = (value: unknown): value is MmoommStructurePlacementSnapshot => {
  if (
    !isRecord(value) ||
    !isCount(value.revision) ||
    !isCount(value.serverNowMs) ||
    !isLocalized(value.worldName) ||
    !Array.isArray(value.blueprints) ||
    value.blueprints.length > 64 ||
    !Array.isArray(value.placements) ||
    value.placements.length > 500
  )
    return false

  if (
    !value.blueprints.every(
      (blueprint) =>
        isRecord(blueprint) &&
        CODE.test(String(blueprint.blueprintCode)) &&
        isLocalized(blueprint.name) &&
        isLocalized(blueprint.description) &&
        typeof blueprint.availableAtCurrentPosition === 'boolean' &&
        Array.isArray(blueprint.costs) &&
        blueprint.costs.length > 0 &&
        blueprint.costs.length <= 32 &&
        blueprint.costs.every(
          (cost) =>
            isRecord(cost) &&
            isLocalized(cost.itemName) &&
            isCount(cost.requiredQuantity) &&
            cost.requiredQuantity > 0 &&
            isCount(cost.availableQuantity)
        )
    )
  )
    return false

  return value.placements.every(
    (placement) =>
      isRecord(placement) &&
      UUID_V7.test(String(placement.placementId)) &&
      CODE.test(String(placement.blueprintCode)) &&
      CODE.test(String(placement.zoneCode)) &&
      isPosition(placement.position) &&
      isCount(placement.collisionRadiusMm) &&
      placement.collisionRadiusMm > 0 &&
      placement.collisionRadiusMm <= 1_000_000 &&
      isLocalized(placement.name) &&
      isCount(placement.placedAtMs)
  )
}

const unwrapSnapshot = (value: unknown): MmoommStructurePlacementSnapshot | null => {
  const envelope = isRecord(value) && isRecord(value.result) ? value.result : value
  if (!isRecord(envelope)) return null
  const candidate = envelope.kind === 'snapshot' && 'snapshot' in envelope ? envelope.snapshot : envelope
  return isSnapshot(candidate) ? candidate : null
}

const isPlacedResponse = (value: unknown, operationId: string): boolean => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['contractVersion', 'operationId', 'status', 'result']) ||
    value.contractVersion !== 1 ||
    value.operationId !== operationId ||
    value.status !== 'completed' ||
    !isRecord(value.result)
  )
    return false
  const result = value.result
  return (
    hasExactKeys(result, ['kind', 'revision', 'replayed']) &&
    result.kind === 'placed' &&
    isCount(result.revision) &&
    result.revision > 0 &&
    typeof result.replayed === 'boolean'
  )
}

const readErrorCode = (value: unknown): string | null => {
  if (!isRecord(value)) return null
  if (typeof value.code === 'string') return value.code
  if (isRecord(value.error) && typeof value.error.code === 'string') return value.error.code
  return null
}

const errorCopyKey = (code: string | null): StructurePlacementCopyKey => {
  switch (code) {
    case 'ZONE_NOT_ALLOWED':
      return 'zoneUnavailable'
    case 'PLACEMENT_COLLISION':
    case 'DUPLICATE_PLACEMENT':
      return 'collision'
    case 'INSUFFICIENT_STOCK':
      return 'insufficientStock'
    case 'UNAUTHORIZED':
    case 'OWNER_MISMATCH':
      return 'accessDenied'
    case 'REVISION_CONFLICT':
      return 'stateChanged'
    case 'STRUCTURE_LIMIT_REACHED':
      return 'structureLimit'
    default:
      return 'genericError'
  }
}

const local = (value: Readonly<{ en: string; ru: string }>, locale: MmoommBrowserUiLocale): string => value[locale]
const element = <T extends keyof HTMLElementTagNameMap>(document: Document, tag: T, className?: string): HTMLElementTagNameMap[T] => {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}
const formatNumber = (value: number, locale: MmoommBrowserUiLocale): string =>
  new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US').format(value)

export const createMmoommStructurePlacementPanel = (options: MmoommStructurePlacementPanelOptions): MmoommStructurePlacementPanelHandle => {
  const { container, client, locale } = options
  const document = container.ownerDocument
  const root = element(document, 'section', 'mmoomm-browser-ui__structure-placement')
  root.dataset.mmoommStructurePlacement = ''
  root.setAttribute('aria-label', structurePlacementText('title', locale))
  const toolbar = element(document, 'div', 'mmoomm-browser-ui__structure-placement-toolbar')
  const heading = element(document, 'h3')
  heading.textContent = structurePlacementText('title', locale)
  const refresh = new Button({ text: structurePlacementText('refresh', locale) })
  const refreshButton = refresh.dom as HTMLButtonElement
  refreshButton.type = 'button'
  toolbar.append(heading, refreshButton)
  const status = element(document, 'p')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  const world = element(document, 'p')
  const blueprintsHeading = element(document, 'h4')
  blueprintsHeading.textContent = structurePlacementText('availableBlueprints', locale)
  const blueprints = element(document, 'div', 'mmoomm-browser-ui__structure-blueprints')
  const placementsHeading = element(document, 'h4')
  placementsHeading.textContent = structurePlacementText('currentPlacements', locale)
  const placements = element(document, 'ul', 'mmoomm-browser-ui__structure-placements')
  root.append(toolbar, status, world, blueprintsHeading, blueprints, placementsHeading, placements)
  container.append(root)

  let disposed = false
  let busy = false
  let requiresRefresh = false
  let refreshQueued = false
  const controls: Button[] = [refresh]
  let currentSnapshot: MmoommStructurePlacementSnapshot | null = null
  const destroyControls = (): void => {
    for (const control of controls.splice(1)) control.destroy()
  }
  const setBusy = (value: boolean): void => {
    busy = value
    for (const control of controls) (control.dom as HTMLButtonElement).disabled = value || requiresRefresh
    refreshButton.disabled = value
  }
  const createButton = (parent: HTMLElement, label: string, action: () => void): Button => {
    const button = new Button({ text: label })
    const dom = button.dom as HTMLButtonElement
    dom.type = 'button'
    dom.disabled = busy || requiresRefresh
    parent.append(dom)
    button.on('click', action)
    controls.push(button)
    return button
  }

  const render = (snapshot: MmoommStructurePlacementSnapshot): void => {
    currentSnapshot = snapshot
    destroyControls()
    world.textContent = structurePlacementText('world', locale) + ': ' + local(snapshot.worldName, locale)
    blueprints.replaceChildren()
    if (snapshot.blueprints.length === 0) {
      const empty = element(document, 'p')
      empty.textContent = structurePlacementText('noBlueprints', locale)
      blueprints.append(empty)
    }
    for (const blueprint of snapshot.blueprints) {
      const card = element(document, 'article', 'mmoomm-browser-ui__structure-blueprint')
      const name = element(document, 'h5')
      name.textContent = local(blueprint.name, locale)
      const description = element(document, 'p')
      description.textContent = local(blueprint.description, locale)
      const costsHeading = element(document, 'p')
      costsHeading.textContent = structurePlacementText('cost', locale)
      const costs = element(document, 'ul')
      for (const cost of blueprint.costs) {
        const item = element(document, 'li')
        item.textContent =
          local(cost.itemName, locale) +
          ': ' +
          formatNumber(cost.requiredQuantity, locale) +
          ' · ' +
          structurePlacementText('stock', locale) +
          ' ' +
          formatNumber(cost.availableQuantity, locale)
        costs.append(item)
      }
      card.append(name, description, costsHeading, costs)
      const enoughStock = blueprint.costs.every((cost) => cost.availableQuantity >= cost.requiredQuantity)
      if (blueprint.availableAtCurrentPosition && enoughStock) {
        createButton(card, structurePlacementText('place', locale), () => {
          if (!requiresRefresh && currentSnapshot) void place(blueprint.blueprintCode)
        })
      } else {
        const unavailable = element(document, 'p')
        unavailable.textContent = enoughStock
          ? structurePlacementText('unavailableAtPosition', locale)
          : structurePlacementText('insufficientStock', locale)
        card.append(unavailable)
      }
      blueprints.append(card)
    }

    placements.replaceChildren()
    if (snapshot.placements.length === 0) {
      const empty = element(document, 'li')
      empty.textContent = structurePlacementText('noPlacements', locale)
      placements.append(empty)
    } else {
      for (const placement of snapshot.placements) {
        const entry = element(document, 'li')
        entry.textContent = local(placement.name, locale)
        placements.append(entry)
      }
    }
  }

  const loadSnapshot = async (announce: boolean, fromMutation = false): Promise<boolean> => {
    if (disposed) return false
    if (busy && !fromMutation) {
      refreshQueued = true
      return false
    }
    if (!fromMutation) setBusy(true)
    status.textContent = structurePlacementText('loading', locale)
    try {
      const operationId = client.createOperationId()
      if (!UUID_V7.test(operationId)) throw new Error('INVALID_OPERATION_ID')
      const response = await client.execute({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.structure-placement.snapshot',
        payload: {}
      })
      const snapshot = unwrapSnapshot(response)
      if (!snapshot) throw new Error('INVALID_SNAPSHOT')
      if (disposed) return false
      requiresRefresh = false
      render(snapshot)
      options.onSnapshot?.(snapshot)
      status.textContent = announce ? structurePlacementText('ready', locale) : ''
      return true
    } catch {
      if (!disposed) {
        requiresRefresh = true
        status.textContent = structurePlacementText('unavailable', locale)
      }
      return false
    } finally {
      if (!disposed && !fromMutation) {
        setBusy(false)
        flushQueuedRefresh()
      }
    }
  }

  const flushQueuedRefresh = (): void => {
    if (disposed || busy || !refreshQueued) return
    refreshQueued = false
    void loadSnapshot(false)
  }

  const place = async (blueprintCode: string): Promise<void> => {
    if (disposed || busy || requiresRefresh || !currentSnapshot || !CODE.test(blueprintCode)) return
    setBusy(true)
    status.textContent = structurePlacementText('working', locale)
    let operationId = ''
    try {
      operationId = client.createOperationId()
      if (!UUID_V7.test(operationId)) throw new Error('INVALID_OPERATION_ID')
      const response = await client.execute({
        contractVersion: 1,
        operationId,
        scope: 'runtime',
        commandName: 'mmoomm.structure-placement.place',
        payload: { blueprintCode }
      })
      if (isRecord(response) && response.status === 'failed') {
        requiresRefresh = true
        const message = structurePlacementText(errorCopyKey(readErrorCode(response)), locale)
        const refreshed = await loadSnapshot(false, true)
        if (!disposed) status.textContent = refreshed ? message : structurePlacementText('unavailable', locale)
        return
      }
      requiresRefresh = true
      const refreshed = await loadSnapshot(false, true)
      if (!disposed) {
        status.textContent = refreshed
          ? isPlacedResponse(response, operationId)
            ? structurePlacementText('placed', locale)
            : structurePlacementText('operationUnconfirmed', locale)
          : structurePlacementText('unavailable', locale)
      }
    } catch (error) {
      if (!disposed) {
        requiresRefresh = true
        const message = readErrorCode(error)
          ? structurePlacementText(errorCopyKey(readErrorCode(error)), locale)
          : structurePlacementText('operationUnconfirmed', locale)
        const refreshed = await loadSnapshot(false, true)
        if (!disposed) status.textContent = refreshed ? message : structurePlacementText('unavailable', locale)
      }
    } finally {
      if (!disposed) {
        setBusy(false)
        flushQueuedRefresh()
      }
    }
  }

  refresh.on('click', () => void loadSnapshot(true))
  void loadSnapshot(false)

  return {
    refresh(): void {
      void loadSnapshot(false)
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      refreshQueued = false
      destroyControls()
      refresh.destroy()
      root.remove()
    }
  }
}
