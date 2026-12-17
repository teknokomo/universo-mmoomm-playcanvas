import type { PlayCanvasWidgetRealtimeStatus, PlayCanvasWidgetText } from '@teknokomo/platformo-react-contracts/playcanvas/host'

const CONTROL_LEASE_RENEW_BEFORE_MS = 5_000
const CONTROL_LEASE_RETRY_MS = 1_000
const CONTROL_LEASE_HOST_ACK_TIMEOUT_MS = 10_000
const MAX_BUFFERED_CONTROL_LEASE_HOST_ACKS = 128
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

/** The movement credential exposed by an active server-issued lease. */
export type ControlCredential = Readonly<{ controllerId: string; fencingToken: number }>

type ActiveControlLease = ControlCredential & Readonly<{ shipId: string; leaseExpiresAtMs: number }>
type ControlLeaseCommand = 'mmoomm.control.acquire' | 'mmoomm.control.renew' | 'mmoomm.control.revoke'
type ControlLeaseStatus = 'idle' | 'acquiring' | 'active' | 'renewing' | 'releasing' | 'error'

interface ControlLeaseCommandRequest {
  contractVersion: 1
  operationId: string
  scope: 'runtime'
  commandName: ControlLeaseCommand
  payload: Record<string, unknown>
}

interface WidgetControlLeaseManagerOptions {
  widgetId?: string
  canAcquireFromContext(): boolean
  isControlSessionAvailable(): boolean
  isDisposed(): boolean
  createUuidV7(): string
  requestCommand(request: ControlLeaseCommandRequest, widgetId: string): Promise<unknown>
  publish(): void
}

interface ControlLeaseMessageContext {
  realtimeStatus: PlayCanvasWidgetRealtimeStatus
  localShipAssigned: boolean
}

export interface WidgetControlLeaseManager {
  canAcquire(): boolean
  getControlCredential(): ControlCredential | null
  getStatusMessage(context: ControlLeaseMessageContext): PlayCanvasWidgetText
  hasError(): boolean
  hasUnexpiredLease(): boolean
  isReleaseRequested(): boolean
  acquire(): void
  release(): void
  clearAfterServerRevocation(): void
  clearTimers(): void
}

/** Build an English and Russian text value for a control-lease action. */
export const controlLeaseText = (key: string, en: string, ru: string): PlayCanvasWidgetText => ({
  key,
  defaultValue: en,
  localized: { en, ru }
})

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

interface ControlLeaseHostAcknowledgement {
  operationId: string
  shipId: string
  fencingToken: number
}

interface ControlLeaseHostAcknowledgementWaiter {
  expected: Pick<ControlLeaseHostAcknowledgement, 'shipId' | 'fencingToken'>
  resolve(): void
  reject(error: Error): void
  timeout: ReturnType<typeof setTimeout>
}

const controlLeaseHostAcknowledgementWaiters = new Map<string, ControlLeaseHostAcknowledgementWaiter>()
const bufferedControlLeaseHostAcknowledgements = new Map<string, ControlLeaseHostAcknowledgement>()
const cancelledControlLeaseHostAcknowledgementOperationIds = new Set<string>()

const parseControlLeaseHostAcknowledgement = (value: unknown): ControlLeaseHostAcknowledgement | null => {
  if (!isRecord(value)) return null
  const { operationId, shipId, fencingToken } = value
  if (
    typeof operationId !== 'string' ||
    !UUID_V7_PATTERN.test(operationId) ||
    typeof shipId !== 'string' ||
    !UUID_V7_PATTERN.test(shipId) ||
    typeof fencingToken !== 'number' ||
    !Number.isSafeInteger(fencingToken) ||
    fencingToken < 1
  ) {
    return null
  }
  return { operationId, shipId, fencingToken }
}

const matchesControlLeaseHostAcknowledgement = (
  acknowledgement: ControlLeaseHostAcknowledgement,
  expected: Pick<ControlLeaseHostAcknowledgement, 'shipId' | 'fencingToken'>
): boolean => acknowledgement.shipId === expected.shipId && acknowledgement.fencingToken === expected.fencingToken

const cancelControlLeaseHostEventWait = (operationId: string): void => {
  const waiter = controlLeaseHostAcknowledgementWaiters.get(operationId)
  if (!waiter) return
  clearTimeout(waiter.timeout)
  controlLeaseHostAcknowledgementWaiters.delete(operationId)
  waiter.reject(new Error('Realtime room confirmation was cancelled.'))
}

/** Resolve a pending lease request only after its authoritative room event was applied. */
export const acknowledgeMmoommControlLeaseHostEvent = (value: unknown): void => {
  const acknowledgement = parseControlLeaseHostAcknowledgement(value)
  if (!acknowledgement) return
  if (cancelledControlLeaseHostAcknowledgementOperationIds.has(acknowledgement.operationId)) return

  const waiter = controlLeaseHostAcknowledgementWaiters.get(acknowledgement.operationId)
  if (waiter) {
    if (!matchesControlLeaseHostAcknowledgement(acknowledgement, waiter.expected)) return
    clearTimeout(waiter.timeout)
    controlLeaseHostAcknowledgementWaiters.delete(acknowledgement.operationId)
    waiter.resolve()
    return
  }

  if (bufferedControlLeaseHostAcknowledgements.size >= MAX_BUFFERED_CONTROL_LEASE_HOST_ACKS) {
    const oldestOperationId = bufferedControlLeaseHostAcknowledgements.keys().next().value
    if (oldestOperationId) bufferedControlLeaseHostAcknowledgements.delete(oldestOperationId)
  }
  bufferedControlLeaseHostAcknowledgements.set(acknowledgement.operationId, acknowledgement)
}

const waitForControlLeaseHostEvent = (
  operationId: string,
  expected: Pick<ControlLeaseHostAcknowledgement, 'shipId' | 'fencingToken'>
): Promise<void> => {
  const buffered = bufferedControlLeaseHostAcknowledgements.get(operationId)
  if (buffered) {
    bufferedControlLeaseHostAcknowledgements.delete(operationId)
    if (matchesControlLeaseHostAcknowledgement(buffered, expected)) return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      controlLeaseHostAcknowledgementWaiters.delete(operationId)
      reject(new Error('Realtime room did not confirm the ship control lease.'))
    }, CONTROL_LEASE_HOST_ACK_TIMEOUT_MS)
    controlLeaseHostAcknowledgementWaiters.set(operationId, { expected, resolve, reject, timeout })
  })
}

const parseControlLeaseResponse = (
  value: unknown,
  operationId: string,
  command: ControlLeaseCommand,
  expected: { controllerId: string; shipId?: string; fencingToken?: number }
): ActiveControlLease | null => {
  if (!isRecord(value) || value.contractVersion !== 1 || value.operationId !== operationId || value.status !== 'completed') {
    return null
  }
  if (!isRecord(value.result)) return null

  const result = value.result
  const shipId = result.shipId
  const controllerId = result.controllerId
  const fencingToken = result.fencingToken
  const leaseExpiresAtMs = result.leaseExpiresAtMs
  if (typeof shipId !== 'string' || !UUID_V7_PATTERN.test(shipId) || (expected.shipId && shipId !== expected.shipId)) return null
  if (typeof fencingToken !== 'number' || !Number.isSafeInteger(fencingToken) || fencingToken < 0) return null
  if (expected.fencingToken !== undefined && fencingToken !== expected.fencingToken) return null

  if (command === 'mmoomm.control.revoke') {
    if ((controllerId !== null && controllerId !== undefined) || (leaseExpiresAtMs !== null && leaseExpiresAtMs !== undefined)) {
      return null
    }
    return { shipId, controllerId: expected.controllerId, fencingToken, leaseExpiresAtMs: 0 }
  }

  if (
    controllerId !== expected.controllerId ||
    fencingToken < 1 ||
    typeof leaseExpiresAtMs !== 'number' ||
    !Number.isSafeInteger(leaseExpiresAtMs) ||
    leaseExpiresAtMs <= Date.now()
  ) {
    return null
  }
  return { shipId, controllerId, fencingToken, leaseExpiresAtMs }
}

/** Own the widget's server-issued control lease lifecycle and visible state. */
export const createWidgetControlLeaseManager = (options: WidgetControlLeaseManagerOptions): WidgetControlLeaseManager => {
  let controlLease: ActiveControlLease | null = null
  let controlLeaseRoomApplied = false
  let controlLeaseStatus: ControlLeaseStatus = 'idle'
  let controlLeaseError: PlayCanvasWidgetText | null = null
  let controlLeaseReleaseRequested = false
  let controlLeaseQueue: Promise<void> = Promise.resolve()
  let controlLeaseRenewTimer: ReturnType<typeof setTimeout> | null = null
  let controlLeaseExpiryTimer: ReturnType<typeof setTimeout> | null = null
  let pendingHostAcknowledgementOperationId: string | null = null
  let controlLeaseGeneration = 0

  const hasUnexpiredLease = (): boolean => Boolean(controlLease && controlLease.leaseExpiresAtMs > Date.now())

  const clearTimers = (): void => {
    if (controlLeaseRenewTimer) clearTimeout(controlLeaseRenewTimer)
    if (controlLeaseExpiryTimer) clearTimeout(controlLeaseExpiryTimer)
    controlLeaseRenewTimer = null
    controlLeaseExpiryTimer = null
  }

  const setCredential = (lease: ActiveControlLease | null, roomApplied = false): void => {
    controlLease = lease
    controlLeaseRoomApplied = lease !== null && roomApplied
    clearTimers()
  }

  const getControlCredential = (): ControlCredential | null => {
    if (
      !options.isControlSessionAvailable() ||
      controlLeaseReleaseRequested ||
      !controlLeaseRoomApplied ||
      !hasUnexpiredLease() ||
      !controlLease
    ) {
      return null
    }
    return { controllerId: controlLease.controllerId, fencingToken: controlLease.fencingToken }
  }

  const canAcquire = (): boolean =>
    !options.isDisposed() &&
    options.canAcquireFromContext() &&
    !controlLeaseReleaseRequested &&
    !hasUnexpiredLease() &&
    controlLeaseStatus !== 'acquiring' &&
    controlLeaseStatus !== 'renewing' &&
    controlLeaseStatus !== 'releasing'

  const isDocumentHidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden'

  const enqueueCommand = (command: () => Promise<void>): Promise<void> => {
    const pending = controlLeaseQueue.then(command, command)
    controlLeaseQueue = pending.catch(() => undefined)
    return pending
  }

  const waitForHostApply = (
    operationId: string,
    expected: Pick<ControlLeaseHostAcknowledgement, 'shipId' | 'fencingToken'>
  ): Promise<void> => {
    pendingHostAcknowledgementOperationId = operationId
    return waitForControlLeaseHostEvent(operationId, expected).finally(() => {
      if (pendingHostAcknowledgementOperationId === operationId) pendingHostAcknowledgementOperationId = null
    })
  }

  const cancelPendingHostApply = (): void => {
    const operationId = pendingHostAcknowledgementOperationId
    if (!operationId) return
    pendingHostAcknowledgementOperationId = null
    bufferedControlLeaseHostAcknowledgements.delete(operationId)
    cancelledControlLeaseHostAcknowledgementOperationIds.add(operationId)
    if (cancelledControlLeaseHostAcknowledgementOperationIds.size > MAX_BUFFERED_CONTROL_LEASE_HOST_ACKS) {
      const oldestOperationId = cancelledControlLeaseHostAcknowledgementOperationIds.values().next().value
      if (oldestOperationId) cancelledControlLeaseHostAcknowledgementOperationIds.delete(oldestOperationId)
    }
    cancelControlLeaseHostEventWait(operationId)
  }

  const expireLease = (expectedLease: ActiveControlLease): void => {
    if (controlLease !== expectedLease || expectedLease.leaseExpiresAtMs > Date.now()) return
    setCredential(null)
    controlLeaseError = controlLeaseText(
      'playcanvasCanvas.control.expired',
      'Ship control expired. Take control again to continue.',
      'Срок управления кораблём истёк. Возьмите управление снова.'
    )
    if (controlLeaseStatus !== 'acquiring' && controlLeaseStatus !== 'renewing' && controlLeaseStatus !== 'releasing') {
      controlLeaseStatus = 'error'
    }
    options.publish()
  }

  const renewLease = (expectedLease: ActiveControlLease): void => {
    if (options.isDisposed() || controlLeaseReleaseRequested || controlLease !== expectedLease) return
    const generation = controlLeaseGeneration
    if (expectedLease.leaseExpiresAtMs <= Date.now()) {
      expireLease(expectedLease)
      return
    }
    controlLeaseStatus = 'renewing'
    options.publish()
    void enqueueCommand(async () => {
      if (generation !== controlLeaseGeneration || options.isDisposed() || controlLeaseReleaseRequested || controlLease !== expectedLease) {
        return
      }
      try {
        const widgetId = options.widgetId
        if (!widgetId) throw new Error('Runtime widget is unavailable.')
        const operationId = options.createUuidV7()
        if (!UUID_V7_PATTERN.test(operationId)) throw new Error('Operation ID generation failed.')
        const raw = await options.requestCommand(
          {
            contractVersion: 1,
            operationId,
            scope: 'runtime',
            commandName: 'mmoomm.control.renew',
            payload: {
              shipId: expectedLease.shipId,
              controllerId: expectedLease.controllerId,
              fencingToken: expectedLease.fencingToken
            }
          },
          widgetId
        )
        if (generation !== controlLeaseGeneration) return
        const renewedLease = parseControlLeaseResponse(raw, operationId, 'mmoomm.control.renew', {
          controllerId: expectedLease.controllerId,
          shipId: expectedLease.shipId,
          fencingToken: expectedLease.fencingToken
        })
        if (!renewedLease) throw new Error('Control lease renewal response validation failed.')
        if (controlLeaseReleaseRequested || options.isDisposed() || isDocumentHidden()) {
          if (isDocumentHidden() && !controlLeaseReleaseRequested) release()
          return
        }
        await waitForHostApply(operationId, renewedLease)
        if (generation !== controlLeaseGeneration || controlLeaseReleaseRequested || options.isDisposed()) return
        setCredential(renewedLease, true)
        controlLeaseStatus = 'active'
        controlLeaseError = null
        scheduleRenewal(renewedLease)
        options.publish()
      } catch {
        if (generation !== controlLeaseGeneration) return
        if (controlLeaseReleaseRequested) return
        if (controlLease === expectedLease && expectedLease.leaseExpiresAtMs > Date.now()) {
          controlLeaseStatus = 'error'
          controlLeaseError = controlLeaseText(
            'playcanvasCanvas.control.renewFailed',
            'Ship control could not be renewed. Movement stops when the lease expires.',
            'Не удалось продлить управление кораблём. Движение остановится после истечения срока.'
          )
          scheduleRenewal(expectedLease, Math.min(CONTROL_LEASE_RETRY_MS, expectedLease.leaseExpiresAtMs - Date.now()))
        } else {
          setCredential(null)
          controlLeaseStatus = 'error'
          controlLeaseError = controlLeaseText(
            'playcanvasCanvas.control.expired',
            'Ship control expired. Take control again to continue.',
            'Срок управления кораблём истёк. Возьмите управление снова.'
          )
        }
        options.publish()
      }
    })
  }

  const scheduleRenewal = (lease: ActiveControlLease, retryDelayMs?: number): void => {
    clearTimers()
    const remainingMs = lease.leaseExpiresAtMs - Date.now()
    if (remainingMs <= 0) {
      expireLease(lease)
      return
    }
    const renewDelayMs = retryDelayMs ?? Math.max(0, remainingMs - CONTROL_LEASE_RENEW_BEFORE_MS)
    controlLeaseRenewTimer = setTimeout(() => renewLease(lease), renewDelayMs)
    controlLeaseExpiryTimer = setTimeout(() => expireLease(lease), remainingMs)
  }

  const scheduleExpiry = (lease: ActiveControlLease): void => {
    clearTimers()
    const remainingMs = lease.leaseExpiresAtMs - Date.now()
    if (remainingMs <= 0) {
      expireLease(lease)
      return
    }
    controlLeaseExpiryTimer = setTimeout(() => expireLease(lease), remainingMs)
  }

  const acquire = (): void => {
    if (!canAcquire()) return
    const generation = controlLeaseGeneration
    if (controlLease && controlLease.leaseExpiresAtMs <= Date.now()) setCredential(null)
    controlLeaseStatus = 'acquiring'
    controlLeaseError = null
    options.publish()
    void enqueueCommand(async () => {
      let acquiredLease: ActiveControlLease | null = null
      try {
        if (generation !== controlLeaseGeneration || controlLeaseReleaseRequested || options.isDisposed()) return
        const widgetId = options.widgetId
        if (!widgetId) throw new Error('Runtime widget is unavailable.')
        const controllerId = options.createUuidV7()
        if (!UUID_V7_PATTERN.test(controllerId)) throw new Error('Control credential generation failed.')
        const operationId = options.createUuidV7()
        if (!UUID_V7_PATTERN.test(operationId)) throw new Error('Operation ID generation failed.')
        const raw = await options.requestCommand(
          {
            contractVersion: 1,
            operationId,
            scope: 'runtime',
            commandName: 'mmoomm.control.acquire',
            payload: { controllerId }
          },
          widgetId
        )
        if (generation !== controlLeaseGeneration) return
        const lease = parseControlLeaseResponse(raw, operationId, 'mmoomm.control.acquire', { controllerId })
        if (!lease) throw new Error('Control lease response validation failed.')
        acquiredLease = lease
        setCredential(lease)
        if (!options.isDisposed()) options.publish()
        if (controlLeaseReleaseRequested || options.isDisposed() || isDocumentHidden()) {
          if (isDocumentHidden() && !controlLeaseReleaseRequested) release()
          return
        }
        await waitForHostApply(operationId, lease)
        if (generation !== controlLeaseGeneration || controlLeaseReleaseRequested || options.isDisposed() || controlLease !== lease) return
        controlLeaseRoomApplied = true
        controlLeaseStatus = 'active'
        controlLeaseError = null
        scheduleRenewal(lease)
        options.publish()
      } catch {
        if (generation !== controlLeaseGeneration) return
        if (controlLeaseReleaseRequested || options.isDisposed()) return
        if (acquiredLease && controlLease === acquiredLease && !controlLeaseRoomApplied) {
          controlLeaseStatus = 'error'
          controlLeaseError = controlLeaseText(
            'playcanvasCanvas.control.roomSyncFailed',
            'Ship control was granted but the live room did not confirm it. Release control and try again.',
            'Управление кораблём выдано, но игровая комната его не подтвердила. Освободите управление и попробуйте снова.'
          )
          scheduleExpiry(acquiredLease)
          options.publish()
          return
        }
        setCredential(null)
        controlLeaseStatus = 'error'
        controlLeaseError = controlLeaseText(
          'playcanvasCanvas.control.acquireFailed',
          'Could not acquire ship control. Try again.',
          'Не удалось получить управление кораблём. Попробуйте ещё раз.'
        )
        options.publish()
      }
    })
  }

  const release = (): void => {
    if (controlLeaseReleaseRequested || (!controlLease && controlLeaseStatus !== 'acquiring' && controlLeaseStatus !== 'renewing')) {
      return
    }
    const generation = controlLeaseGeneration
    controlLeaseReleaseRequested = true
    cancelPendingHostApply()
    clearTimers()
    controlLeaseError = null
    controlLeaseStatus = 'releasing'
    options.publish()
    void enqueueCommand(async () => {
      if (generation !== controlLeaseGeneration) return
      const lease = controlLease
      if (!lease) {
        controlLeaseReleaseRequested = false
        controlLeaseStatus = 'idle'
        if (!options.isDisposed()) options.publish()
        return
      }
      let releaseFailed = false
      try {
        const widgetId = options.widgetId
        if (!widgetId) throw new Error('Runtime widget is unavailable.')
        const operationId = options.createUuidV7()
        if (!UUID_V7_PATTERN.test(operationId)) throw new Error('Operation ID generation failed.')
        const raw = await options.requestCommand(
          {
            contractVersion: 1,
            operationId,
            scope: 'runtime',
            commandName: 'mmoomm.control.revoke',
            payload: {
              shipId: lease.shipId,
              controllerId: lease.controllerId,
              fencingToken: lease.fencingToken
            }
          },
          widgetId
        )
        if (generation !== controlLeaseGeneration) return
        if (
          !parseControlLeaseResponse(raw, operationId, 'mmoomm.control.revoke', {
            controllerId: lease.controllerId,
            shipId: lease.shipId,
            fencingToken: lease.fencingToken
          })
        ) {
          throw new Error('Control lease release response validation failed.')
        }
      } catch {
        if (generation === controlLeaseGeneration) releaseFailed = true
      } finally {
        if (generation === controlLeaseGeneration) {
          setCredential(null)
          controlLeaseReleaseRequested = false
          controlLeaseStatus = releaseFailed ? 'error' : 'idle'
          controlLeaseError = releaseFailed
            ? controlLeaseText(
                'playcanvasCanvas.control.releaseFailed',
                'Ship control could not be released. It will expire automatically.',
                'Не удалось освободить управление кораблём. Оно завершится автоматически.'
              )
            : null
          if (!options.isDisposed()) options.publish()
        }
      }
    })
  }

  const clearAfterServerRevocation = (): void => {
    controlLeaseGeneration += 1
    controlLeaseQueue = Promise.resolve()
    cancelPendingHostApply()
    setCredential(null)
    controlLeaseReleaseRequested = false
    controlLeaseStatus = 'idle'
    controlLeaseError = null
    if (!options.isDisposed()) options.publish()
  }

  const getStatusMessage = (context: ControlLeaseMessageContext): PlayCanvasWidgetText =>
    controlLeaseError ??
    (controlLeaseStatus === 'acquiring'
      ? controlLeaseText('playcanvasCanvas.control.acquiring', 'Requesting ship control…', 'Запрашиваем управление кораблём…')
      : controlLeaseStatus === 'renewing'
      ? controlLeaseText('playcanvasCanvas.control.renewing', 'Renewing ship control…', 'Продлеваем управление кораблём…')
      : controlLeaseStatus === 'releasing'
      ? controlLeaseText('playcanvasCanvas.control.releasing', 'Releasing ship control…', 'Освобождаем управление кораблём…')
      : hasUnexpiredLease()
      ? controlLeaseText('playcanvasCanvas.control.active', 'Ship control is active', 'Управление кораблём активно')
      : context.realtimeStatus === 'unauthorized'
      ? controlLeaseText(
          'playcanvasCanvas.control.unauthorized',
          'Sign in to control your ship.',
          'Войдите в систему, чтобы управлять кораблём.'
        )
      : !context.localShipAssigned
      ? controlLeaseText('playcanvasCanvas.control.waitingForShip', 'Waiting for your ship…', 'Ожидаем ваш корабль…')
      : controlLeaseText(
          'playcanvasCanvas.control.required',
          'Take control to enable ship movement.',
          'Возьмите управление, чтобы включить движение корабля.'
        ))

  return {
    canAcquire,
    getControlCredential,
    getStatusMessage,
    hasError: () => Boolean(controlLeaseError) || controlLeaseStatus === 'error',
    hasUnexpiredLease,
    isReleaseRequested: () => controlLeaseReleaseRequested,
    acquire,
    release,
    clearAfterServerRevocation,
    clearTimers
  }
}
