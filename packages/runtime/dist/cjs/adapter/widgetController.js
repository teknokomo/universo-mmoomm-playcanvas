"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommWidgetController = void 0;
const mmoomm_contracts_1 = require("@teknokomo/mmoomm-contracts");
const contract_js_1 = require("../realtime/contract.js");
const gateTravel_js_1 = require("./gateTravel.js");
const missionWidgetController_js_1 = require("./missionWidgetController.js");
const productionWidgetController_js_1 = require("./productionWidgetController.js");
const widgetControlLease_js_1 = require("./widgetControlLease.js");
const widgetControllerModel_js_1 = require("./widgetControllerModel.js");
const widgetControllerText_js_1 = require("./widgetControllerText.js");
const createMmoommWidgetController = (options) => {
    const isVisualShowcase = Boolean(options.visualLabScene?.objects.length);
    const subscribers = new Set();
    const runtimeEventSubscribers = new Set();
    let disposed = false;
    let started = false;
    let realtimeStatus = isVisualShowcase ? 'unavailable' : 'connecting';
    let participantSummary = { total: 0, remote: 0 };
    let localShipAssigned = false;
    let miningState = null;
    let economySummary = null;
    let economySummaryError = null;
    let cargoUsedOverride = null;
    let buyQuantity = '';
    let sellQuantity = '';
    let tradePending = false;
    let tradeFeedback = null;
    let targetCode = null;
    let hoverCode = null;
    let targetState = null;
    let miningAlert = null;
    let cooldownUntil = 0;
    let miningPending = false;
    let miningTimer = null;
    let summaryTimer = null;
    let cooldownTimer = null;
    let miningFireRequestController = null;
    let miningRequestController = null;
    let summaryRequestController = null;
    let tradeRequestController = null;
    let gateTravelManager = null;
    let productionManager = null;
    let missionManager = null;
    let selectedVariant = options.visualLabScene?.variants?.[0]?.slug ?? options.visualLabScene?.objects[0]?.variant ?? null;
    const isRealtimeControlChannelAvailable = () => options.canControlScene && (0, contract_js_1.isMmoommRealtimeMovementEnabled)(realtimeStatus, options.canControlScene);
    const isControlSessionAvailable = () => localShipAssigned && isRealtimeControlChannelAvailable();
    const isControlAvailable = () => controlLeaseManager.getControlCredential() !== null && !gateTravelManager?.isMovementBlocked();
    const canOpenGateTravel = () => options.runtimeAccessMode === 'member' &&
        !isVisualShowcase &&
        options.canControlScene &&
        Boolean(options.applicationId && options.widgetId && options.hostCapabilities.data);
    const canUseProductionHost = () => options.runtimeAccessMode === 'member' &&
        !isVisualShowcase &&
        Boolean(options.applicationId && options.widgetId && options.hostCapabilities.data);
    const canUseMissionHost = () => options.runtimeAccessMode === 'member' &&
        !isVisualShowcase &&
        Boolean(options.applicationId && options.widgetId && options.hostCapabilities.data);
    const resolveMiningActionLabel = () => {
        if (!targetCode)
            return (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.needTarget', 'Select an asteroid');
        if (Date.now() < cooldownUntil)
            return (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cooldown', 'Laser is recharging');
        return (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.fire', 'Fire mining laser');
    };
    let snapshot;
    const buildSnapshot = () => {
        const movementEnabled = isVisualShowcase ? false : isControlAvailable();
        let canOpenGateTravelForSnapshot = false;
        if (options.runtimeAccessMode === 'member' && !isVisualShowcase) {
            canOpenGateTravelForSnapshot = canOpenGateTravel();
        }
        let controlActions = null;
        let miningAction = null;
        if (options.runtimeAccessMode === 'member' && !isVisualShowcase) {
            if (options.canControlScene) {
                const acquireLabel = (0, widgetControlLease_js_1.controlLeaseText)('playcanvasCanvas.control.acquire', 'Take ship control', 'Взять управление кораблём');
                const canAcquire = controlLeaseManager.canAcquire();
                const shouldShowRelease = controlLeaseManager.hasUnexpiredLease() || controlLeaseManager.isReleaseRequested();
                let release = null;
                if (shouldShowRelease) {
                    const releaseLabel = (0, widgetControlLease_js_1.controlLeaseText)('playcanvasCanvas.control.release', 'Release ship control', 'Освободить управление кораблём');
                    release = {
                        label: releaseLabel,
                        disabled: controlLeaseManager.isReleaseRequested() || !controlLeaseManager.hasUnexpiredLease()
                    };
                }
                controlActions = { canAcquire, acquireLabel, release };
            }
            const label = resolveMiningActionLabel();
            miningAction = {
                label,
                disabled: !movementEnabled || !targetCode || Date.now() < cooldownUntil || miningPending
            };
        }
        let hud = null;
        if (options.runtimeAccessMode === 'member' && !isVisualShowcase) {
            const capacityKg = economySummary?.capacity.maxKg ?? null;
            const cargoUsedKg = cargoUsedOverride ?? economySummary?.capacity.usedKg ?? null;
            const target = miningState?.asteroids.find((asteroid) => asteroid.code === (targetState?.code ?? targetCode));
            const controlLease = options.canControlScene
                ? {
                    message: controlLeaseManager.getStatusMessage({ realtimeStatus, localShipAssigned }),
                    hasError: controlLeaseManager.hasError()
                }
                : null;
            hud = {
                capacityKg,
                cargoUsedKg,
                controlLease,
                targetName: target?.name ?? null,
                targetState
            };
        }
        if (options.runtimeAccessMode !== 'member' || isVisualShowcase) {
            canOpenGateTravelForSnapshot = canOpenGateTravel();
        }
        const gateTravelPanel = canOpenGateTravelForSnapshot && gateTravelManager ? gateTravelManager.getPanel() : null;
        const productionPanels = options.runtimeAccessMode === 'member' && !isVisualShowcase && productionManager ? productionManager.getPanels() : [];
        const canBuildMemberDialogs = options.runtimeAccessMode === 'member' && !isVisualShowcase;
        const gateTravelDialog = canBuildMemberDialogs && canOpenGateTravelForSnapshot && gateTravelManager ? gateTravelManager.getDialog() : null;
        const productionDialog = canBuildMemberDialogs && productionManager ? productionManager.getDialog() : null;
        const missionDialog = canBuildMemberDialogs && missionManager ? missionManager.getDialog() : null;
        const context = {
            runtimeAccessMode: options.runtimeAccessMode,
            isVisualShowcase,
            canControlScene: options.canControlScene,
            canRequestEconomy: canBuildMemberDialogs && Boolean(options.hostCapabilities.data && options.applicationId),
            realtimeStatus,
            participantSummary,
            localShipAssigned,
            movementEnabled,
            miningAction,
            controlActions,
            hud,
            visualLabScene: options.visualLabScene ?? null,
            selectedVariant,
            canOpenGateTravel: canOpenGateTravelForSnapshot,
            gateTravelPanel,
            productionPanels,
            gateTravelDialog,
            productionDialog,
            economySummary,
            economySummaryError,
            buyQuantity,
            sellQuantity,
            tradePending,
            tradeFeedback,
            miningAlert
        };
        const viewModel = (0, widgetControllerModel_js_1.buildMmoommWidgetViewModel)(context);
        return missionDialog ? { ...viewModel, dialogs: [...(viewModel.dialogs ?? []), missionDialog] } : viewModel;
    };
    const publish = () => {
        if (disposed)
            return;
        snapshot = buildSnapshot();
        for (const listener of subscribers)
            listener();
    };
    const publishRuntimeEvent = (event) => {
        if (disposed)
            return;
        for (const listener of runtimeEventSubscribers) {
            try {
                listener(event);
            }
            catch {
                // UI listeners cannot interrupt authoritative runtime event delivery.
            }
        }
    };
    const controller = {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            subscribers.add(listener);
            return () => subscribers.delete(listener);
        },
        dispatch: (input) => handleInput(input),
        start: () => startDataRefresh(),
        dispose: () => dispose(),
        getControlCredential: () => controlLeaseManager.getControlCredential(),
        clearControlLeaseAfterServerRevocation: () => controlLeaseManager.clearAfterServerRevocation(),
        setRealtimeStatus: (status) => {
            const previousStatus = realtimeStatus;
            realtimeStatus = status;
            if (status === 'unauthorized')
                controlLeaseManager.release();
            if (status === 'restored' ||
                (status === 'connected' && ['reconnecting', 'disconnected', 'failed_reconnect'].includes(previousStatus))) {
                void productionManager?.load(true);
            }
            publish();
        },
        setParticipants: (summary) => {
            participantSummary = summary;
            publish();
        },
        setLocalShipAssigned: (assigned) => {
            localShipAssigned = assigned;
            if (!assigned)
                controlLeaseManager.release();
            publish();
        },
        subscribeMmoommRuntimeEvent: (type, listener) => {
            const handler = (event) => {
                if (event.type === type)
                    listener(event.payload);
            };
            runtimeEventSubscribers.add(handler);
            return () => runtimeEventSubscribers.delete(handler);
        },
        publishMmoommRuntimeEvent: (event) => publishRuntimeEvent(event)
    };
    const setMiningTarget = (code, nextHoverCode = hoverCode) => {
        targetCode = code;
        hoverCode = nextHoverCode;
        options.mining?.setTarget(targetCode, hoverCode);
        if (!targetCode)
            targetState = null;
        publish();
    };
    const activate = (actionId) => {
        if (actionId === 'open-economy')
            return;
        if (actionId === 'open-gate-travel') {
            if (canOpenGateTravel())
                gateTravelManager?.open();
            return;
        }
        if (gateTravelManager?.activate(actionId))
            return;
        if (productionManager?.activate(actionId))
            return;
        if (missionManager?.activate(actionId))
            return;
        if (actionId === 'acquire-control') {
            controlLeaseManager.acquire();
            return;
        }
        if (actionId === 'release-control') {
            controlLeaseManager.release();
            return;
        }
        if (actionId === 'economy-retry') {
            economySummaryError = null;
            publish();
            void refreshEconomySummary();
            return;
        }
        if (actionId === 'economy-trade-sell' || actionId === 'economy-trade-buy') {
            void performTrade(actionId === 'economy-trade-sell' ? 'sell' : 'buy');
            return;
        }
        if (actionId === 'fire-mining') {
            void fireMining();
            return;
        }
        if (actionId === 'move-to-target') {
            if (!isControlAvailable())
                return;
            const target = options.sceneObjects.find((object) => object.id === options.targetObjectId);
            if (target)
                options.moveToTarget(target.position, target.id);
            return;
        }
        if (actionId === 'stop') {
            if (isControlAvailable())
                options.stop();
            return;
        }
        const cameraControls = {
            'camera-reset': 'reset',
            'camera-zoom-in': 'zoomIn',
            'camera-zoom-out': 'zoomOut',
            'camera-rotate-left': 'rotateLeft',
            'camera-rotate-right': 'rotateRight'
        };
        const cameraControl = cameraControls[actionId];
        if (cameraControl)
            options.cameraControl(cameraControl);
    };
    const handleInput = (input) => {
        if (disposed)
            return;
        if (input.type === 'activate') {
            activate(input.actionId);
            return;
        }
        if (input.type === 'select') {
            if (input.panelId === 'gate-destinations') {
                gateTravelManager?.select(input.value);
                return;
            }
            if (input.panelId.startsWith('production-')) {
                productionManager?.select(input.panelId, input.value);
                return;
            }
            if (input.panelId === 'visual-variants' && options.visualLabScene?.variants?.some((variant) => variant.slug === input.value)) {
                selectedVariant = input.value;
                options.focusVariant?.(input.value);
                publish();
            }
            return;
        }
        if (input.type === 'change-field') {
            if (input.fieldId === 'sell-quantity')
                sellQuantity = input.value;
            else if (input.fieldId === 'buy-quantity')
                buyQuantity = input.value;
            else if (input.fieldId.startsWith('production-batches:')) {
                productionManager?.setBatchCount(input.fieldId.slice('production-batches:'.length), input.value);
                return;
            }
            else
                return;
            publish();
            return;
        }
        if (input.type === 'camera-drag') {
            options.cameraDrag(input.deltaX, input.deltaY);
            return;
        }
        if (input.type === 'dismiss-alert') {
            if (input.alertId === 'mining-error') {
                miningAlert = null;
                publish();
            }
            return;
        }
        if (input.type === 'keyboard') {
            const key = input.key.toLowerCase();
            const action = snapshot.actions.find((candidate) => candidate.shortcut?.toLowerCase() === key);
            if (action && !action.disabled)
                activate(action.id);
            else if (key === 'escape')
                activate('stop');
            else if (input.key === '=' || input.key === '+')
                activate('camera-zoom-in');
            else if (input.key === '_' || input.key === '-')
                activate('camera-zoom-out');
            return;
        }
        if (input.type !== 'canvas' || isVisualShowcase)
            return;
        if (input.gesture === 'hover') {
            const hit = options.mining?.pickAsteroidAt(input.clientX, input.clientY);
            if ((hit?.code ?? null) !== hoverCode)
                setMiningTarget(targetCode, hit?.code ?? null);
            return;
        }
        if (input.gesture === 'click') {
            const asteroid = options.runtimeAccessMode === 'member' ? options.mining?.pickAsteroidAt(input.clientX, input.clientY) : undefined;
            if (asteroid) {
                setMiningTarget(targetCode === asteroid.code ? null : asteroid.code);
                return;
            }
            if (!isControlAvailable())
                return;
            const picked = options.pickAt(input.clientX, input.clientY, false);
            if (picked?.objectId)
                options.moveToTarget(picked.point, picked.objectId);
            return;
        }
        if (!isControlAvailable())
            return;
        const picked = options.pickAt(input.clientX, input.clientY, true);
        if (picked && !picked.objectId)
            options.moveToTarget(picked.point);
    };
    const requestData = async (path, method, body, idempotencyKey, signal, queryParameters) => {
        const data = options.hostCapabilities.data;
        if (options.runtimeAccessMode !== 'member' || !data || !options.applicationId)
            throw new Error('Runtime data is unavailable.');
        const query = {
            ...(options.currentWorkspaceId?.trim() ? { workspaceId: options.currentWorkspaceId.trim() } : {}),
            ...queryParameters
        };
        return data.request({
            method,
            path,
            ...(Object.keys(query).length > 0 ? { query } : {}),
            ...(body !== undefined ? { body } : {}),
            ...(idempotencyKey ? { idempotencyKey } : {})
        }, signal);
    };
    const controlLeaseManager = (0, widgetControlLease_js_1.createWidgetControlLeaseManager)({
        ...(options.widgetId === undefined ? {} : { widgetId: options.widgetId }),
        canAcquireFromContext: () => options.runtimeAccessMode === 'member' &&
            Boolean(options.applicationId && options.widgetId && options.hostCapabilities.data) &&
            isRealtimeControlChannelAvailable(),
        isControlSessionAvailable,
        isDisposed: () => disposed,
        createUuidV7: () => options.hostCapabilities.createUuidV7(),
        requestCommand: (request, widgetId) => requestData('/mmoomm/commands', 'POST', request, request.operationId, undefined, { widgetId }),
        publish
    });
    if (canOpenGateTravel()) {
        gateTravelManager = (0, gateTravel_js_1.createMmoommGateTravelManager)({
            canTravel: () => canOpenGateTravel() && isControlSessionAvailable(),
            createUuidV7: () => options.hostCapabilities.createUuidV7(),
            requestCatalog: (collectionCodename, signal) => requestData('/datasources/records/union', 'POST', {
                datasource: {
                    kind: 'records.union',
                    targets: [{ objectCollectionCodename: collectionCodename }],
                    projectedFields: collectionCodename === 'FlightGate'
                        ? ['Code', 'NameEn', 'NameRu', 'RouteCode', 'WorldId', 'DestinationWorldId']
                        : ['Code', 'NameEn', 'NameRu']
                },
                limit: 1000,
                offset: 0
            }, undefined, signal),
            requestCommand: (command) => requestData('/mmoomm/commands', 'POST', command, command.operationId, undefined, { widgetId: options.widgetId }),
            publish
        });
    }
    productionManager = (0, productionWidgetController_js_1.createMmoommProductionManager)({
        canUseHost: canUseProductionHost,
        createUuidV7: () => options.hostCapabilities.createUuidV7(),
        requestCatalog: (collection, signal) => requestData('/datasources/records/union', 'POST', {
            datasource: {
                kind: 'records.union',
                targets: [{ objectCollectionCodename: collection }],
                projectedFields: collection === 'ProductionFacility'
                    ? ['OwnerUserId', 'WorldId']
                    : collection === 'ProductionState'
                        ? ['OwnerUserId', 'FacilityId', 'WorldId', 'Revision', 'StateJson']
                        : ['Code', 'NameEn', 'NameRu']
            },
            limit: 1000,
            offset: 0
        }, undefined, signal),
        requestCommand: (command) => requestData('/mmoomm/commands', 'POST', command, command.operationId, undefined, { widgetId: options.widgetId }),
        publish
    });
    missionManager = (0, missionWidgetController_js_1.createMmoommMissionManager)({
        canUseHost: canUseMissionHost,
        createUuidV7: () => options.hostCapabilities.createUuidV7(),
        requestCommand: (command) => requestData('/mmoomm/commands', 'POST', command, command.operationId, undefined, { widgetId: options.widgetId }),
        publish
    });
    const unsubTargetState = options.mining?.onTargetStateChange((state) => {
        if (!state) {
            targetState = null;
        }
        else {
            targetState = {
                code: state.code,
                distanceMeters: state.distanceMeters,
                inRange: state.inRange
            };
        }
        publish();
    });
    const applyMiningState = (next) => {
        miningState = next;
        options.mining?.updateFromState(next.asteroids, next.constants.miningRadiusMeters);
        if (targetCode && !next.asteroids.some((asteroid) => asteroid.code === targetCode && asteroid.status === 'Active')) {
            setMiningTarget(null);
        }
        publish();
    };
    const refreshMiningState = async () => {
        if (disposed || options.runtimeAccessMode !== 'member' || !options.hostCapabilities.data || !options.applicationId)
            return;
        miningRequestController?.abort();
        const requestController = new AbortController();
        miningRequestController = requestController;
        try {
            const parsed = mmoomm_contracts_1.economyMiningStateSchema.safeParse(await requestData('/economy/mining/state', 'GET', undefined, undefined, requestController.signal));
            if (parsed.success && !disposed && !requestController.signal.aborted && miningRequestController === requestController) {
                applyMiningState(parsed.data);
            }
        }
        catch {
            // The canvas keeps its last valid mining snapshot during transient failures.
        }
        finally {
            if (!disposed && miningRequestController === requestController && !requestController.signal.aborted) {
                const interval = miningState?.constants.statePollMs ?? 2000;
                miningTimer = setTimeout(() => void refreshMiningState(), interval);
            }
        }
    };
    const refreshEconomySummary = async () => {
        if (disposed || options.runtimeAccessMode !== 'member' || !options.hostCapabilities.data || !options.applicationId)
            return;
        summaryRequestController?.abort();
        const requestController = new AbortController();
        summaryRequestController = requestController;
        try {
            const parsed = mmoomm_contracts_1.economySummarySchema.safeParse(await requestData('/economy/summary', 'GET', undefined, undefined, requestController.signal));
            if (parsed.success && !disposed && !requestController.signal.aborted && summaryRequestController === requestController) {
                economySummary = parsed.data;
                economySummaryError = null;
                cargoUsedOverride = null;
                publish();
            }
            else if (!parsed.success && !disposed && !requestController.signal.aborted && summaryRequestController === requestController) {
                economySummaryError = (0, widgetControllerText_js_1.tradeErrorText)(new Error('Economy summary response validation failed.'));
                publish();
            }
        }
        catch (error) {
            if (!disposed && !requestController.signal.aborted && summaryRequestController === requestController) {
                economySummaryError = (0, widgetControllerText_js_1.tradeErrorText)(error);
                publish();
            }
        }
        finally {
            if (!disposed && summaryRequestController === requestController && !requestController.signal.aborted) {
                summaryTimer = setTimeout(() => void refreshEconomySummary(), 15_000);
            }
        }
    };
    const performTrade = async (side) => {
        const data = options.hostCapabilities.data;
        const summary = economySummary;
        if (disposed || options.runtimeAccessMode !== 'member' || !data || !options.applicationId || !summary?.atStation || tradePending) {
            return;
        }
        const entry = summary.market.find((marketEntry) => marketEntry.side === side);
        const quantity = (0, widgetControllerText_js_1.parseTradeQuantity)(side === 'sell' ? sellQuantity : buyQuantity);
        if (!entry || quantity === null)
            return;
        tradePending = true;
        tradeFeedback = null;
        const requestController = new AbortController();
        tradeRequestController = requestController;
        publish();
        try {
            const raw = await requestData(`/economy/${side}`, 'POST', { nomenclatureCode: entry.nomenclatureCode, quantity }, options.hostCapabilities.createUuidV7(), requestController.signal);
            if (disposed || requestController.signal.aborted)
                return;
            const parsed = mmoomm_contracts_1.economyTradeResponseSchema.safeParse(raw);
            if (!parsed.success)
                throw new Error('Economy trade response validation failed.');
            const usedKg = parsed.data.cargo.reduce((total, cargoEntry) => total + cargoEntry.massKg, 0);
            if (economySummary) {
                economySummary = {
                    ...economySummary,
                    wallet: { ...economySummary.wallet, balance: parsed.data.walletBalance },
                    cargo: parsed.data.cargo,
                    capacity: { ...economySummary.capacity, usedKg }
                };
            }
            if (miningAlert?.code === 'ECONOMY_CAPACITY_EXCEEDED' && usedKg < summary.capacity.maxKg)
                miningAlert = null;
            cargoUsedOverride = usedKg;
            tradeFeedback = {
                tone: 'success',
                message: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.tradeSuccess', 'Trade completed.')
            };
            void Promise.resolve()
                .then(() => data.invalidateQueryFamily(widgetControllerText_js_1.queryKeyPrefix))
                .catch(() => undefined);
            publish();
            await refreshEconomySummary();
        }
        catch (error) {
            if (disposed || requestController.signal.aborted)
                return;
            tradeFeedback = { tone: 'error', message: (0, widgetControllerText_js_1.tradeErrorText)(error) };
        }
        finally {
            if (tradeRequestController === requestController) {
                tradeRequestController = null;
                tradePending = false;
                publish();
            }
        }
    };
    const startDataRefresh = () => {
        if (started ||
            disposed ||
            isVisualShowcase ||
            options.runtimeAccessMode !== 'member' ||
            !options.applicationId ||
            !options.hostCapabilities.data) {
            return;
        }
        started = true;
        void refreshMiningState();
        void refreshEconomySummary();
        void productionManager?.load();
        void missionManager?.load();
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', handleVisibilityChange);
        }
    };
    const handleVisibilityChange = () => {
        if (typeof document === 'undefined')
            return;
        if (document.visibilityState === 'hidden') {
            controlLeaseManager.release();
            return;
        }
        if (disposed || !started)
            return;
        if (miningTimer)
            clearTimeout(miningTimer);
        if (summaryTimer)
            clearTimeout(summaryTimer);
        void refreshMiningState();
        void refreshEconomySummary();
        void productionManager?.load(true);
        void missionManager?.load(true);
    };
    const fireMining = async () => {
        if (disposed ||
            options.runtimeAccessMode !== 'member' ||
            !options.hostCapabilities.data ||
            !targetCode ||
            !isControlAvailable() ||
            Date.now() < cooldownUntil ||
            miningPending) {
            return;
        }
        miningPending = true;
        const requestController = new AbortController();
        miningFireRequestController = requestController;
        miningAlert = null;
        publish();
        try {
            const raw = await requestData('/economy/mining/fire', 'POST', { asteroidCode: targetCode }, options.hostCapabilities.createUuidV7(), requestController.signal);
            if (disposed || requestController.signal.aborted)
                return;
            const parsed = mmoomm_contracts_1.economyMineResponseSchema.safeParse(raw);
            if (!parsed.success)
                throw new Error('Mining response validation failed.');
            applyMiningFireResult(parsed.data);
        }
        catch (error) {
            if (disposed || requestController.signal.aborted)
                return;
            miningAlert = {
                code: (0, widgetControllerText_js_1.resolveErrorCode)(error),
                fallback: 'The request could not be completed.'
            };
        }
        finally {
            if (miningFireRequestController === requestController) {
                miningFireRequestController = null;
                miningPending = false;
                publish();
            }
        }
    };
    const applyMiningFireResult = (response) => {
        miningAlert = null;
        if (miningState) {
            const asteroids = miningState.asteroids.map((asteroid) => asteroid.code === response.asteroid.code
                ? { ...asteroid, remainingQuantityKg: response.asteroid.remainingQuantityKg, status: response.asteroid.status }
                : asteroid);
            miningState = { ...miningState, asteroids };
            options.mining?.updateFromState(asteroids, miningState.constants.miningRadiusMeters);
        }
        cargoUsedOverride = response.cargo.usedKg;
        if (response.asteroid.status === 'Depleted')
            setMiningTarget(null);
        options.mining?.playMiningFireEffect({
            asteroidCode: response.asteroid.code,
            chunkMassesKg: response.chunks.map((chunk) => chunk.massKg),
            lifetimeMs: miningState?.constants.chunkVisualLifetimeMs ?? 900,
            reducedMotion: (0, widgetControllerText_js_1.isReducedMotion)()
        });
        cooldownUntil = Date.now() + (miningState?.constants.miningCooldownMs ?? 350) + 50;
        if (cooldownTimer)
            clearTimeout(cooldownTimer);
        cooldownTimer = setTimeout(() => {
            cooldownUntil = 0;
            publish();
        }, Math.max(0, cooldownUntil - Date.now()));
        void Promise.resolve()
            .then(() => options.hostCapabilities.data?.invalidateQueryFamily(widgetControllerText_js_1.queryKeyPrefix))
            .catch(() => undefined);
        void missionManager?.load(true);
        publish();
    };
    const dispose = () => {
        if (disposed)
            return;
        controlLeaseManager.release();
        gateTravelManager?.dispose();
        productionManager?.dispose();
        missionManager?.dispose();
        disposed = true;
        controlLeaseManager.clearTimers();
        if (miningTimer)
            clearTimeout(miningTimer);
        if (summaryTimer)
            clearTimeout(summaryTimer);
        if (cooldownTimer)
            clearTimeout(cooldownTimer);
        miningRequestController?.abort();
        summaryRequestController?.abort();
        miningFireRequestController?.abort();
        tradeRequestController?.abort();
        if (typeof document !== 'undefined')
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        unsubTargetState?.();
        subscribers.clear();
        runtimeEventSubscribers.clear();
    };
    // Bind handlers after their declarations so the controller always observes
    // the same immutable snapshot reference until the product publishes a change.
    snapshot = buildSnapshot();
    return controller;
};
exports.createMmoommWidgetController = createMmoommWidgetController;
//# sourceMappingURL=widgetController.js.map