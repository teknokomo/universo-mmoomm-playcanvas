"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.unitLabel = exports.tradeErrorText = exports.textValue = exports.resolveErrorCode = exports.queryKeyPrefix = exports.parseTradeQuantity = exports.nomenclatureLabel = exports.localized = exports.isReducedMotion = exports.formatOperationTimestamp = exports.formatCurrencyAmount = exports.formatAmount = exports.UNIT_LABEL_KEYS = exports.STATUS_TEXT = exports.OPERATION_TYPE_KEYS = exports.NOMENCLATURE_LABEL_KEYS = exports.CAMERA_ACTIONS = void 0;
const MMOOMM_LOCALIZED_TEXT = {
    'playcanvasCanvas.participantsLabel': { en: 'Ships', ru: 'Корабли' },
    'playcanvasCanvas.gameplayHint': {
        en: 'Your ship is blue; the amber ring is a station. Select a rock, then fire the mining laser. Fly to the station to trade.',
        ru: 'Ваш корабль синий, янтарное кольцо — станция. Выберите астероид и включите добычный лазер. Для торговли подлетите к станции.'
    },
    'playcanvasCanvas.openEconomy': { en: 'Economy', ru: 'Экономика' },
    'playcanvasCanvas.gateTravel.open': { en: 'Gate travel', ru: 'Перелёт через врата' },
    'playcanvasCanvas.mining.fire': { en: 'Fire mining laser', ru: 'Огонь добычного лазера' },
    'playcanvasCanvas.mining.needTarget': {
        en: 'Select an asteroid',
        ru: 'Выберите астероид'
    },
    'playcanvasCanvas.mining.cooldown': { en: 'Laser is recharging', ru: 'Лазер перезаряжается' },
    'playcanvasCanvas.mining.cargo': { en: 'Cargo: {{used}} / {{max}} kg', ru: 'Груз: {{used}} / {{max}} кг' },
    'playcanvasCanvas.mining.cargoPending': { en: 'Cargo: …', ru: 'Груз: …' },
    'playcanvasCanvas.mining.cargoNearFull': {
        en: 'Cargo almost full — sell ore at the station',
        ru: 'Трюм почти полон — продайте руду на станции'
    },
    'playcanvasCanvas.mining.targetInfo': {
        en: '{{name}} — {{distance}} m ({{range}})',
        ru: '{{name}} — {{distance}} м ({{range}})'
    },
    'playcanvasCanvas.mining.inRange': { en: 'in range', ru: 'в радиусе' },
    'playcanvasCanvas.mining.outOfRange': { en: 'out of range', ru: 'вне радиуса' },
    'playcanvasCanvas.mining.sellOre': { en: 'Sell ore', ru: 'Продать руду' },
    'playcanvasCanvas.moveToTarget': { en: 'Move to target', ru: 'Лететь к цели' },
    'playcanvasCanvas.stop': { en: 'Stop', ru: 'Остановить' },
    'playcanvasCanvas.resetCamera': { en: 'Reset camera', ru: 'Сбросить камеру' },
    'playcanvasCanvas.zoomIn': { en: 'Zoom in', ru: 'Приблизить' },
    'playcanvasCanvas.zoomOut': { en: 'Zoom out', ru: 'Отдалить' },
    'playcanvasCanvas.rotateLeft': { en: 'Rotate left', ru: 'Повернуть влево' },
    'playcanvasCanvas.rotateRight': { en: 'Rotate right', ru: 'Повернуть вправо' },
    'playcanvasCanvas.visualLab.staticMode': { en: 'Static visual lab', ru: 'Статическая визуальная лаборатория' },
    'playcanvasCanvas.visualLab.variants': { en: 'Visual variants', ru: 'Визуальные варианты' },
    'playcanvasCanvas.visualLab.selectedVariant': {
        en: 'Selected: {{index}}. {{title}} · {{family}}',
        ru: 'Выбрано: {{index}}. {{title}} · {{family}}'
    },
    'playcanvasCanvas.visualLab.families.softWhiteLinkup': {
        en: 'Soft white linkup',
        ru: 'Мягкая белая связка'
    },
    'playcanvasCanvas.visualLab.families.typeGlow': { en: 'Type glow', ru: 'Типографическое свечение' },
    'playcanvasCanvas.visualLab.families.lowPolyRetrowave': {
        en: 'Low-poly retrowave',
        ru: 'Ретро-геометрия'
    },
    'playcanvasCanvas.visualLab.families.channelDegradation': {
        en: 'Channel degradation',
        ru: 'Деградация канала'
    },
    'playcanvasCanvas.visualLab.families.unknown': { en: 'Visual style', ru: 'Визуальный стиль' },
    'playcanvasCanvas.realtime.connecting': { en: 'Realtime connecting', ru: 'Подключение…' },
    'playcanvasCanvas.realtime.connected': { en: 'Realtime connected', ru: 'Подключено' },
    'playcanvasCanvas.realtime.reconnecting': { en: 'Realtime reconnecting', ru: 'Повторное подключение…' },
    'playcanvasCanvas.realtime.restored': { en: 'Realtime restored', ru: 'Соединение восстановлено' },
    'playcanvasCanvas.realtime.disconnected': { en: 'Realtime disconnected', ru: 'Соединение прервано' },
    'playcanvasCanvas.realtime.failed_reconnect': {
        en: 'Realtime reconnect failed',
        ru: 'Не удалось восстановить соединение'
    },
    'playcanvasCanvas.realtime.unavailable': { en: 'Realtime unavailable', ru: 'Недоступно' },
    'playcanvasCanvas.realtime.unauthorized': { en: 'Realtime unavailable', ru: 'Нет доступа' },
    'playcanvasCanvas.realtime.room_full': { en: 'Realtime room full', ru: 'Все места в комнате заняты' },
    'playcanvasCanvas.realtime.version_mismatch': { en: 'Realtime version mismatch', ru: 'Версии не совпадают' },
    'playcanvasCanvas.realtime.disconnectedDescription': {
        en: 'Realtime control is not connected.',
        ru: 'Управление движением недоступно без подключения.'
    },
    'playcanvasCanvas.realtime.reconnectingDescription': {
        en: 'Realtime control is reconnecting.',
        ru: 'Восстанавливаем подключение к управлению движением.'
    },
    'playcanvasCanvas.realtime.restoredDescription': {
        en: 'Realtime control was restored.',
        ru: 'Подключение к управлению движением восстановлено.'
    },
    'playcanvasCanvas.realtime.failedReconnectDescription': {
        en: 'Realtime control could not reconnect.',
        ru: 'Не удалось восстановить подключение к управлению движением.'
    },
    'playcanvasCanvas.realtime.unauthorizedDescription': {
        en: 'Realtime control is not available for your account.',
        ru: 'Управление в реальном времени недоступно для вашей учётной записи.'
    },
    'playcanvasCanvas.realtime.unavailableDescription': {
        en: 'Realtime control is unavailable for this application.',
        ru: 'Управление движением недоступно в этом приложении.'
    },
    'playcanvasCanvas.realtime.roomFullDescription': {
        en: 'Realtime room is full. Try again later.',
        ru: 'В комнате нет свободных мест. Попробуйте позже.'
    },
    'playcanvasCanvas.realtime.versionMismatchDescription': {
        en: 'Realtime version mismatch. Reload the application.',
        ru: 'Версия приложения изменилась. Перезагрузите приложение.'
    },
    'dashboard.widget.economy.title': { en: 'Economy', ru: 'Экономика' },
    'dashboard.widget.economy.wallet': { en: 'Wallet', ru: 'Баланс' },
    'dashboard.widget.economy.cargo': { en: 'Cargo', ru: 'Груз' },
    'dashboard.widget.economy.capacity': { en: 'Capacity', ru: 'Вместимость' },
    'dashboard.widget.economy.capacityValue': {
        en: 'Used {{used}} of {{max}} kg',
        ru: 'Занято {{used}} из {{max}} кг'
    },
    'dashboard.widget.economy.market': { en: 'Market', ru: 'Рынок' },
    'dashboard.widget.economy.atStationHint': {
        en: 'Docked at {{station}}. Market is available.',
        ru: 'Вы у станции {{station}}. Рынок доступен.'
    },
    'dashboard.widget.economy.outOfStationTooltip': {
        en: 'Approach a station to trade.',
        ru: 'Подойдите к станции'
    },
    'dashboard.widget.economy.noPermission': {
        en: 'You do not have permission to trade.',
        ru: 'У вас нет прав на совершение сделок.'
    },
    'dashboard.widget.economy.sellQuantityLabel': { en: 'Sell quantity', ru: 'Количество для продажи' },
    'dashboard.widget.economy.buyQuantityLabel': { en: 'Buy quantity', ru: 'Количество для покупки' },
    'dashboard.widget.economy.quantityHelper': {
        en: 'Enter the amount to trade.',
        ru: 'Укажите количество для сделки.'
    },
    'dashboard.widget.economy.quantityError': {
        en: 'Enter a quantity greater than zero.',
        ru: 'Укажите количество больше нуля.'
    },
    'dashboard.widget.economy.sell': { en: 'Sell', ru: 'Продать' },
    'dashboard.widget.economy.buy': { en: 'Buy', ru: 'Купить' },
    'dashboard.widget.economy.operations': { en: 'Recent operations', ru: 'Последние операции' },
    'dashboard.widget.economy.operationsEmpty': { en: 'No operations yet', ru: 'Операций пока нет' },
    'dashboard.widget.economy.tradeSuccess': { en: 'Trade completed.', ru: 'Сделка выполнена.' },
    'dashboard.widget.economy.close': { en: 'Close', ru: 'Закрыть' },
    'dashboard.widget.economy.operationTypes.starterGrant': { en: 'Starter grant', ru: 'Стартовый грант' },
    'dashboard.widget.economy.operationTypes.sell': { en: 'Sale', ru: 'Продажа' },
    'dashboard.widget.economy.operationTypes.buy': { en: 'Purchase', ru: 'Покупка' },
    'dashboard.widget.economy.operationTypes.mine': { en: 'Mining', ru: 'Добыча' },
    'dashboard.widget.economy.operationTypes.missionReward': { en: 'Mission reward', ru: 'Награда за миссию' },
    'dashboard.widget.economy.operationTypes.fee': { en: 'Fee', ru: 'Комиссия' },
    'dashboard.widget.economy.nomenclature.ore': { en: 'Ore', ru: 'Руда' },
    'dashboard.widget.economy.nomenclature.fuel': { en: 'Fuel', ru: 'Топливо' },
    'dashboard.widget.economy.units.kg': { en: 'Kg', ru: 'кг' },
    'dashboard.widget.economy.units.liter': { en: 'Liter', ru: 'л' },
    'dashboard.widget.economy.units.unit': { en: 'Unit', ru: 'шт' },
    'dashboard.widget.economy.units.m3': { en: 'M3', ru: 'м³' },
    'dashboard.widget.economy.massUnit': { en: 'kg', ru: 'кг' },
    'runtime.economyErrors.ECONOMY_NOT_AT_STATION': {
        en: 'Fly to a station and stay within its market radius to trade.',
        ru: 'Прилетите к станции и оставайтесь в пределах радиуса её рынка, чтобы торговать.'
    },
    'runtime.economyErrors.ECONOMY_UNKNOWN_NOMENCLATURE': {
        en: 'This goods item is not available on the market.',
        ru: 'Этот товар недоступен на рынке.'
    },
    'runtime.economyErrors.ECONOMY_INVALID_QUANTITY': {
        en: 'Enter a quantity greater than zero.',
        ru: 'Укажите количество больше нуля.'
    },
    'runtime.economyErrors.ECONOMY_INSUFFICIENT_CARGO': {
        en: 'Not enough cargo in the hold for this sale.',
        ru: 'В грузовом отсеке недостаточно товара для продажи.'
    },
    'runtime.economyErrors.ECONOMY_INSUFFICIENT_FUNDS': {
        en: 'Not enough funds in the wallet for this purchase.',
        ru: 'На кошельке недостаточно средств для этой покупки.'
    },
    'runtime.economyErrors.ECONOMY_CAPACITY_EXCEEDED': {
        en: 'This purchase would exceed the hold capacity.',
        ru: 'Эта покупка превысит вместимость грузового отсека.'
    },
    'runtime.economyErrors.ECONOMY_MARKET_DISABLED': {
        en: 'The station market is currently unavailable.',
        ru: 'Рынок станции сейчас недоступен.'
    },
    'runtime.economyErrors.ECONOMY_IDEMPOTENCY_CONFLICT': {
        en: 'This trade conflicts with a previous attempt. Reload the panel and try again.',
        ru: 'Эта сделка конфликтует с предыдущей попыткой. Обновите панель и повторите попытку.'
    },
    'runtime.economyErrors.ECONOMY_IDEMPOTENCY_KEY_INVALID': {
        en: 'The trade replay key has an invalid format. Retry the trade.',
        ru: 'Ключ повторного запроса сделки имеет неверный формат. Повторите сделку.'
    },
    'runtime.economyErrors.ECONOMY_POSTING_FAILED': {
        en: 'The trade could not be recorded. Try again in a moment.',
        ru: 'Не удалось записать сделку. Повторите попытку чуть позже.'
    },
    'runtime.economyErrors.MINING_INVALID_TARGET': {
        en: 'Click an asteroid to target it first.',
        ru: 'Сначала кликните по астероиду, чтобы выбрать цель.'
    },
    'runtime.economyErrors.MINING_TARGET_NOT_FOUND': {
        en: 'This asteroid is not available in the belt.',
        ru: 'Этот астероид недоступен в поясе.'
    },
    'runtime.economyErrors.MINING_NO_FLIGHT_SESSION': {
        en: 'Start a flight session before mining.',
        ru: 'Начните полёт, прежде чем добывать руду.'
    },
    'runtime.economyErrors.MINING_OUT_OF_RANGE': {
        en: 'The asteroid is too far away. Fly closer.',
        ru: 'Астероид слишком далеко. Подлетите ближе.'
    },
    'runtime.economyErrors.MINING_DEPLETED': { en: 'This asteroid is depleted.', ru: 'Этот астероид выработан.' },
    'runtime.economyErrors.MINING_COOLDOWN': { en: 'The mining laser is recharging.', ru: 'Добычный лазер перезаряжается.' },
    'runtime.economyErrors.MINING_INVALID_PAYLOAD': { en: 'The mining request is invalid.', ru: 'Некорректный запрос на добычу.' },
    'runtime.economyErrors.MINING_POSTING_FAILED': {
        en: 'The mining run could not be recorded. Try again in a moment.',
        ru: 'Не удалось записать добычу. Повторите попытку чуть позже.'
    },
    'runtime.economyErrors.generic': {
        en: 'The trade could not be completed. Try again in a moment.',
        ru: 'Не удалось завершить сделку. Попробуйте ещё раз чуть позже.'
    }
};
const localized = (key, defaultValue, values) => ({
    key,
    defaultValue,
    ...(values ? { values } : {}),
    ...(MMOOMM_LOCALIZED_TEXT[key] ? { localized: MMOOMM_LOCALIZED_TEXT[key] } : {})
});
exports.localized = localized;
const textValue = (defaultValue, translations) => ({
    key: '',
    defaultValue,
    ...(translations ? { localized: translations } : {})
});
exports.textValue = textValue;
const STATUS_TEXT = {
    connecting: localized('playcanvasCanvas.realtime.connecting', 'Connecting'),
    connected: localized('playcanvasCanvas.realtime.connected', 'Connected'),
    reconnecting: localized('playcanvasCanvas.realtime.reconnecting', 'Reconnecting'),
    restored: localized('playcanvasCanvas.realtime.restored', 'Restored'),
    disconnected: localized('playcanvasCanvas.realtime.disconnected', 'Disconnected'),
    failed_reconnect: localized('playcanvasCanvas.realtime.failed_reconnect', 'Reconnect failed'),
    unavailable: localized('playcanvasCanvas.realtime.unavailable', 'Unavailable'),
    unauthorized: localized('playcanvasCanvas.realtime.unauthorized', 'Unauthorized'),
    room_full: localized('playcanvasCanvas.realtime.room_full', 'Room full'),
    version_mismatch: localized('playcanvasCanvas.realtime.version_mismatch', 'Version mismatch')
};
exports.STATUS_TEXT = STATUS_TEXT;
const CAMERA_ACTIONS = [
    { id: 'camera-reset', label: localized('playcanvasCanvas.resetCamera', 'Reset camera'), icon: 'reset-view', disabled: false },
    { id: 'camera-zoom-in', label: localized('playcanvasCanvas.zoomIn', 'Zoom in'), icon: 'zoom-in', disabled: false, shortcut: '+' },
    { id: 'camera-zoom-out', label: localized('playcanvasCanvas.zoomOut', 'Zoom out'), icon: 'zoom-out', disabled: false, shortcut: '-' },
    {
        id: 'camera-rotate-left',
        label: localized('playcanvasCanvas.rotateLeft', 'Rotate left'),
        icon: 'rotate-left',
        disabled: false,
        shortcut: 'ArrowLeft'
    },
    {
        id: 'camera-rotate-right',
        label: localized('playcanvasCanvas.rotateRight', 'Rotate right'),
        icon: 'rotate-right',
        disabled: false,
        shortcut: 'ArrowRight'
    }
];
exports.CAMERA_ACTIONS = CAMERA_ACTIONS;
const resolveErrorCode = (error) => {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
    return typeof code === 'string' && /^(ECONOMY_|MINING_)/.test(code) ? code : null;
};
exports.resolveErrorCode = resolveErrorCode;
const isReducedMotion = () => {
    try {
        return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    catch {
        return false;
    }
};
exports.isReducedMotion = isReducedMotion;
const queryKeyPrefix = ['economy-summary'];
exports.queryKeyPrefix = queryKeyPrefix;
const NOMENCLATURE_LABEL_KEYS = { ORE: 'ore', FUEL: 'fuel' };
exports.NOMENCLATURE_LABEL_KEYS = NOMENCLATURE_LABEL_KEYS;
const UNIT_LABEL_KEYS = { Kg: 'kg', Liter: 'liter', Unit: 'unit', M3: 'm3' };
exports.UNIT_LABEL_KEYS = UNIT_LABEL_KEYS;
const OPERATION_TYPE_KEYS = {
    StarterGrant: 'starterGrant',
    Sell: 'sell',
    Buy: 'buy',
    Mine: 'mine',
    MissionReward: 'missionReward',
    Fee: 'fee'
};
exports.OPERATION_TYPE_KEYS = OPERATION_TYPE_KEYS;
const resolveFormattingLocale = () => {
    const documentLocale = typeof document !== 'undefined' ? document.documentElement?.lang.trim() : '';
    if (documentLocale)
        return documentLocale;
    const browserLocale = typeof navigator !== 'undefined' ? navigator.language.trim() : '';
    return browserLocale || 'en';
};
const parseTradeQuantity = (value) => {
    if (value.trim() === '')
        return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
exports.parseTradeQuantity = parseTradeQuantity;
const formatAmount = (value) => {
    try {
        return new Intl.NumberFormat(resolveFormattingLocale(), { maximumFractionDigits: 2 }).format(value);
    }
    catch {
        return value.toFixed(2);
    }
};
exports.formatAmount = formatAmount;
const formatCurrencyAmount = (value, currency) => {
    try {
        return new Intl.NumberFormat(resolveFormattingLocale(), {
            style: 'currency',
            currency,
            currencyDisplay: 'narrowSymbol',
            maximumFractionDigits: 2
        }).format(value);
    }
    catch {
        return `${formatAmount(value)} ${currency}`;
    }
};
exports.formatCurrencyAmount = formatCurrencyAmount;
const formatOperationTimestamp = (value) => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime()))
        return value;
    try {
        return new Intl.DateTimeFormat(resolveFormattingLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(date);
    }
    catch {
        return date.toISOString();
    }
};
exports.formatOperationTimestamp = formatOperationTimestamp;
const nomenclatureLabel = (code, fallbackName) => {
    const key = NOMENCLATURE_LABEL_KEYS[code];
    if (!key)
        return localized('', fallbackName);
    const fallback = key === 'ore' ? 'Ore' : 'Fuel';
    return localized(`dashboard.widget.economy.nomenclature.${key}`, fallback);
};
exports.nomenclatureLabel = nomenclatureLabel;
const unitLabel = (unit) => {
    const key = UNIT_LABEL_KEYS[unit];
    if (!key)
        return localized('', unit);
    const defaults = { kg: 'Kg', liter: 'Liter', unit: 'Unit', m3: 'M3' };
    return localized(`dashboard.widget.economy.units.${key}`, defaults[key] ?? unit);
};
exports.unitLabel = unitLabel;
const tradeErrorText = (error) => {
    const fallback = 'The trade could not be completed. Try again in a moment.';
    const code = resolveErrorCode(error);
    return code ? localized(`runtime.economyErrors.${code}`, fallback) : localized('runtime.economyErrors.generic', fallback);
};
exports.tradeErrorText = tradeErrorText;
//# sourceMappingURL=widgetControllerText.js.map