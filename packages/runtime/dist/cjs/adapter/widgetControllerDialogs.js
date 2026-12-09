"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMmoommWidgetDialogs = void 0;
const widgetControllerText_js_1 = require("./widgetControllerText.js");
const buildMmoommWidgetDialogs = (context) => {
    if (context.runtimeAccessMode !== 'member' || context.isVisualShowcase)
        return [];
    const sections = [];
    const relatedDialogs = [
        ...(context.canOpenGateTravel && context.gateTravelDialog ? [context.gateTravelDialog] : []),
        ...(context.productionDialog ? [context.productionDialog] : [])
    ];
    if (!context.economySummary) {
        const message = context.economySummaryError ??
            (context.canRequestEconomy
                ? (0, widgetControllerText_js_1.localized)('runtime.loading', 'Loading economy…')
                : (0, widgetControllerText_js_1.localized)('runtime.economyErrors.generic', 'The trade could not be completed. Try again in a moment.'));
        sections.push({
            id: 'economy-summary',
            rows: [
                {
                    id: 'economy-summary-status',
                    label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.title', 'Economy'),
                    value: message,
                    tone: context.economySummaryError || !context.canRequestEconomy ? 'error' : 'info'
                }
            ],
            ...(context.economySummaryError && context.canRequestEconomy
                ? { actions: [{ id: 'economy-retry', label: (0, widgetControllerText_js_1.localized)('runtime.retry', 'Retry') }] }
                : {})
        });
        return [
            {
                id: 'economy',
                title: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.title', 'Economy'),
                closeLabel: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.close', 'Close'),
                sections
            },
            ...relatedDialogs
        ];
    }
    const summary = context.economySummary;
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
        const display = (language) => quantity +
            ' ' +
            (itemUnit.localized?.[language] ?? itemUnit.defaultValue) +
            ' (' +
            mass +
            ' ' +
            (massUnit.localized?.[language] ?? massUnit.defaultValue) +
            ')';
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
        const quantity = side === 'sell' ? context.sellQuantity : context.buyQuantity;
        const quantityInvalid = quantity.trim() !== '' && (0, widgetControllerText_js_1.parseTradeQuantity)(quantity) === null;
        const tradeDisabledMessage = !summary.atStation
            ? (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.outOfStationTooltip', 'Approach a station to trade.')
            : null;
        fields.push({
            id: side + '-quantity',
            label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.' + side + 'QuantityLabel', side === 'sell' ? 'Sell quantity' : 'Buy quantity'),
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
            id: 'economy-trade-' + side,
            label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.' + side, side === 'sell' ? 'Sell' : 'Buy'),
            disabled: !summary.atStation || context.tradePending || quantity.trim() === '' || quantityInvalid || !context.canRequestEconomy
        });
    }
    const marketRows = summary.market.map((entry) => {
        const price = (0, widgetControllerText_js_1.formatAmount)(entry.price);
        const unit = (0, widgetControllerText_js_1.unitLabel)(entry.unit);
        const currency = summary.wallet.currency;
        const display = (language) => price + ' ' + currency + ' / ' + (unit.localized?.[language] ?? unit.defaultValue);
        return {
            id: entry.side + ':' + entry.nomenclatureCode,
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
    if (context.economySummaryError) {
        sections.push({
            id: 'economy-summary-error',
            rows: [
                {
                    id: 'summary-error',
                    label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.market', 'Market'),
                    value: context.economySummaryError,
                    tone: 'error'
                }
            ],
            actions: [{ id: 'economy-retry', label: (0, widgetControllerText_js_1.localized)('runtime.retry', 'Retry') }]
        });
    }
    if (context.tradeFeedback) {
        sections.push({
            id: 'trade-feedback',
            rows: [
                {
                    id: 'trade-result',
                    label: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.market', 'Market'),
                    value: context.tradeFeedback.message,
                    tone: context.tradeFeedback.tone
                }
            ]
        });
    }
    const operationRows = summary.operations.map((operation) => {
        const operationTypeKey = widgetControllerText_js_1.OPERATION_TYPE_KEYS[operation.type];
        const operationLabel = operationTypeKey
            ? (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.operationTypes.' + operationTypeKey, operation.type)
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
        },
        ...relatedDialogs
    ];
};
exports.buildMmoommWidgetDialogs = buildMmoommWidgetDialogs;
//# sourceMappingURL=widgetControllerDialogs.js.map