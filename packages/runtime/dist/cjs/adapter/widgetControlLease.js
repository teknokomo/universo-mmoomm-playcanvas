"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWidgetControlLeaseManager = exports.acknowledgeMmoommControlLeaseHostEvent = exports.controlLeaseText = void 0;
const CONTROL_LEASE_RENEW_BEFORE_MS = 5_000;
const CONTROL_LEASE_RETRY_MS = 1_000;
const CONTROL_LEASE_HOST_ACK_TIMEOUT_MS = 10_000;
const MAX_BUFFERED_CONTROL_LEASE_HOST_ACKS = 128;
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
/** Build an English and Russian text value for a control-lease action. */
const controlLeaseText = (key, en, ru) => ({
    key,
    defaultValue: en,
    localized: { en, ru }
});
exports.controlLeaseText = controlLeaseText;
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const controlLeaseHostAcknowledgementWaiters = new Map();
const bufferedControlLeaseHostAcknowledgements = new Map();
const cancelledControlLeaseHostAcknowledgementOperationIds = new Set();
const parseControlLeaseHostAcknowledgement = (value) => {
    if (!isRecord(value))
        return null;
    const { operationId, shipId, fencingToken } = value;
    if (typeof operationId !== 'string' ||
        !UUID_V7_PATTERN.test(operationId) ||
        typeof shipId !== 'string' ||
        !UUID_V7_PATTERN.test(shipId) ||
        typeof fencingToken !== 'number' ||
        !Number.isSafeInteger(fencingToken) ||
        fencingToken < 1) {
        return null;
    }
    return { operationId, shipId, fencingToken };
};
const matchesControlLeaseHostAcknowledgement = (acknowledgement, expected) => acknowledgement.shipId === expected.shipId && acknowledgement.fencingToken === expected.fencingToken;
const cancelControlLeaseHostEventWait = (operationId) => {
    const waiter = controlLeaseHostAcknowledgementWaiters.get(operationId);
    if (!waiter)
        return;
    clearTimeout(waiter.timeout);
    controlLeaseHostAcknowledgementWaiters.delete(operationId);
    waiter.reject(new Error('Realtime room confirmation was cancelled.'));
};
/** Resolve a pending lease request only after its authoritative room event was applied. */
const acknowledgeMmoommControlLeaseHostEvent = (value) => {
    const acknowledgement = parseControlLeaseHostAcknowledgement(value);
    if (!acknowledgement)
        return;
    if (cancelledControlLeaseHostAcknowledgementOperationIds.has(acknowledgement.operationId))
        return;
    const waiter = controlLeaseHostAcknowledgementWaiters.get(acknowledgement.operationId);
    if (waiter) {
        if (!matchesControlLeaseHostAcknowledgement(acknowledgement, waiter.expected))
            return;
        clearTimeout(waiter.timeout);
        controlLeaseHostAcknowledgementWaiters.delete(acknowledgement.operationId);
        waiter.resolve();
        return;
    }
    if (bufferedControlLeaseHostAcknowledgements.size >= MAX_BUFFERED_CONTROL_LEASE_HOST_ACKS) {
        const oldestOperationId = bufferedControlLeaseHostAcknowledgements.keys().next().value;
        if (oldestOperationId)
            bufferedControlLeaseHostAcknowledgements.delete(oldestOperationId);
    }
    bufferedControlLeaseHostAcknowledgements.set(acknowledgement.operationId, acknowledgement);
};
exports.acknowledgeMmoommControlLeaseHostEvent = acknowledgeMmoommControlLeaseHostEvent;
const waitForControlLeaseHostEvent = (operationId, expected) => {
    const buffered = bufferedControlLeaseHostAcknowledgements.get(operationId);
    if (buffered) {
        bufferedControlLeaseHostAcknowledgements.delete(operationId);
        if (matchesControlLeaseHostAcknowledgement(buffered, expected))
            return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            controlLeaseHostAcknowledgementWaiters.delete(operationId);
            reject(new Error('Realtime room did not confirm the ship control lease.'));
        }, CONTROL_LEASE_HOST_ACK_TIMEOUT_MS);
        controlLeaseHostAcknowledgementWaiters.set(operationId, { expected, resolve, reject, timeout });
    });
};
const parseControlLeaseResponse = (value, operationId, command, expected) => {
    if (!isRecord(value) || value.contractVersion !== 1 || value.operationId !== operationId || value.status !== 'completed') {
        return null;
    }
    if (!isRecord(value.result))
        return null;
    const result = value.result;
    const shipId = result.shipId;
    const controllerId = result.controllerId;
    const fencingToken = result.fencingToken;
    const leaseExpiresAtMs = result.leaseExpiresAtMs;
    if (typeof shipId !== 'string' || !UUID_V7_PATTERN.test(shipId) || (expected.shipId && shipId !== expected.shipId))
        return null;
    if (typeof fencingToken !== 'number' || !Number.isSafeInteger(fencingToken) || fencingToken < 0)
        return null;
    if (expected.fencingToken !== undefined && fencingToken !== expected.fencingToken)
        return null;
    if (command === 'mmoomm.control.revoke') {
        if ((controllerId !== null && controllerId !== undefined) || (leaseExpiresAtMs !== null && leaseExpiresAtMs !== undefined)) {
            return null;
        }
        return { shipId, controllerId: expected.controllerId, fencingToken, leaseExpiresAtMs: 0 };
    }
    if (controllerId !== expected.controllerId ||
        fencingToken < 1 ||
        typeof leaseExpiresAtMs !== 'number' ||
        !Number.isSafeInteger(leaseExpiresAtMs) ||
        leaseExpiresAtMs <= Date.now()) {
        return null;
    }
    return { shipId, controllerId, fencingToken, leaseExpiresAtMs };
};
/** Own the widget's server-issued control lease lifecycle and visible state. */
const createWidgetControlLeaseManager = (options) => {
    let controlLease = null;
    let controlLeaseRoomApplied = false;
    let controlLeaseStatus = 'idle';
    let controlLeaseError = null;
    let controlLeaseReleaseRequested = false;
    let controlLeaseQueue = Promise.resolve();
    let controlLeaseRenewTimer = null;
    let controlLeaseExpiryTimer = null;
    let pendingHostAcknowledgementOperationId = null;
    let controlLeaseGeneration = 0;
    const hasUnexpiredLease = () => Boolean(controlLease && controlLease.leaseExpiresAtMs > Date.now());
    const clearTimers = () => {
        if (controlLeaseRenewTimer)
            clearTimeout(controlLeaseRenewTimer);
        if (controlLeaseExpiryTimer)
            clearTimeout(controlLeaseExpiryTimer);
        controlLeaseRenewTimer = null;
        controlLeaseExpiryTimer = null;
    };
    const setCredential = (lease, roomApplied = false) => {
        controlLease = lease;
        controlLeaseRoomApplied = lease !== null && roomApplied;
        clearTimers();
    };
    const getControlCredential = () => {
        if (!options.isControlSessionAvailable() ||
            controlLeaseReleaseRequested ||
            !controlLeaseRoomApplied ||
            !hasUnexpiredLease() ||
            !controlLease) {
            return null;
        }
        return { controllerId: controlLease.controllerId, fencingToken: controlLease.fencingToken };
    };
    const canAcquire = () => !options.isDisposed() &&
        options.canAcquireFromContext() &&
        !controlLeaseReleaseRequested &&
        !hasUnexpiredLease() &&
        controlLeaseStatus !== 'acquiring' &&
        controlLeaseStatus !== 'renewing' &&
        controlLeaseStatus !== 'releasing';
    const isDocumentHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const enqueueCommand = (command) => {
        const pending = controlLeaseQueue.then(command, command);
        controlLeaseQueue = pending.catch(() => undefined);
        return pending;
    };
    const waitForHostApply = (operationId, expected) => {
        pendingHostAcknowledgementOperationId = operationId;
        return waitForControlLeaseHostEvent(operationId, expected).finally(() => {
            if (pendingHostAcknowledgementOperationId === operationId)
                pendingHostAcknowledgementOperationId = null;
        });
    };
    const cancelPendingHostApply = () => {
        const operationId = pendingHostAcknowledgementOperationId;
        if (!operationId)
            return;
        pendingHostAcknowledgementOperationId = null;
        bufferedControlLeaseHostAcknowledgements.delete(operationId);
        cancelledControlLeaseHostAcknowledgementOperationIds.add(operationId);
        if (cancelledControlLeaseHostAcknowledgementOperationIds.size > MAX_BUFFERED_CONTROL_LEASE_HOST_ACKS) {
            const oldestOperationId = cancelledControlLeaseHostAcknowledgementOperationIds.values().next().value;
            if (oldestOperationId)
                cancelledControlLeaseHostAcknowledgementOperationIds.delete(oldestOperationId);
        }
        cancelControlLeaseHostEventWait(operationId);
    };
    const expireLease = (expectedLease) => {
        if (controlLease !== expectedLease || expectedLease.leaseExpiresAtMs > Date.now())
            return;
        setCredential(null);
        controlLeaseError = (0, exports.controlLeaseText)('playcanvasCanvas.control.expired', 'Ship control expired. Take control again to continue.', 'Срок управления кораблём истёк. Возьмите управление снова.');
        if (controlLeaseStatus !== 'acquiring' && controlLeaseStatus !== 'renewing' && controlLeaseStatus !== 'releasing') {
            controlLeaseStatus = 'error';
        }
        options.publish();
    };
    const renewLease = (expectedLease) => {
        if (options.isDisposed() || controlLeaseReleaseRequested || controlLease !== expectedLease)
            return;
        const generation = controlLeaseGeneration;
        if (expectedLease.leaseExpiresAtMs <= Date.now()) {
            expireLease(expectedLease);
            return;
        }
        controlLeaseStatus = 'renewing';
        options.publish();
        void enqueueCommand(async () => {
            if (generation !== controlLeaseGeneration || options.isDisposed() || controlLeaseReleaseRequested || controlLease !== expectedLease) {
                return;
            }
            try {
                const widgetId = options.widgetId;
                if (!widgetId)
                    throw new Error('Runtime widget is unavailable.');
                const operationId = options.createUuidV7();
                if (!UUID_V7_PATTERN.test(operationId))
                    throw new Error('Operation ID generation failed.');
                const raw = await options.requestCommand({
                    contractVersion: 1,
                    operationId,
                    scope: 'runtime',
                    commandName: 'mmoomm.control.renew',
                    payload: {
                        shipId: expectedLease.shipId,
                        controllerId: expectedLease.controllerId,
                        fencingToken: expectedLease.fencingToken
                    }
                }, widgetId);
                if (generation !== controlLeaseGeneration)
                    return;
                const renewedLease = parseControlLeaseResponse(raw, operationId, 'mmoomm.control.renew', {
                    controllerId: expectedLease.controllerId,
                    shipId: expectedLease.shipId,
                    fencingToken: expectedLease.fencingToken
                });
                if (!renewedLease)
                    throw new Error('Control lease renewal response validation failed.');
                if (controlLeaseReleaseRequested || options.isDisposed() || isDocumentHidden()) {
                    if (isDocumentHidden() && !controlLeaseReleaseRequested)
                        release();
                    return;
                }
                await waitForHostApply(operationId, renewedLease);
                if (generation !== controlLeaseGeneration || controlLeaseReleaseRequested || options.isDisposed())
                    return;
                setCredential(renewedLease, true);
                controlLeaseStatus = 'active';
                controlLeaseError = null;
                scheduleRenewal(renewedLease);
                options.publish();
            }
            catch {
                if (generation !== controlLeaseGeneration)
                    return;
                if (controlLeaseReleaseRequested)
                    return;
                if (controlLease === expectedLease && expectedLease.leaseExpiresAtMs > Date.now()) {
                    controlLeaseStatus = 'error';
                    controlLeaseError = (0, exports.controlLeaseText)('playcanvasCanvas.control.renewFailed', 'Ship control could not be renewed. Movement stops when the lease expires.', 'Не удалось продлить управление кораблём. Движение остановится после истечения срока.');
                    scheduleRenewal(expectedLease, Math.min(CONTROL_LEASE_RETRY_MS, expectedLease.leaseExpiresAtMs - Date.now()));
                }
                else {
                    setCredential(null);
                    controlLeaseStatus = 'error';
                    controlLeaseError = (0, exports.controlLeaseText)('playcanvasCanvas.control.expired', 'Ship control expired. Take control again to continue.', 'Срок управления кораблём истёк. Возьмите управление снова.');
                }
                options.publish();
            }
        });
    };
    const scheduleRenewal = (lease, retryDelayMs) => {
        clearTimers();
        const remainingMs = lease.leaseExpiresAtMs - Date.now();
        if (remainingMs <= 0) {
            expireLease(lease);
            return;
        }
        const renewDelayMs = retryDelayMs ?? Math.max(0, remainingMs - CONTROL_LEASE_RENEW_BEFORE_MS);
        controlLeaseRenewTimer = setTimeout(() => renewLease(lease), renewDelayMs);
        controlLeaseExpiryTimer = setTimeout(() => expireLease(lease), remainingMs);
    };
    const scheduleExpiry = (lease) => {
        clearTimers();
        const remainingMs = lease.leaseExpiresAtMs - Date.now();
        if (remainingMs <= 0) {
            expireLease(lease);
            return;
        }
        controlLeaseExpiryTimer = setTimeout(() => expireLease(lease), remainingMs);
    };
    const acquire = () => {
        if (!canAcquire())
            return;
        const generation = controlLeaseGeneration;
        if (controlLease && controlLease.leaseExpiresAtMs <= Date.now())
            setCredential(null);
        controlLeaseStatus = 'acquiring';
        controlLeaseError = null;
        options.publish();
        void enqueueCommand(async () => {
            let acquiredLease = null;
            try {
                if (generation !== controlLeaseGeneration || controlLeaseReleaseRequested || options.isDisposed())
                    return;
                const widgetId = options.widgetId;
                if (!widgetId)
                    throw new Error('Runtime widget is unavailable.');
                const controllerId = options.createUuidV7();
                if (!UUID_V7_PATTERN.test(controllerId))
                    throw new Error('Control credential generation failed.');
                const operationId = options.createUuidV7();
                if (!UUID_V7_PATTERN.test(operationId))
                    throw new Error('Operation ID generation failed.');
                const raw = await options.requestCommand({
                    contractVersion: 1,
                    operationId,
                    scope: 'runtime',
                    commandName: 'mmoomm.control.acquire',
                    payload: { controllerId }
                }, widgetId);
                if (generation !== controlLeaseGeneration)
                    return;
                const lease = parseControlLeaseResponse(raw, operationId, 'mmoomm.control.acquire', { controllerId });
                if (!lease)
                    throw new Error('Control lease response validation failed.');
                acquiredLease = lease;
                setCredential(lease);
                if (!options.isDisposed())
                    options.publish();
                if (controlLeaseReleaseRequested || options.isDisposed() || isDocumentHidden()) {
                    if (isDocumentHidden() && !controlLeaseReleaseRequested)
                        release();
                    return;
                }
                await waitForHostApply(operationId, lease);
                if (generation !== controlLeaseGeneration || controlLeaseReleaseRequested || options.isDisposed() || controlLease !== lease)
                    return;
                controlLeaseRoomApplied = true;
                controlLeaseStatus = 'active';
                controlLeaseError = null;
                scheduleRenewal(lease);
                options.publish();
            }
            catch {
                if (generation !== controlLeaseGeneration)
                    return;
                if (controlLeaseReleaseRequested || options.isDisposed())
                    return;
                if (acquiredLease && controlLease === acquiredLease && !controlLeaseRoomApplied) {
                    controlLeaseStatus = 'error';
                    controlLeaseError = (0, exports.controlLeaseText)('playcanvasCanvas.control.roomSyncFailed', 'Ship control was granted but the live room did not confirm it. Release control and try again.', 'Управление кораблём выдано, но игровая комната его не подтвердила. Освободите управление и попробуйте снова.');
                    scheduleExpiry(acquiredLease);
                    options.publish();
                    return;
                }
                setCredential(null);
                controlLeaseStatus = 'error';
                controlLeaseError = (0, exports.controlLeaseText)('playcanvasCanvas.control.acquireFailed', 'Could not acquire ship control. Try again.', 'Не удалось получить управление кораблём. Попробуйте ещё раз.');
                options.publish();
            }
        });
    };
    const release = () => {
        if (controlLeaseReleaseRequested || (!controlLease && controlLeaseStatus !== 'acquiring' && controlLeaseStatus !== 'renewing')) {
            return;
        }
        const generation = controlLeaseGeneration;
        controlLeaseReleaseRequested = true;
        cancelPendingHostApply();
        clearTimers();
        controlLeaseError = null;
        controlLeaseStatus = 'releasing';
        options.publish();
        void enqueueCommand(async () => {
            if (generation !== controlLeaseGeneration)
                return;
            const lease = controlLease;
            if (!lease) {
                controlLeaseReleaseRequested = false;
                controlLeaseStatus = 'idle';
                if (!options.isDisposed())
                    options.publish();
                return;
            }
            let releaseFailed = false;
            try {
                const widgetId = options.widgetId;
                if (!widgetId)
                    throw new Error('Runtime widget is unavailable.');
                const operationId = options.createUuidV7();
                if (!UUID_V7_PATTERN.test(operationId))
                    throw new Error('Operation ID generation failed.');
                const raw = await options.requestCommand({
                    contractVersion: 1,
                    operationId,
                    scope: 'runtime',
                    commandName: 'mmoomm.control.revoke',
                    payload: {
                        shipId: lease.shipId,
                        controllerId: lease.controllerId,
                        fencingToken: lease.fencingToken
                    }
                }, widgetId);
                if (generation !== controlLeaseGeneration)
                    return;
                if (!parseControlLeaseResponse(raw, operationId, 'mmoomm.control.revoke', {
                    controllerId: lease.controllerId,
                    shipId: lease.shipId,
                    fencingToken: lease.fencingToken
                })) {
                    throw new Error('Control lease release response validation failed.');
                }
            }
            catch {
                if (generation === controlLeaseGeneration)
                    releaseFailed = true;
            }
            finally {
                if (generation === controlLeaseGeneration) {
                    setCredential(null);
                    controlLeaseReleaseRequested = false;
                    controlLeaseStatus = releaseFailed ? 'error' : 'idle';
                    controlLeaseError = releaseFailed
                        ? (0, exports.controlLeaseText)('playcanvasCanvas.control.releaseFailed', 'Ship control could not be released. It will expire automatically.', 'Не удалось освободить управление кораблём. Оно завершится автоматически.')
                        : null;
                    if (!options.isDisposed())
                        options.publish();
                }
            }
        });
    };
    const clearAfterServerRevocation = () => {
        controlLeaseGeneration += 1;
        controlLeaseQueue = Promise.resolve();
        cancelPendingHostApply();
        setCredential(null);
        controlLeaseReleaseRequested = false;
        controlLeaseStatus = 'idle';
        controlLeaseError = null;
        if (!options.isDisposed())
            options.publish();
    };
    const getStatusMessage = (context) => controlLeaseError ??
        (controlLeaseStatus === 'acquiring'
            ? (0, exports.controlLeaseText)('playcanvasCanvas.control.acquiring', 'Requesting ship control…', 'Запрашиваем управление кораблём…')
            : controlLeaseStatus === 'renewing'
                ? (0, exports.controlLeaseText)('playcanvasCanvas.control.renewing', 'Renewing ship control…', 'Продлеваем управление кораблём…')
                : controlLeaseStatus === 'releasing'
                    ? (0, exports.controlLeaseText)('playcanvasCanvas.control.releasing', 'Releasing ship control…', 'Освобождаем управление кораблём…')
                    : hasUnexpiredLease()
                        ? (0, exports.controlLeaseText)('playcanvasCanvas.control.active', 'Ship control is active', 'Управление кораблём активно')
                        : context.realtimeStatus === 'unauthorized'
                            ? (0, exports.controlLeaseText)('playcanvasCanvas.control.unauthorized', 'Sign in to control your ship.', 'Войдите в систему, чтобы управлять кораблём.')
                            : !context.localShipAssigned
                                ? (0, exports.controlLeaseText)('playcanvasCanvas.control.waitingForShip', 'Waiting for your ship…', 'Ожидаем ваш корабль…')
                                : (0, exports.controlLeaseText)('playcanvasCanvas.control.required', 'Take control to enable ship movement.', 'Возьмите управление, чтобы включить движение корабля.'));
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
    };
};
exports.createWidgetControlLeaseManager = createWidgetControlLeaseManager;
//# sourceMappingURL=widgetControlLease.js.map