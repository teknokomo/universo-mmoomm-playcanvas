"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommWidgetController = void 0;
const mmoomm_contracts_1 = require("@teknokomo/mmoomm-contracts");
const contract_js_1 = require("../realtime/contract.js");
const widgetControllerText_js_1 = require("./widgetControllerText.js");
const createMmoommWidgetController = (options) => {
    const isVisualShowcase = Boolean(options.visualLabScene?.objects.length);
    const subscribers = new Set();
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
    let selectedVariant = options.visualLabScene?.variants?.[0]?.slug ?? options.visualLabScene?.objects[0]?.variant ?? null;
    const isControlAvailable = () => options.canControlScene && localShipAssigned && (0, contract_js_1.isMmoommRealtimeMovementEnabled)(realtimeStatus, options.canControlScene);
    const resolveMiningActionLabel = () => {
        if (!targetCode)
            return (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.needTarget', 'Click an asteroid to target it');
        if (Date.now() < cooldownUntil)
            return (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cooldown', 'Laser is recharging');
        return (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.fire', 'Fire mining laser');
    };
    const resolveActions = () => {
        if (isVisualShowcase)
            return widgetControllerText_js_1.CAMERA_ACTIONS;
        const movementEnabled = isControlAvailable();
        const actions = [];
        if (options.runtimeAccessMode === 'member') {
            actions.push({
                id: 'open-economy',
                label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.openEconomy', 'Economy'),
                icon: 'dialog',
                disabled: false,
                dialogId: 'economy'
            });
            actions.push({
                id: 'fire-mining',
                label: resolveMiningActionLabel(),
                icon: 'action',
                disabled: !movementEnabled || !targetCode || Date.now() < cooldownUntil || miningPending,
                shortcut: 'f'
            });
        }
        actions.push({
            id: 'move-to-target',
            label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.moveToTarget', 'Move to target'),
            icon: 'navigate',
            disabled: !movementEnabled,
            shortcut: 'Enter'
        }, {
            id: 'stop',
            label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.stop', 'Stop'),
            icon: 'stop',
            disabled: !movementEnabled,
            shortcut: 'Escape'
        }, ...widgetControllerText_js_1.CAMERA_ACTIONS);
        return actions;
    };
    const resolveHudItems = () => {
        if (options.runtimeAccessMode !== 'member' || isVisualShowcase)
            return [];
        const items = [];
        const capacityKg = economySummary?.capacity.maxKg ?? null;
        const cargoUsedKg = cargoUsedOverride ?? economySummary?.capacity.usedKg ?? null;
        items.push(cargoUsedKg !== null && capacityKg !== null
            ? {
                id: 'cargo',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cargo', 'Cargo: {{used}} / {{max}} kg', {
                    used: cargoUsedKg.toFixed(1),
                    max: capacityKg.toFixed(1)
                })
            }
            : { id: 'cargo', message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cargoPending', 'Cargo: …') });
        items.push({
            id: 'gameplay-hint',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.gameplayHint', 'Your ship is blue; the amber ring is a station. Select a rock, then fire the mining laser. Fly to the station to trade.')
        });
        if (capacityKg !== null && capacityKg > 0 && cargoUsedKg !== null && cargoUsedKg / capacityKg >= 0.9) {
            items.push({
                id: 'cargo-warning',
                tone: 'warning',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cargoNearFull', 'Cargo almost full — sell ore at the station')
            });
        }
        const target = miningState?.asteroids.find((asteroid) => asteroid.code === (targetState?.code ?? targetCode));
        if (target) {
            if (targetState) {
                items.push({
                    id: 'target',
                    message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.targetInfo', '{{name}} — {{distance}} m ({{range}})', {
                        name: target.name,
                        distance: targetState.distanceMeters ?? '—',
                        range: (0, widgetControllerText_js_1.localized)(targetState.inRange ? 'playcanvasCanvas.mining.inRange' : 'playcanvasCanvas.mining.outOfRange', targetState.inRange ? 'in range' : 'out of range')
                    })
                });
            }
            else {
                items.push({ id: 'target', message: { key: '', defaultValue: target.name } });
            }
        }
        return items;
    };
    const resolvePanels = () => {
        const scene = options.visualLabScene;
        if (!scene)
            return [];
        const variants = scene.variants ??
            Array.from(new Map(scene.objects.map((object, index) => [
                object.variant,
                { slug: object.variant, title: object.name, family: object.family, index: index + 1 }
            ])).values());
        if (variants.length === 0)
            return [];
        const selected = variants.find((variant) => variant.slug === selectedVariant);
        return [
            {
                id: 'visual-variants',
                label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.variants', 'Visual variants'),
                ...(selected
                    ? {
                        selectedSummary: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.selectedVariant', 'Selected: {{index}}. {{title}} · {{family}}', {
                            index: selected.index,
                            title: selected.title,
                            family: (0, widgetControllerText_js_1.localized)(`playcanvasCanvas.visualLab.families.${selected.family}`, selected.family)
                        })
                    }
                    : {}),
                choices: variants.map((variant) => ({
                    value: variant.slug,
                    label: (0, widgetControllerText_js_1.localized)(`playcanvasCanvas.visualLab.variants.${variant.slug}`, variant.title),
                    detail: (0, widgetControllerText_js_1.localized)(`playcanvasCanvas.visualLab.families.${variant.family}`, variant.family),
                    pressed: variant.slug === selectedVariant
                }))
            }
        ];
    };
    const resolveDialogs = () => {
        if (options.runtimeAccessMode !== 'member' || isVisualShowcase)
            return [];
        const sections = [];
        if (!economySummary) {
            const requestAvailable = Boolean(options.hostCapabilities.data && options.applicationId);
            const message = economySummaryError ??
                (requestAvailable
                    ? (0, widgetControllerText_js_1.localized)('runtime.loading', 'Loading economy…')
                    : (0, widgetControllerText_js_1.localized)('runtime.economyErrors.generic', 'The trade could not be completed. Try again in a moment.'));
            sections.push({
                id: 'economy-summary',
                rows: [
                    {
                        id: 'economy-summary-status',
                        label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.title', 'Economy'),
                        value: message,
                        tone: economySummaryError || !requestAvailable ? 'error' : 'info'
                    }
                ],
                ...(economySummaryError && requestAvailable
                    ? { actions: [{ id: 'economy-retry', label: (0, widgetControllerText_js_1.localized)('runtime.retry', 'Retry') }] }
                    : {})
            });
            return [
                {
                    id: 'economy',
                    title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.title', 'Economy'),
                    closeLabel: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.close', 'Close'),
                    sections
                }
            ];
        }
        const summary = economySummary;
        sections.push({
            id: 'wallet',
            rows: [
                {
                    id: 'wallet-balance',
                    label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.wallet', 'Wallet'),
                    value: (0, widgetControllerText_js_1.textValue)((0, widgetControllerText_js_1.formatCurrencyAmount)(summary.wallet.balance, summary.wallet.currency))
                }
            ]
        });
        const cargoRows = summary.cargo.map((entry) => {
            const itemUnit = (0, widgetControllerText_js_1.unitLabel)(entry.unit);
            const massUnit = (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.massUnit', 'kg');
            const quantity = (0, widgetControllerText_js_1.formatAmount)(entry.quantity);
            const mass = (0, widgetControllerText_js_1.formatAmount)(entry.massKg);
            const display = (language) => `${quantity} ${itemUnit.localized?.[language] ?? itemUnit.defaultValue} (${mass} ${massUnit.localized?.[language] ?? massUnit.defaultValue})`;
            return {
                id: entry.nomenclatureCode,
                label: (0, widgetControllerText_js_1.nomenclatureLabel)(entry.nomenclatureCode, entry.nomenclatureName),
                value: (0, widgetControllerText_js_1.textValue)(display('en'), { en: display('en'), ru: display('ru') })
            };
        });
        if (cargoRows.length === 0) {
            cargoRows.push({ id: 'cargo-empty', label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.cargo', 'Cargo'), value: (0, widgetControllerText_js_1.textValue)('—') });
        }
        sections.push({ id: 'cargo', title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.cargo', 'Cargo'), rows: cargoRows });
        const capacity = summary.capacity;
        const capacityValue = (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.capacityValue', 'Used {{used}} of {{max}} kg', {
            used: (0, widgetControllerText_js_1.formatAmount)(capacity.usedKg),
            max: (0, widgetControllerText_js_1.formatAmount)(capacity.maxKg)
        });
        sections.push({
            id: 'capacity',
            title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.capacity', 'Capacity'),
            rows: [{ id: 'capacity-value', label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.capacity', 'Capacity'), value: capacityValue }],
            progress: {
                value: Math.min(Math.max(capacity.usedKg, 0), Math.max(capacity.maxKg, 0)),
                max: Math.max(capacity.maxKg, 0),
                label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.capacity', 'Capacity')
            }
        });
        const entriesBySide = {};
        for (const entry of summary.market) {
            if (!entriesBySide[entry.side])
                entriesBySide[entry.side] = entry;
        }
        const fields = [];
        const actions = [];
        for (const side of ['sell', 'buy']) {
            const entry = entriesBySide[side];
            if (!entry)
                continue;
            const quantity = side === 'sell' ? sellQuantity : buyQuantity;
            const quantityInvalid = quantity.trim() !== '' && (0, widgetControllerText_js_1.parseTradeQuantity)(quantity) === null;
            const tradeDisabledMessage = !summary.atStation
                ? (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.outOfStationTooltip', 'Approach a station to trade.')
                : null;
            fields.push({
                id: `${side}-quantity`,
                label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.quantityLabel', 'Quantity'),
                value: quantity,
                type: 'number',
                min: 0,
                step: 0.1,
                disabled: tradeDisabledMessage !== null,
                error: quantityInvalid,
                helperText: quantityInvalid
                    ? (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.quantityError', 'Enter a quantity greater than zero.')
                    : tradeDisabledMessage ?? (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.quantityHelper', 'Enter the amount to trade.')
            });
            actions.push({
                id: `economy-trade-${side}`,
                label: (0, widgetControllerText_js_1.localized)(`dashboard.widget.economy.${side}`, side === 'sell' ? 'Sell' : 'Buy'),
                disabled: !summary.atStation ||
                    tradePending ||
                    quantity.trim() === '' ||
                    quantityInvalid ||
                    !options.hostCapabilities.data ||
                    !options.applicationId
            });
        }
        const marketRows = summary.market.map((entry) => {
            const price = (0, widgetControllerText_js_1.formatAmount)(entry.price);
            const unit = (0, widgetControllerText_js_1.unitLabel)(entry.unit);
            const currency = summary.wallet.currency;
            const display = (language) => `${price} ${currency} / ${unit.localized?.[language] ?? unit.defaultValue}`;
            return {
                id: `${entry.side}:${entry.nomenclatureCode}`,
                label: (0, widgetControllerText_js_1.nomenclatureLabel)(entry.nomenclatureCode, entry.nomenclatureName),
                value: (0, widgetControllerText_js_1.textValue)(display('en'), { en: display('en'), ru: display('ru') })
            };
        });
        if (marketRows.length === 0) {
            marketRows.push({ id: 'market-empty', label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.market', 'Market'), value: (0, widgetControllerText_js_1.textValue)('—') });
        }
        sections.push({
            id: 'market',
            title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.market', 'Market'),
            ...(summary.atStation && summary.stationName
                ? {
                    description: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.atStationHint', 'Docked at {{station}}. Market is available.', {
                        station: summary.stationName
                    })
                }
                : !summary.atStation
                    ? { description: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.outOfStationTooltip', 'Approach a station to trade.') }
                    : {}),
            rows: marketRows,
            fields,
            actions
        });
        if (economySummaryError) {
            sections.push({
                id: 'economy-summary-error',
                rows: [
                    {
                        id: 'summary-error',
                        label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.market', 'Market'),
                        value: economySummaryError,
                        tone: 'error'
                    }
                ],
                actions: [{ id: 'economy-retry', label: (0, widgetControllerText_js_1.localized)('runtime.retry', 'Retry') }]
            });
        }
        if (tradeFeedback) {
            sections.push({
                id: 'trade-feedback',
                rows: [
                    {
                        id: 'trade-result',
                        label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.market', 'Market'),
                        value: tradeFeedback.message,
                        tone: tradeFeedback.tone
                    }
                ]
            });
        }
        const operationRows = summary.operations.map((operation) => {
            const operationTypeKey = widgetControllerText_js_1.OPERATION_TYPE_KEYS[operation.type];
            const operationLabel = operationTypeKey
                ? (0, widgetControllerText_js_1.localized)(`dashboard.widget.economy.operationTypes.${operationTypeKey}`, operation.type)
                : (0, widgetControllerText_js_1.textValue)(operation.type.replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
            return {
                id: operation.id,
                label: operationLabel,
                value: (0, widgetControllerText_js_1.textValue)([
                    (0, widgetControllerText_js_1.formatAmount)(operation.quantity),
                    (0, widgetControllerText_js_1.formatCurrencyAmount)(operation.total, summary.wallet.currency),
                    (0, widgetControllerText_js_1.formatOperationTimestamp)(operation.occurredAt)
                ].join(' · '))
            };
        });
        if (operationRows.length === 0) {
            operationRows.push({
                id: 'operations-empty',
                label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.operationsEmpty', 'No operations yet'),
                value: (0, widgetControllerText_js_1.textValue)('—')
            });
        }
        sections.push({ id: 'operations', title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.operations', 'Recent operations'), rows: operationRows });
        return [
            {
                id: 'economy',
                title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.title', 'Economy'),
                closeLabel: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.close', 'Close'),
                sections
            }
        ];
    };
    const resolveAlerts = () => {
        const alerts = [];
        const realtimeAlerts = {
            unauthorized: {
                tone: 'error',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.unauthorizedDescription', 'Realtime control is not available for your account.')
            },
            room_full: {
                tone: 'warning',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.roomFullDescription', 'Realtime room is full. Try again later.')
            },
            version_mismatch: {
                tone: 'warning',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.versionMismatchDescription', 'Realtime version mismatch. Reload the application.')
            },
            unavailable: {
                tone: 'warning',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.unavailableDescription', 'Realtime control is unavailable for this application.')
            },
            reconnecting: {
                tone: 'info',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.reconnectingDescription', 'Realtime control is reconnecting.')
            },
            restored: {
                tone: 'success',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.restoredDescription', 'Realtime control was restored.')
            },
            failed_reconnect: {
                tone: 'warning',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.failedReconnectDescription', 'Realtime control could not reconnect.')
            },
            disconnected: {
                tone: 'warning',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.disconnectedDescription', 'Realtime control is not connected.')
            }
        };
        const realtimeAlert = isVisualShowcase ? null : realtimeAlerts[realtimeStatus] ?? null;
        if (realtimeAlert)
            alerts.push({ id: 'realtime-status', ...realtimeAlert, dismissible: false });
        if (miningAlert) {
            const message = miningAlert.code
                ? (0, widgetControllerText_js_1.localized)(`runtime.economyErrors.${miningAlert.code}`, miningAlert.fallback)
                : (0, widgetControllerText_js_1.localized)('runtime.economyErrors.generic', 'The request could not be completed.');
            alerts.push({
                id: 'mining-error',
                tone: 'error',
                message,
                dismissible: true,
                ...(miningAlert.code === 'ECONOMY_CAPACITY_EXCEEDED'
                    ? { action: { id: 'open-economy', label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.sellOre', 'Sell ore') } }
                    : {})
            });
        }
        return alerts;
    };
    let snapshot;
    const buildSnapshot = () => ({
        status: isVisualShowcase
            ? {
                id: 'static',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.staticMode', 'Static visual lab'),
                tone: 'default',
                testId: 'playcanvas-runtime-mode-status'
            }
            : {
                id: realtimeStatus,
                message: widgetControllerText_js_1.STATUS_TEXT[realtimeStatus],
                tone: realtimeStatus === 'unauthorized' || realtimeStatus === 'disconnected' || realtimeStatus === 'failed_reconnect'
                    ? 'error'
                    : realtimeStatus === 'restored'
                        ? 'success'
                        : realtimeStatus === 'connecting' || realtimeStatus === 'reconnecting'
                            ? 'info'
                            : realtimeStatus === 'unavailable' || realtimeStatus === 'room_full' || realtimeStatus === 'version_mismatch'
                                ? 'warning'
                                : 'default',
                testId: 'playcanvas-realtime-status'
            },
        participants: participantSummary,
        ...(!isVisualShowcase ? { participantLabel: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.participantsLabel', 'Ships') } : {}),
        showViewOnly: !isVisualShowcase &&
            (realtimeStatus === 'connected' || realtimeStatus === 'restored') &&
            (!options.canControlScene || !localShipAssigned),
        actions: resolveActions(),
        hud: { visible: options.runtimeAccessMode === 'member' && !isVisualShowcase, items: resolveHudItems() },
        panels: resolvePanels(),
        dialogs: resolveDialogs(),
        alerts: resolveAlerts()
    });
    const publish = () => {
        if (disposed)
            return;
        snapshot = buildSnapshot();
        for (const listener of subscribers)
            listener();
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
        setRealtimeStatus: (status) => {
            realtimeStatus = status;
            publish();
        },
        setParticipants: (summary) => {
            participantSummary = summary;
            publish();
        },
        setLocalShipAssigned: (assigned) => {
            localShipAssigned = assigned;
            publish();
        }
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
            if (input.panelId !== 'visual-variants' || !options.visualLabScene?.variants?.some((variant) => variant.slug === input.value))
                return;
            selectedVariant = input.value;
            options.focusVariant?.(input.value);
            publish();
            return;
        }
        if (input.type === 'change-field') {
            if (input.fieldId === 'sell-quantity')
                sellQuantity = input.value;
            else if (input.fieldId === 'buy-quantity')
                buyQuantity = input.value;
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
    const requestData = async (path, method, body, idempotencyKey, signal) => {
        const data = options.hostCapabilities.data;
        if (options.runtimeAccessMode !== 'member' || !data || !options.applicationId)
            throw new Error('Runtime data is unavailable.');
        return data.request({
            method,
            path,
            ...(options.currentWorkspaceId?.trim() ? { query: { workspaceId: options.currentWorkspaceId.trim() } } : {}),
            ...(body !== undefined ? { body } : {}),
            ...(idempotencyKey ? { idempotencyKey } : {})
        }, signal);
    };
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
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', handleVisibilityChange);
        }
    };
    const handleVisibilityChange = () => {
        if (typeof document === 'undefined' || document.visibilityState === 'hidden' || disposed || !started)
            return;
        if (miningTimer)
            clearTimeout(miningTimer);
        if (summaryTimer)
            clearTimeout(summaryTimer);
        void refreshMiningState();
        void refreshEconomySummary();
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
        publish();
    };
    const dispose = () => {
        if (disposed)
            return;
        disposed = true;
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
    };
    // Bind handlers after their declarations so the controller always observes
    // the same immutable snapshot reference until the product publishes a change.
    snapshot = buildSnapshot();
    return controller;
};
exports.createMmoommWidgetController = createMmoommWidgetController;
//# sourceMappingURL=widgetController.js.map