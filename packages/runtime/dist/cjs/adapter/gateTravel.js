"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommGateTravelManager = void 0;
const mmoomm_contracts_1 = require("@teknokomo/mmoomm-contracts");
const MAX_COMMAND_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [120, 320];
const waitForRetry = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs));
const gateText = (key, en, ru) => ({
    key: 'playcanvasCanvas.gateTravel.' + key,
    defaultValue: en,
    localized: { en, ru }
});
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const readRowField = (row, field) => {
    if (row[field] !== undefined)
        return row[field];
    return isRecord(row.data) ? row.data[field] : undefined;
};
const readUuid = (value) => {
    if (mmoomm_contracts_1.mmoommGateTravelUuidV7Schema.safeParse(value).success)
        return value;
    if (!isRecord(value))
        return null;
    for (const key of ['id', 'recordId', 'referenceId', 'value']) {
        const candidate = value[key];
        if (mmoomm_contracts_1.mmoommGateTravelUuidV7Schema.safeParse(candidate).success)
            return candidate;
    }
    return null;
};
const readUnionRows = (value) => {
    if (!isRecord(value) || !Array.isArray(value.rows))
        return null;
    return value.rows.filter(isRecord);
};
const readGateRows = (value) => {
    const rows = readUnionRows(value);
    if (!rows)
        return [];
    return rows.flatMap((row) => {
        const parsed = mmoomm_contracts_1.mmoommGateDirectoryGateSchema.safeParse({
            gateId: readRowField(row, '__runtimeSourceRowId'),
            code: readRowField(row, 'Code'),
            nameEn: readRowField(row, 'NameEn'),
            nameRu: readRowField(row, 'NameRu'),
            routeCode: readRowField(row, 'RouteCode'),
            worldId: readUuid(readRowField(row, 'WorldId')),
            destinationWorldId: readUuid(readRowField(row, 'DestinationWorldId'))
        });
        return parsed.success ? [parsed.data] : [];
    });
};
const readWorldRows = (value) => {
    const rows = readUnionRows(value);
    if (!rows)
        return [];
    return rows.flatMap((row) => {
        const parsed = mmoomm_contracts_1.mmoommGateDirectoryWorldSchema.safeParse({
            worldId: readRowField(row, '__runtimeSourceRowId'),
            code: readRowField(row, 'Code'),
            nameEn: readRowField(row, 'NameEn'),
            nameRu: readRowField(row, 'NameRu')
        });
        return parsed.success ? [parsed.data] : [];
    });
};
const readErrorCode = (error) => {
    if (!isRecord(error))
        return null;
    if (typeof error.code === 'string')
        return error.code;
    if (isRecord(error.response) && typeof error.response.code === 'string')
        return error.response.code;
    return null;
};
const readHttpStatus = (error) => {
    if (!isRecord(error))
        return null;
    const value = error.status ?? error.statusCode ?? (isRecord(error.response) ? error.response.status : undefined);
    const status = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
    return Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
};
const isRetryableRequestError = (error) => {
    const status = readHttpStatus(error);
    if (status !== null)
        return status === 408 || status === 429 || status >= 500;
    const code = readErrorCode(error);
    if (code?.startsWith('RUNTIME_COMMAND_'))
        return false;
    return true;
};
const errorText = (error) => {
    const code = readErrorCode(error);
    if (code === 'RUNTIME_COMMAND_CONFLICT') {
        return gateText('errors.routeUnavailable', 'This gate is not available from your current world.', 'Эти врата недоступны из текущего мира.');
    }
    if (code === 'RUNTIME_COMMAND_UNAUTHORIZED' || code === 'RUNTIME_COMMAND_SCOPE_DENIED') {
        return gateText('errors.unauthorized', 'Travel is not available for this account.', 'Для этой учётной записи перелёт недоступен.');
    }
    if (code === 'RUNTIME_COMMAND_NOT_FOUND') {
        return gateText('errors.transferMissing', 'The transfer could not be found. Choose a destination and try again.', 'Перелёт не найден. Выберите пункт назначения и повторите попытку.');
    }
    if (code === 'RUNTIME_COMMAND_STORAGE_UNAVAILABLE') {
        return gateText('errors.serviceUnavailable', 'The travel service is temporarily unavailable.', 'Сервис перелётов временно недоступен.');
    }
    return gateText('errors.generic', 'Travel could not be completed. Check the transfer or try again.', 'Не удалось выполнить перелёт. Проверьте состояние или повторите попытку.');
};
const parseCommandResult = (value, operationId, transferId, destination) => {
    const parsed = mmoomm_contracts_1.mmoommGateTravelCommandResponseSchema.safeParse(value);
    if (!parsed.success || parsed.data.operationId !== operationId || parsed.data.result.transferId !== transferId) {
        throw new Error('GATE_TRAVEL_RESPONSE_INVALID');
    }
    const result = parsed.data.result;
    if (destination &&
        ((result.sourceGateId !== undefined && result.sourceGateId !== destination.sourceGateId) ||
            (result.destinationGateId !== undefined && result.destinationGateId !== destination.destinationGateId) ||
            (result.sourceWorldId !== undefined && result.sourceWorldId !== destination.sourceWorldId) ||
            (result.destinationWorldId !== undefined && result.destinationWorldId !== destination.destinationWorldId))) {
        throw new Error('GATE_TRAVEL_RESPONSE_MISMATCH');
    }
    return result;
};
const createMmoommGateTravelManager = (options) => {
    let disposed = false;
    let loading = false;
    let loaded = false;
    let busy = false;
    let catalogError = null;
    let commandError = null;
    let destinations = [];
    let selectedDestinationGateId = null;
    let activeDestination = null;
    let transferId = null;
    let lastConfirmedStatus = null;
    let phase = 'idle';
    let currentWorldId = null;
    let catalogRequestController = null;
    const publish = () => {
        if (!disposed)
            options.publish();
    };
    const selectedDestination = () => destinations.find((destination) => destination.destinationGateId === selectedDestinationGateId) ?? null;
    const canStartTravel = () => options.canTravel() &&
        loaded &&
        !loading &&
        !busy &&
        selectedDestination() !== null &&
        (transferId === null || phase === 'arrived' || phase === 'cancelled') &&
        (phase === 'idle' || phase === 'arrived' || phase === 'cancelled' || phase === 'error');
    const isMovementBlocked = () => busy || phase === 'pending' || phase === 'recovery';
    const load = async () => {
        if (disposed || loading || loaded)
            return;
        catalogRequestController?.abort();
        const requestController = new AbortController();
        catalogRequestController = requestController;
        loading = true;
        catalogError = null;
        publish();
        try {
            const [gateResponse, worldResponse] = await Promise.all([
                options.requestCatalog('FlightGate', requestController.signal),
                options.requestCatalog('FlightWorld', requestController.signal)
            ]);
            if (disposed || requestController.signal.aborted || catalogRequestController !== requestController)
                return;
            const gates = readGateRows(gateResponse);
            const worlds = readWorldRows(worldResponse);
            destinations = (0, mmoomm_contracts_1.buildMmoommGateTravelDestinations)(gates, worlds);
            loaded = true;
            if (selectedDestinationGateId && !destinations.some((item) => item.destinationGateId === selectedDestinationGateId)) {
                selectedDestinationGateId = null;
            }
            if (destinations.length === 0) {
                catalogError = gateText('noDestinations', 'No reciprocal Sol or Frontier gates are available.', 'Нет доступных парных врат Солнца или Пограничья.');
            }
        }
        catch {
            if (disposed || requestController.signal.aborted || catalogRequestController !== requestController)
                return;
            catalogError = gateText('catalogUnavailable', 'Gate destinations could not be loaded. Try again.', 'Не удалось загрузить пункты назначения. Повторите попытку.');
        }
        finally {
            if (catalogRequestController === requestController) {
                catalogRequestController = null;
                loading = false;
                publish();
            }
        }
    };
    const sendCommand = async (commandName, payload, expectedTransferId, destination, requestedOperationId) => {
        const operationId = requestedOperationId ?? options.createUuidV7();
        if (!mmoomm_contracts_1.mmoommGateTravelUuidV7Schema.safeParse(operationId).success)
            throw new Error('GATE_TRAVEL_OPERATION_ID_INVALID');
        const command = mmoomm_contracts_1.mmoommGateTravelCommandSchema.parse({
            contractVersion: 1,
            operationId,
            scope: 'runtime',
            commandName,
            payload
        });
        let rawResponse;
        for (let attempt = 0; attempt < MAX_COMMAND_ATTEMPTS; attempt += 1) {
            try {
                rawResponse = await options.requestCommand(command);
                break;
            }
            catch (error) {
                const lastAttempt = attempt === MAX_COMMAND_ATTEMPTS - 1;
                if (lastAttempt || !isRetryableRequestError(error))
                    throw error;
                await (options.waitBeforeRetry ?? waitForRetry)(RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[1]);
            }
        }
        return parseCommandResult(rawResponse, operationId, expectedTransferId, destination);
    };
    const setConfirmedResult = (result) => {
        lastConfirmedStatus = result.status;
        if (result.status === 'arrived') {
            const arrivedWorldId = result.destinationWorldId ?? activeDestination?.destinationWorldId ?? currentWorldId;
            if (arrivedWorldId !== currentWorldId)
                selectedDestinationGateId = null;
            currentWorldId = arrivedWorldId;
            phase = 'arrived';
        }
        else if (result.status === 'cancelled') {
            phase = 'cancelled';
        }
        else if (result.status === 'recovering') {
            phase = 'recovery';
        }
        else {
            phase = 'pending';
        }
        if (result.status === 'arrived' || result.status === 'cancelled')
            commandError = null;
        publish();
    };
    const requestTravel = async () => {
        if (!canStartTravel())
            return;
        const destination = selectedDestination();
        if (!destination)
            return;
        busy = true;
        activeDestination = destination;
        transferId = null;
        commandError = null;
        lastConfirmedStatus = null;
        phase = 'pending';
        publish();
        try {
            const reserveOperationId = options.createUuidV7();
            if (!mmoomm_contracts_1.mmoommGateTravelUuidV7Schema.safeParse(reserveOperationId).success) {
                throw new Error('GATE_TRAVEL_OPERATION_ID_INVALID');
            }
            transferId = reserveOperationId;
            const reserved = await sendCommand('mmoomm.gate.reserve', { sourceGateId: destination.sourceGateId, destinationGateId: destination.destinationGateId }, reserveOperationId, destination, reserveOperationId);
            setConfirmedResult(reserved);
            if (reserved.status === 'arrived' || reserved.status === 'cancelled')
                return;
            if (reserved.status !== 'reserved')
                throw new Error('GATE_TRAVEL_RESERVATION_STATE_INVALID');
            const committed = await sendCommand('mmoomm.gate.commit', { transferId: reserveOperationId }, reserveOperationId, destination);
            setConfirmedResult(committed);
            if (committed.status === 'arrived' || committed.status === 'cancelled')
                return;
            if (committed.status !== 'committed' && committed.status !== 'recovering')
                throw new Error('GATE_TRAVEL_COMMIT_STATE_INVALID');
            const arrived = await sendCommand('mmoomm.gate.arrive', { transferId: reserveOperationId }, reserveOperationId, destination);
            setConfirmedResult(arrived);
            if (arrived.status === 'cancelled')
                return;
            if (arrived.status !== 'arrived')
                throw new Error('GATE_TRAVEL_ARRIVAL_STATE_INVALID');
        }
        catch (error) {
            const status = readHttpStatus(error);
            if (lastConfirmedStatus === null && status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429) {
                transferId = null;
                activeDestination = null;
                phase = 'error';
            }
            else {
                phase = transferId ? 'recovery' : 'error';
            }
            commandError = errorText(error);
        }
        finally {
            busy = false;
            publish();
        }
    };
    const recoverTransfer = async () => {
        if (disposed || busy || !transferId || !activeDestination || phase !== 'recovery')
            return;
        busy = true;
        commandError = null;
        publish();
        const savedTransferId = transferId;
        try {
            if (lastConfirmedStatus === null) {
                const reserved = await sendCommand('mmoomm.gate.reserve', { sourceGateId: activeDestination.sourceGateId, destinationGateId: activeDestination.destinationGateId }, savedTransferId, activeDestination, savedTransferId);
                setConfirmedResult(reserved);
                if (reserved.status === 'arrived' || reserved.status === 'cancelled')
                    return;
                if (reserved.status !== 'reserved')
                    throw new Error('GATE_TRAVEL_RESERVATION_STATE_INVALID');
            }
            let committed;
            try {
                committed = await sendCommand('mmoomm.gate.commit', { transferId: savedTransferId }, savedTransferId, activeDestination);
            }
            catch (error) {
                if (readErrorCode(error) !== 'RUNTIME_COMMAND_CONFLICT')
                    throw error;
                const recovered = await sendCommand('mmoomm.gate.recover', { transferId: savedTransferId }, savedTransferId, activeDestination);
                setConfirmedResult(recovered);
                if (recovered.status === 'arrived' || recovered.status === 'cancelled')
                    return;
                if (recovered.status !== 'recovering')
                    throw new Error('GATE_TRAVEL_RECOVERY_STATE_INVALID');
                const arrivedAfterRecovery = await sendCommand('mmoomm.gate.arrive', { transferId: savedTransferId }, savedTransferId, activeDestination);
                setConfirmedResult(arrivedAfterRecovery);
                if (arrivedAfterRecovery.status === 'cancelled')
                    return;
                if (arrivedAfterRecovery.status !== 'arrived')
                    throw new Error('GATE_TRAVEL_ARRIVAL_STATE_INVALID');
                return;
            }
            setConfirmedResult(committed);
            if (committed.status === 'arrived')
                return;
            if (committed.status === 'cancelled')
                return;
            if (committed.status !== 'committed' && committed.status !== 'recovering')
                throw new Error('GATE_TRAVEL_COMMIT_STATE_INVALID');
            const recovering = await sendCommand('mmoomm.gate.recover', { transferId: savedTransferId }, savedTransferId, activeDestination);
            setConfirmedResult(recovering);
            if (recovering.status === 'arrived' || recovering.status === 'cancelled')
                return;
            if (recovering.status !== 'recovering')
                throw new Error('GATE_TRAVEL_RECOVERY_STATE_INVALID');
            const arrived = await sendCommand('mmoomm.gate.arrive', { transferId: savedTransferId }, savedTransferId, activeDestination);
            setConfirmedResult(arrived);
            if (arrived.status === 'cancelled')
                return;
            if (arrived.status !== 'arrived')
                throw new Error('GATE_TRAVEL_ARRIVAL_STATE_INVALID');
        }
        catch (error) {
            if (readErrorCode(error) === 'RUNTIME_COMMAND_NOT_FOUND' ||
                readHttpStatus(error) === 404 ||
                (lastConfirmedStatus === null && readErrorCode(error) === 'RUNTIME_COMMAND_CONFLICT')) {
                transferId = null;
                activeDestination = null;
                lastConfirmedStatus = null;
                phase = 'error';
            }
            else {
                phase = 'recovery';
            }
            commandError = errorText(error);
        }
        finally {
            busy = false;
            publish();
        }
    };
    const cancelReservation = async () => {
        if (disposed || busy || !transferId || !activeDestination || lastConfirmedStatus !== 'reserved')
            return;
        busy = true;
        commandError = null;
        publish();
        const savedTransferId = transferId;
        try {
            const cancelled = await sendCommand('mmoomm.gate.cancel', { transferId: savedTransferId }, savedTransferId, activeDestination);
            setConfirmedResult(cancelled);
            if (cancelled.status === 'arrived')
                return;
            if (cancelled.status !== 'cancelled')
                throw new Error('GATE_TRAVEL_CANCELLATION_STATE_INVALID');
        }
        catch (error) {
            phase = 'recovery';
            commandError = errorText(error);
        }
        finally {
            busy = false;
            publish();
        }
    };
    const getPanel = () => {
        const selected = selectedDestination();
        const visibleDestinations = currentWorldId
            ? destinations.filter((destination) => destination.sourceWorldId === currentWorldId)
            : destinations;
        return {
            id: 'gate-destinations',
            label: gateText('destinationPanel', 'Destination gate', 'Врата назначения'),
            ...(selected
                ? {
                    selectedSummary: gateText('selectedDestination', 'Route: ' + selected.sourceWorldNameEn + ' → ' + selected.destinationWorldNameEn, 'Маршрут: ' + selected.sourceWorldNameRu + ' → ' + selected.destinationWorldNameRu)
                }
                : {}),
            choices: visibleDestinations.map((destination) => ({
                value: destination.destinationGateId,
                label: gateText('destination.' + destination.destinationWorldCode.toLowerCase(), destination.destinationWorldNameEn, destination.destinationWorldNameRu),
                detail: gateText('route.' + destination.sourceWorldCode.toLowerCase() + '.' + destination.destinationWorldCode.toLowerCase(), destination.sourceWorldNameEn +
                    ' → ' +
                    destination.destinationWorldNameEn +
                    ' · ' +
                    destination.sourceGateNameEn +
                    ' → ' +
                    destination.destinationGateNameEn, destination.sourceWorldNameRu +
                    ' → ' +
                    destination.destinationWorldNameRu +
                    ' · ' +
                    destination.sourceGateNameRu +
                    ' → ' +
                    destination.destinationGateNameRu),
                pressed: destination.destinationGateId === selectedDestinationGateId
            }))
        };
    };
    const statusText = () => {
        if (phase === 'pending')
            return {
                message: gateText('pending', 'Travel is pending host confirmation.', 'Ожидаем подтверждение перелёта от сервера.'),
                tone: 'info'
            };
        if (phase === 'arrived')
            return { message: gateText('arrived', 'Arrived at the destination gate.', 'Перелёт к вратам назначения завершён.'), tone: 'success' };
        if (phase === 'recovery')
            return { message: gateText('recovery', 'The transfer needs recovery.', 'Требуется восстановить перелёт.'), tone: 'warning' };
        if (phase === 'cancelled')
            return { message: gateText('cancelled', 'The reserved travel was cancelled.', 'Зарезервированный перелёт отменён.'), tone: 'default' };
        if (phase === 'error')
            return {
                message: gateText('error', 'The travel request could not be completed.', 'Не удалось выполнить запрос на перелёт.'),
                tone: 'error'
            };
        if (!options.canTravel()) {
            return {
                message: gateText('unavailable', 'Gate travel is unavailable for this runtime.', 'Перелёты через врата недоступны в этом запуске.'),
                tone: 'warning'
            };
        }
        if (loading)
            return { message: gateText('loading', 'Loading gate destinations…', 'Загружаем пункты назначения…'), tone: 'info' };
        if (catalogError)
            return { message: catalogError, tone: 'warning' };
        if (!loaded)
            return {
                message: gateText('chooseDestination', 'Choose an available destination gate.', 'Выберите доступные врата назначения.'),
                tone: 'default'
            };
        if (destinations.length === 0)
            return {
                message: gateText('noDestinations', 'No reciprocal Sol or Frontier gates are available.', 'Нет доступных парных врат Солнца или Пограничья.'),
                tone: 'warning'
            };
        return {
            message: gateText('ready', 'Choose a destination and request travel.', 'Выберите пункт назначения и запросите перелёт.'),
            tone: 'default'
        };
    };
    const getDialog = () => {
        const selected = selectedDestination();
        const status = statusText();
        const actions = [
            {
                id: 'gate-travel-request',
                label: gateText('request', 'Request travel', 'Запросить перелёт'),
                disabled: !canStartTravel()
            }
        ];
        if (catalogError || !loaded) {
            actions.push({
                id: 'gate-travel-refresh',
                label: gateText('refresh', 'Reload destinations', 'Обновить список врат'),
                disabled: loading || busy
            });
        }
        if (phase === 'recovery' && transferId) {
            actions.push({
                id: 'gate-travel-recover',
                label: gateText('recover', 'Recover transfer', 'Восстановить перелёт'),
                disabled: busy
            });
            if (lastConfirmedStatus === 'reserved') {
                actions.push({
                    id: 'gate-travel-cancel',
                    label: gateText('cancel', 'Cancel reservation', 'Отменить резерв'),
                    disabled: busy
                });
            }
        }
        const rows = [
            { id: 'gate-travel-status', label: gateText('status', 'Status', 'Состояние'), value: status.message, tone: status.tone },
            {
                id: 'gate-travel-route',
                label: gateText('routeLabel', 'Route', 'Маршрут'),
                value: selected
                    ? gateText('selectedRoute', selected.sourceWorldNameEn + ' → ' + selected.destinationWorldNameEn, selected.sourceWorldNameRu + ' → ' + selected.destinationWorldNameRu)
                    : gateText('selectRoute', 'Select a destination gate from the list.', 'Выберите врата назначения из списка.')
            }
        ];
        if (commandError) {
            rows.push({
                id: 'gate-travel-error',
                label: gateText('errorLabel', 'Travel message', 'Сообщение о перелёте'),
                value: commandError,
                tone: 'error'
            });
        }
        return {
            id: 'gate-travel',
            title: gateText('title', 'Gate travel', 'Перелёт через врата'),
            closeLabel: gateText('close', 'Close', 'Закрыть'),
            sections: [{ id: 'gate-travel-status-section', rows, actions }]
        };
    };
    return {
        activate(actionId) {
            if (actionId === 'gate-travel-request') {
                void requestTravel();
                return true;
            }
            if (actionId === 'gate-travel-recover') {
                void recoverTransfer();
                return true;
            }
            if (actionId === 'gate-travel-cancel') {
                void cancelReservation();
                return true;
            }
            if (actionId === 'gate-travel-refresh') {
                loaded = false;
                catalogError = null;
                void load();
                return true;
            }
            return false;
        },
        dispose() {
            disposed = true;
            catalogRequestController?.abort();
            catalogRequestController = null;
        },
        getDialog,
        getPanel,
        isMovementBlocked,
        load,
        open() {
            void load();
        },
        select(destinationGateId) {
            if (busy || (transferId && phase !== 'arrived' && phase !== 'cancelled'))
                return;
            if (!destinations.some((destination) => destination.destinationGateId === destinationGateId))
                return;
            selectedDestinationGateId = destinationGateId;
            if (phase === 'error' || phase === 'cancelled')
                phase = 'idle';
            commandError = null;
            publish();
        }
    };
};
exports.createMmoommGateTravelManager = createMmoommGateTravelManager;
//# sourceMappingURL=gateTravel.js.map