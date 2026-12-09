import type { EconomyMarketSide, EconomySummary } from '@teknokomo/mmoomm-contracts'
import type {
  PlayCanvasWidgetDialogModel,
  PlayCanvasWidgetDialogSection,
  PlayCanvasWidgetText,
  PlayCanvasWidgetViewModel
} from '@teknokomo/platformo-react-contracts/playcanvas/host'
import {
  OPERATION_TYPE_KEYS,
  formatAmount,
  formatCurrencyAmount,
  formatOperationTimestamp,
  localized,
  nomenclatureLabel,
  parseTradeQuantity,
  textValue,
  unitLabel
} from './widgetControllerText.js'

export interface MmoommWidgetDialogContext {
  runtimeAccessMode: 'member' | 'public'
  isVisualShowcase: boolean
  canRequestEconomy: boolean
  canOpenGateTravel: boolean
  gateTravelDialog: PlayCanvasWidgetDialogModel | null
  productionDialog: PlayCanvasWidgetDialogModel | null
  economySummary: EconomySummary | null
  economySummaryError: PlayCanvasWidgetText | null
  buyQuantity: string
  sellQuantity: string
  tradePending: boolean
  tradeFeedback: Readonly<{ tone: 'error' | 'success'; message: PlayCanvasWidgetText }> | null
}

export const buildMmoommWidgetDialogs = (context: MmoommWidgetDialogContext): PlayCanvasWidgetViewModel['dialogs'] => {
  if (context.runtimeAccessMode !== 'member' || context.isVisualShowcase) return []

  const sections: PlayCanvasWidgetDialogSection[] = []
  const relatedDialogs = [
    ...(context.canOpenGateTravel && context.gateTravelDialog ? [context.gateTravelDialog] : []),
    ...(context.productionDialog ? [context.productionDialog] : [])
  ]
  if (!context.economySummary) {
    const message =
      context.economySummaryError ??
      (context.canRequestEconomy
        ? localized('runtime.loading', 'Loading economy…')
        : localized('runtime.economyErrors.generic', 'The trade could not be completed. Try again in a moment.'))
    sections.push({
      id: 'economy-summary',
      rows: [
        {
          id: 'economy-summary-status',
          label: localized('dashboard.widget.economy.title', 'Economy'),
          value: message,
          tone: context.economySummaryError || !context.canRequestEconomy ? 'error' : 'info'
        }
      ],
      ...(context.economySummaryError && context.canRequestEconomy
        ? { actions: [{ id: 'economy-retry', label: localized('runtime.retry', 'Retry') }] }
        : {})
    })
    return [
      {
        id: 'economy',
        title: localized('dashboard.widget.economy.title', 'Economy'),
        closeLabel: localized('dashboard.widget.economy.close', 'Close'),
        sections
      },
      ...relatedDialogs
    ]
  }

  const summary = context.economySummary
  sections.push({
    id: 'wallet',
    rows: [
      {
        id: 'wallet-balance',
        label: localized('dashboard.widget.economy.wallet', 'Wallet'),
        value: textValue(formatCurrencyAmount(summary.wallet.balance, summary.wallet.currency))
      }
    ]
  })

  const cargoRows = summary.cargo.map((entry) => {
    const itemUnit = unitLabel(entry.unit)
    const massUnit = localized('dashboard.widget.economy.massUnit', 'kg')
    const quantity = formatAmount(entry.quantity)
    const mass = formatAmount(entry.massKg)
    const display = (language: 'en' | 'ru'): string =>
      quantity +
      ' ' +
      (itemUnit.localized?.[language] ?? itemUnit.defaultValue) +
      ' (' +
      mass +
      ' ' +
      (massUnit.localized?.[language] ?? massUnit.defaultValue) +
      ')'
    return {
      id: entry.nomenclatureCode,
      label: nomenclatureLabel(entry.nomenclatureCode, entry.nomenclatureName),
      value: textValue(display('en'), { en: display('en'), ru: display('ru') })
    }
  })
  if (cargoRows.length === 0) {
    cargoRows.push({ id: 'cargo-empty', label: localized('dashboard.widget.economy.cargo', 'Cargo'), value: textValue('—') })
  }
  sections.push({ id: 'cargo', title: localized('dashboard.widget.economy.cargo', 'Cargo'), rows: cargoRows })

  const capacity = summary.capacity
  const capacityValue = localized('dashboard.widget.economy.capacityValue', 'Used {{used}} of {{max}} kg', {
    used: formatAmount(capacity.usedKg),
    max: formatAmount(capacity.maxKg)
  })
  sections.push({
    id: 'capacity',
    title: localized('dashboard.widget.economy.capacity', 'Capacity'),
    rows: [{ id: 'capacity-value', label: localized('dashboard.widget.economy.capacity', 'Capacity'), value: capacityValue }],
    progress: {
      value: Math.min(Math.max(capacity.usedKg, 0), Math.max(capacity.maxKg, 0)),
      max: Math.max(capacity.maxKg, 0),
      label: localized('dashboard.widget.economy.capacity', 'Capacity')
    }
  })

  const entriesBySide: Partial<Record<EconomyMarketSide, EconomySummary['market'][number]>> = {}
  for (const entry of summary.market) {
    if (!entriesBySide[entry.side]) entriesBySide[entry.side] = entry
  }
  const fields: NonNullable<PlayCanvasWidgetDialogSection['fields']>[number][] = []
  const actions: NonNullable<PlayCanvasWidgetDialogSection['actions']>[number][] = []
  for (const side of ['sell', 'buy'] as const) {
    const entry = entriesBySide[side]
    if (!entry) continue
    const quantity = side === 'sell' ? context.sellQuantity : context.buyQuantity
    const quantityInvalid = quantity.trim() !== '' && parseTradeQuantity(quantity) === null
    const tradeDisabledMessage = !summary.atStation
      ? localized('dashboard.widget.economy.outOfStationTooltip', 'Approach a station to trade.')
      : null
    fields.push({
      id: side + '-quantity',
      label: localized('dashboard.widget.economy.' + side + 'QuantityLabel', side === 'sell' ? 'Sell quantity' : 'Buy quantity'),
      value: quantity,
      type: 'number',
      min: 0,
      step: 0.1,
      disabled: tradeDisabledMessage !== null,
      error: quantityInvalid,
      helperText: quantityInvalid
        ? localized('dashboard.widget.economy.quantityError', 'Enter a quantity greater than zero.')
        : tradeDisabledMessage ?? localized('dashboard.widget.economy.quantityHelper', 'Enter the amount to trade.')
    })
    actions.push({
      id: 'economy-trade-' + side,
      label: localized('dashboard.widget.economy.' + side, side === 'sell' ? 'Sell' : 'Buy'),
      disabled: !summary.atStation || context.tradePending || quantity.trim() === '' || quantityInvalid || !context.canRequestEconomy
    })
  }
  const marketRows = summary.market.map((entry) => {
    const price = formatAmount(entry.price)
    const unit = unitLabel(entry.unit)
    const currency = summary.wallet.currency
    const display = (language: 'en' | 'ru'): string => price + ' ' + currency + ' / ' + (unit.localized?.[language] ?? unit.defaultValue)
    return {
      id: entry.side + ':' + entry.nomenclatureCode,
      label: nomenclatureLabel(entry.nomenclatureCode, entry.nomenclatureName),
      value: textValue(display('en'), { en: display('en'), ru: display('ru') })
    }
  })
  if (marketRows.length === 0) {
    marketRows.push({ id: 'market-empty', label: localized('dashboard.widget.economy.market', 'Market'), value: textValue('—') })
  }
  sections.push({
    id: 'market',
    title: localized('dashboard.widget.economy.market', 'Market'),
    ...(summary.atStation && summary.stationName
      ? {
          description: localized('dashboard.widget.economy.atStationHint', 'Docked at {{station}}. Market is available.', {
            station: summary.stationName
          })
        }
      : !summary.atStation
      ? { description: localized('dashboard.widget.economy.outOfStationTooltip', 'Approach a station to trade.') }
      : {}),
    rows: marketRows,
    fields,
    actions
  })

  if (context.economySummaryError) {
    sections.push({
      id: 'economy-summary-error',
      rows: [
        {
          id: 'summary-error',
          label: localized('dashboard.widget.economy.market', 'Market'),
          value: context.economySummaryError,
          tone: 'error'
        }
      ],
      actions: [{ id: 'economy-retry', label: localized('runtime.retry', 'Retry') }]
    })
  }

  if (context.tradeFeedback) {
    sections.push({
      id: 'trade-feedback',
      rows: [
        {
          id: 'trade-result',
          label: localized('dashboard.widget.economy.market', 'Market'),
          value: context.tradeFeedback.message,
          tone: context.tradeFeedback.tone
        }
      ]
    })
  }

  const operationRows = summary.operations.map((operation) => {
    const operationTypeKey = OPERATION_TYPE_KEYS[operation.type]
    const operationLabel = operationTypeKey
      ? localized('dashboard.widget.economy.operationTypes.' + operationTypeKey, operation.type)
      : textValue(operation.type.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))
    return {
      id: operation.id,
      label: operationLabel,
      value: textValue(
        [
          formatAmount(operation.quantity),
          formatCurrencyAmount(operation.total, summary.wallet.currency),
          formatOperationTimestamp(operation.occurredAt)
        ].join(' · ')
      )
    }
  })
  if (operationRows.length === 0) {
    operationRows.push({
      id: 'operations-empty',
      label: localized('dashboard.widget.economy.operationsEmpty', 'No operations yet'),
      value: textValue('—')
    })
  }
  sections.push({ id: 'operations', title: localized('dashboard.widget.economy.operations', 'Recent operations'), rows: operationRows })

  return [
    {
      id: 'economy',
      title: localized('dashboard.widget.economy.title', 'Economy'),
      closeLabel: localized('dashboard.widget.economy.close', 'Close'),
      sections
    },
    ...relatedDialogs
  ]
}
