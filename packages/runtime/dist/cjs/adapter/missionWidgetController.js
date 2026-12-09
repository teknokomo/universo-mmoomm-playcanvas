"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommMissionManager = void 0;
const widgetControllerText_js_1 = require("./widgetControllerText.js");
const MISSION_UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const MISSION_CODE = /^[a-z0-9][a-z0-9._-]{0,127}$/u;
const COMMAND_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [120, 320];
const missionText = (key, en, ru, values) => ({
    key: 'playcanvasCanvas.missions.' + key,
    defaultValue: en,
    localized: { en, ru },
    ...(values ? { values } : {})
});
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const readLocalizedText = (value) => {
    if (!isRecord(value) || typeof value.en !== 'string' || typeof value.ru !== 'string')
        return null;
    if (!value.en.trim() || !value.ru.trim() || value.en.length > 2000 || value.ru.length > 2000)
        return null;
    return (0, widgetControllerText_js_1.textValue)(value.en, { en: value.en, ru: value.ru });
};
const parseMission = (value) => {
    if (!isRecord(value) || typeof value.code !== 'string' || !MISSION_CODE.test(value.code))
        return null;
    const title = readLocalizedText(value.title);
    const description = readLocalizedText(value.description);
    const progress = value.progress;
    const status = value.status;
    const rewardCredits = value.rewardCredits;
    const revision = value.revision;
    if (!title ||
        !description ||
        !isRecord(progress) ||
        typeof progress.current !== 'number' ||
        !Number.isFinite(progress.current) ||
        progress.current < 0 ||
        typeof progress.target !== 'number' ||
        !Number.isFinite(progress.target) ||
        progress.target <= 0 ||
        progress.current > progress.target ||
        (status !== 'available' &&
            status !== 'accepted' &&
            status !== 'completed' &&
            status !== 'claimed' &&
            status !== 'declined' &&
            status !== 'abandoned') ||
        !Number.isSafeInteger(rewardCredits) ||
        rewardCredits < 1 ||
        rewardCredits > 1_000_000 ||
        !Number.isSafeInteger(revision) ||
        revision < 0) {
        return null;
    }
    return {
        code: value.code,
        title,
        description,
        status,
        current: progress.current,
        target: progress.target,
        rewardCredits: rewardCredits,
        revision: revision
    };
};
const parseJournalEntry = (value) => {
    if (!isRecord(value))
        return null;
    const message = readLocalizedText(value.message);
    if (!message ||
        (value.eventType !== 'accepted' &&
            value.eventType !== 'completed' &&
            value.eventType !== 'claimed' &&
            value.eventType !== 'declined' &&
            value.eventType !== 'abandoned') ||
        !Number.isSafeInteger(value.occurredAtMs) ||
        value.occurredAtMs < 0 ||
        value.occurredAtMs > 8_640_000_000_000_000) {
        return null;
    }
    return { eventType: value.eventType, message, occurredAtMs: value.occurredAtMs };
};
const parseCommandResponse = (value, command) => {
    if (!isRecord(value) ||
        value.contractVersion !== 1 ||
        value.operationId !== command.operationId ||
        value.status !== 'completed' ||
        !isRecord(value.result)) {
        throw new Error('MISSION_COMMAND_RESPONSE_INVALID');
    }
    if (command.commandName !== 'mmoomm.mission.list')
        return { missions: [], journal: [] };
    if (!Array.isArray(value.result.missions) ||
        !Array.isArray(value.result.journal) ||
        value.result.missions.length > 100 ||
        value.result.journal.length > 100)
        throw new Error('MISSION_COMMAND_RESPONSE_INVALID');
    const missions = value.result.missions.map(parseMission);
    const journal = value.result.journal.map(parseJournalEntry);
    if (missions.some((mission) => mission === null) || journal.some((entry) => entry === null)) {
        throw new Error('MISSION_COMMAND_RESPONSE_INVALID');
    }
    return { missions: missions, journal: journal };
};
const readError = (error) => {
    if (!isRecord(error))
        return { code: null, status: null };
    const response = isRecord(error.response) ? error.response : isRecord(error.data) ? error.data : null;
    const code = typeof error.code === 'string' ? error.code : response && typeof response.code === 'string' ? response.code : null;
    const rawStatus = error.status ?? error.statusCode ?? response?.status;
    const status = typeof rawStatus === 'number' ? rawStatus : typeof rawStatus === 'string' ? Number(rawStatus) : NaN;
    return { code, status: Number.isInteger(status) ? status : null };
};
const waitForRetry = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs));
const createMmoommMissionManager = (options) => {
    let disposed = false;
    let loaded = false;
    let loading = false;
    let busy = false;
    let reloadAfterCurrent = false;
    let loadError = options.canUseHost()
        ? null
        : missionText('hostUnavailable', 'Missions need an authenticated player session.', 'Для миссий нужен авторизованный сеанс игрока.');
    let commandError = null;
    let pendingCommand = null;
    let missions = [];
    let journal = [];
    const publish = () => {
        if (!disposed)
            options.publish();
    };
    const createCommand = (action, missionCode, expectedRevision) => {
        let operationId;
        try {
            operationId = options.createUuidV7();
        }
        catch {
            commandError = missionText('uuidUnavailable', 'A secure operation identifier could not be created. Reload and retry.', 'Не удалось создать безопасный идентификатор операции. Обновите страницу и повторите попытку.');
            return null;
        }
        if (!MISSION_UUID_V7.test(operationId)) {
            commandError = missionText('uuidUnavailable', 'A secure operation identifier could not be created. Reload and retry.', 'Не удалось создать безопасный идентификатор операции. Обновите страницу и повторите попытку.');
            return null;
        }
        if ((action === 'decline' || action === 'abandon') && (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)) {
            commandError = missionText('revisionUnavailable', 'The mission has changed. Refresh the mission board and try again.', 'Миссия изменилась. Обновите доску и повторите попытку.');
            return null;
        }
        return {
            contractVersion: 1,
            operationId,
            scope: 'runtime',
            commandName: `mmoomm.mission.${action}`,
            payload: missionCode
                ? { missionCode, ...(action === 'decline' || action === 'abandon' ? { expectedRevision: expectedRevision } : {}) }
                : {}
        };
    };
    const sendCommand = async (command) => {
        let lastError;
        for (let attempt = 0; attempt < COMMAND_ATTEMPTS; attempt += 1) {
            try {
                return parseCommandResponse(await options.requestCommand(command), command);
            }
            catch (error) {
                lastError = error;
                if (disposed)
                    throw error;
                const { status } = readError(error);
                const retryable = status === null || status === 408 || status === 429 || status >= 500;
                if (!retryable || attempt === COMMAND_ATTEMPTS - 1)
                    break;
                await waitForRetry(RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[1]);
            }
        }
        throw lastError;
    };
    const commandErrorText = (error) => {
        const { code, status } = readError(error);
        if (status === 401 || status === 403 || code === 'RUNTIME_COMMAND_SCOPE_DENIED') {
            return missionText('commandDenied', 'Missions are unavailable to this account.', 'Миссии недоступны этой учётной записи.');
        }
        if (code === 'RUNTIME_MISSION_NOT_FOUND') {
            return missionText('notFound', 'This mission is no longer available. Reload the mission board.', 'Эта миссия больше недоступна. Обновите список заданий.');
        }
        if (code === 'RUNTIME_MISSION_NOT_ACCEPTED') {
            return missionText('notAccepted', 'Accept this mission before claiming its reward.', 'Примите миссию перед получением награды.');
        }
        if (status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429) {
            return missionText('commandRejected', 'The mission action was rejected. Reload the board and try again.', 'Действие по миссии отклонено. Обновите список и повторите попытку.');
        }
        return missionText('commandFailed', 'The host did not confirm the mission action. Retry safely or reload the board.', 'Хост не подтвердил действие. Безопасно повторите запрос или обновите список.');
    };
    const load = async (force = false) => {
        if (disposed)
            return;
        if (pendingCommand && pendingCommand.commandName !== 'mmoomm.mission.list') {
            loadError = missionText('retryPending', 'Retry the pending mission action before refreshing the board.', 'Повторите ожидающее действие перед обновлением списка миссий.');
            publish();
            return;
        }
        if (loading || busy) {
            if (force)
                reloadAfterCurrent = true;
            return;
        }
        if (loaded && !force)
            return;
        if (!options.canUseHost()) {
            loaded = true;
            loadError = missionText('hostUnavailable', 'Missions need an authenticated player session.', 'Для миссий нужен авторизованный сеанс игрока.');
            publish();
            return;
        }
        loading = true;
        busy = true;
        loadError = null;
        commandError = null;
        const command = pendingCommand?.commandName === 'mmoomm.mission.list' ? pendingCommand : createCommand('list');
        if (!command) {
            loading = false;
            busy = false;
            publish();
            return;
        }
        pendingCommand = command;
        publish();
        try {
            const result = await sendCommand(command);
            if (disposed)
                return;
            missions = result.missions;
            journal = result.journal;
            loaded = true;
            pendingCommand = null;
            commandError = null;
        }
        catch (error) {
            if (disposed)
                return;
            const { status } = readError(error);
            if (status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429)
                pendingCommand = null;
            loadError = commandErrorText(error);
        }
        finally {
            if (!disposed) {
                loading = false;
                busy = false;
                const shouldReload = reloadAfterCurrent;
                reloadAfterCurrent = false;
                publish();
                if (shouldReload)
                    void load(true);
            }
        }
    };
    const issueAction = async (command) => {
        if (disposed || busy || !options.canUseHost())
            return;
        busy = true;
        pendingCommand = command;
        commandError = null;
        loadError = null;
        publish();
        let reload = false;
        try {
            await sendCommand(command);
            if (disposed)
                return;
            pendingCommand = null;
            loaded = false;
            reload = true;
        }
        catch (error) {
            if (disposed)
                return;
            const { status } = readError(error);
            if (status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429)
                pendingCommand = null;
            commandError = commandErrorText(error);
            reload = status === 409 || readError(error).code === 'RUNTIME_MISSION_CONFLICT';
        }
        finally {
            if (!disposed) {
                busy = false;
                publish();
                if (reload)
                    void load(true);
            }
        }
    };
    const statusText = (status) => {
        const labels = {
            available: ['Available', 'Доступна'],
            accepted: ['In progress', 'Выполняется'],
            completed: ['Ready to claim', 'Готова к получению'],
            claimed: ['Reward claimed', 'Награда получена'],
            declined: ['Declined', 'Отклонена'],
            abandoned: ['Abandoned', 'Заброшена']
        };
        const [en, ru] = labels[status];
        return missionText('status.' + status, en, ru);
    };
    const getDialog = () => {
        const status = busy
            ? { message: missionText('pending', 'Waiting for the mission service…', 'Ожидаем ответ сервиса миссий…'), tone: 'info' }
            : pendingCommand
                ? {
                    message: missionText('retryPending', 'The result is uncertain. Retry the same request safely.', 'Результат не подтверждён. Безопасно повторите тот же запрос.'),
                    tone: 'warning'
                }
                : commandError
                    ? { message: commandError, tone: 'error' }
                    : loadError
                        ? { message: loadError, tone: 'warning' }
                        : loading || !loaded
                            ? { message: missionText('loading', 'Loading your missions…', 'Загружаем ваши миссии…'), tone: 'info' }
                            : {
                                message: missionText('ready', 'Accept or decline an available mission. You can abandon an accepted mission or claim its reward.', 'Примите или отклоните доступную миссию. От принятой миссии можно отказаться, а за выполненную — получить награду.'),
                                tone: 'default'
                            };
        const sections = [
            {
                id: 'mission-board-status',
                rows: [
                    {
                        id: 'mission-board-message',
                        label: missionText('boardStatus', 'Board status', 'Состояние списка'),
                        value: status.message,
                        tone: status.tone
                    }
                ],
                actions: [
                    {
                        id: 'mission-refresh-all',
                        label: missionText('refresh', 'Refresh missions', 'Обновить миссии'),
                        disabled: busy || Boolean(pendingCommand) || !options.canUseHost()
                    },
                    ...(pendingCommand
                        ? [
                            {
                                id: 'mission-retry',
                                label: missionText('retry', 'Retry pending request', 'Повторить ожидающий запрос'),
                                disabled: busy || !options.canUseHost()
                            }
                        ]
                        : [])
                ]
            },
            ...missions.map((mission) => {
                const actions = [];
                if (mission.status === 'available') {
                    actions.push({
                        id: 'mission-accept:' + mission.code,
                        label: missionText('accept', 'Accept mission', 'Принять миссию'),
                        disabled: busy || !options.canUseHost()
                    });
                    actions.push({
                        id: 'mission-decline:' + mission.code,
                        label: missionText('decline', 'Decline mission', 'Отклонить миссию'),
                        disabled: busy || !options.canUseHost()
                    });
                }
                else if (mission.status === 'accepted') {
                    actions.push({
                        id: 'mission-refresh:' + mission.code,
                        label: missionText('refreshProgress', 'Refresh progress', 'Обновить прогресс'),
                        disabled: busy || !options.canUseHost()
                    });
                    actions.push({
                        id: 'mission-abandon:' + mission.code,
                        label: missionText('abandon', 'Abandon mission', 'Отказаться от миссии'),
                        disabled: busy || !options.canUseHost()
                    });
                    if (mission.current >= mission.target) {
                        actions.push({
                            id: 'mission-claim:' + mission.code,
                            label: missionText('claim', 'Claim reward', 'Получить награду'),
                            disabled: busy || !options.canUseHost()
                        });
                    }
                }
                else if (mission.status === 'completed') {
                    actions.push({
                        id: 'mission-claim:' + mission.code,
                        label: missionText('claim', 'Claim reward', 'Получить награду'),
                        disabled: busy || !options.canUseHost()
                    });
                }
                return {
                    id: 'mission-' + mission.code,
                    title: mission.title,
                    description: mission.description,
                    rows: [
                        {
                            id: 'mission-state-' + mission.code,
                            label: missionText('missionStatus', 'Status', 'Состояние'),
                            value: statusText(mission.status)
                        },
                        {
                            id: 'mission-reward-' + mission.code,
                            label: missionText('reward', 'Reward', 'Награда'),
                            value: (0, widgetControllerText_js_1.textValue)((0, widgetControllerText_js_1.formatAmount)(mission.rewardCredits) + ' CR')
                        }
                    ],
                    progress: {
                        value: mission.current,
                        max: mission.target,
                        label: missionText('progress', 'Progress {{current}} of {{target}}', 'Прогресс: {{current}} из {{target}}', {
                            current: (0, widgetControllerText_js_1.formatAmount)(mission.current),
                            target: (0, widgetControllerText_js_1.formatAmount)(mission.target)
                        })
                    },
                    actions
                };
            }),
            ...(journal.length > 0
                ? [
                    {
                        id: 'mission-journal',
                        title: missionText('journal', 'Mission journal', 'Журнал миссий'),
                        rows: journal.slice(0, 20).map((entry, index) => ({
                            id: 'mission-journal-' + index,
                            label: (0, widgetControllerText_js_1.textValue)((0, widgetControllerText_js_1.formatOperationTimestamp)(new Date(entry.occurredAtMs).toISOString())),
                            value: entry.message,
                            tone: entry.eventType === 'completed' || entry.eventType === 'claimed' ? 'success' : 'default'
                        }))
                    }
                ]
                : [])
        ];
        if (missions.length === 0 && loaded && !loadError) {
            sections.push({
                id: 'mission-empty',
                description: missionText('empty', 'No missions are currently available.', 'Сейчас нет доступных миссий.')
            });
        }
        return {
            id: 'missions',
            title: missionText('title', 'Missions', 'Миссии'),
            closeLabel: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.close', 'Close'),
            sections
        };
    };
    const activate = (actionId) => {
        if (actionId === 'mission-refresh-all') {
            void load(true);
            return true;
        }
        if (actionId === 'mission-retry' && pendingCommand) {
            void issueAction(pendingCommand);
            return true;
        }
        const match = /^mission-(accept|decline|refresh|claim|abandon):([a-z0-9][a-z0-9._-]{0,127})$/u.exec(actionId);
        if (!match || busy)
            return false;
        const action = match[1];
        const missionCode = match[2];
        if (!missions.some((mission) => mission.code === missionCode))
            return false;
        const mission = missions.find((candidate) => candidate.code === missionCode);
        const command = createCommand(action, missionCode, mission?.revision);
        if (command)
            void issueAction(command);
        else
            publish();
        return true;
    };
    return {
        activate,
        dispose: () => {
            disposed = true;
        },
        getDialog,
        load
    };
};
exports.createMmoommMissionManager = createMmoommMissionManager;
//# sourceMappingURL=missionWidgetController.js.map