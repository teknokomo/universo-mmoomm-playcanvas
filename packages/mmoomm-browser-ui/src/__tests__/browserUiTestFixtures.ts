import type {
  PlayCanvasWidgetController,
  PlayCanvasWidgetControllerInput,
  PlayCanvasWidgetText,
  PlayCanvasWidgetViewModel
} from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { createMmoommBrowserUi } from '../createMmoommBrowserUi.js'

export const handles: Array<{ dispose(): void }> = []

export const text = (key: string, en: string, ru: string): PlayCanvasWidgetText => ({
  key,
  defaultValue: en,
  localized: { en, ru }
})

export const createSnapshot = (): PlayCanvasWidgetViewModel => ({
  status: {
    id: 'connection-id-that-must-not-be-rendered',
    message: text('playcanvasCanvas.realtime.connected', 'Realtime connected', 'Подключено'),
    tone: 'success'
  },
  participants: { total: 2, remote: 1 },
  participantLabel: text('playcanvasCanvas.participantsLabel', 'Ships', 'Корабли'),
  showViewOnly: true,
  actions: [
    {
      id: 'open-economy-id-that-must-not-be-rendered',
      label: text('playcanvasCanvas.openEconomy', 'Economy', 'Экономика'),
      icon: 'dialog',
      disabled: false,
      dialogId: 'economy-dialog-id-that-must-not-be-rendered'
    },
    {
      id: 'fire-mining',
      label: text('playcanvasCanvas.mining.fire', 'Fire mining laser', 'Огонь добычного лазера'),
      icon: 'action',
      disabled: false,
      shortcut: 'f'
    }
  ],
  hud: {
    visible: true,
    items: [
      {
        id: 'cargo-id-that-must-not-be-rendered',
        message: {
          key: 'playcanvasCanvas.mining.cargo',
          defaultValue: 'Cargo: {{used}} / {{max}} kg',
          localized: { en: 'Cargo: {{used}} / {{max}} kg', ru: 'Груз: {{used}} / {{max}} кг' },
          values: { used: 4, max: 10 }
        }
      }
    ]
  },
  panels: [
    {
      id: 'visual-variants-id-that-must-not-be-rendered',
      label: text('playcanvasCanvas.visualLab.variants', 'Visual variants', 'Визуальные варианты'),
      selectedSummary: text('selected', 'Selected: first', 'Выбрано: первое'),
      choices: [
        {
          value: 'variant-one',
          label: text('variant-one', 'Variant one', 'Вариант один'),
          detail: text('variant-one-detail', 'First ship', 'Первый корабль'),
          pressed: true
        },
        {
          value: 'variant-two',
          label: text('variant-two', 'Variant two', 'Вариант два'),
          pressed: false
        }
      ]
    }
  ],
  dialogs: [
    {
      id: 'economy-dialog-id-that-must-not-be-rendered',
      title: text('dashboard.widget.economy.title', 'Economy', 'Экономика'),
      closeLabel: text('dashboard.widget.economy.close', 'Close', 'Закрыть'),
      sections: [
        {
          id: 'trade-section-id-that-must-not-be-rendered',
          title: text('market-title', 'Market', 'Рынок'),
          rows: [
            {
              id: 'balance-id-that-must-not-be-rendered',
              label: text('dashboard.widget.economy.wallet', 'Wallet', 'Баланс'),
              value: text('balance-value', '120 credits', '120 кредитов')
            }
          ],
          fields: [
            {
              id: 'sell-quantity',
              label: text('dashboard.widget.economy.sellQuantityLabel', 'Sell quantity', 'Количество для продажи'),
              value: '2',
              type: 'number',
              min: 0,
              step: 0.1,
              helperText: text('quantity-helper', 'Enter a quantity', 'Введите количество')
            },
            {
              id: 'buy-quantity',
              label: text('dashboard.widget.economy.buyQuantityLabel', 'Buy quantity', 'Количество для покупки'),
              value: '2',
              type: 'number',
              min: 0,
              step: 0.1,
              helperText: text('quantity-helper', 'Enter a quantity', 'Введите количество')
            }
          ],
          actions: [
            {
              id: 'buy-action-id-that-must-not-be-rendered',
              label: text('buy', 'Buy', 'Купить')
            }
          ]
        }
      ]
    }
  ],
  alerts: [
    {
      id: 'alert-id-that-must-not-be-rendered',
      tone: 'warning',
      message: text('trade-warning', 'Cargo is nearly full', 'Трюм почти полон'),
      dismissible: true,
      action: { id: 'open-economy', label: text('sell-ore', 'Sell ore', 'Продать руду') }
    }
  ]
})

export const createController = (initial = createSnapshot()) => {
  let snapshot = initial
  const subscribers = new Set<() => void>()
  const inputs: PlayCanvasWidgetControllerInput[] = []
  const controller: PlayCanvasWidgetController = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      subscribers.add(listener)
      return () => subscribers.delete(listener)
    },
    dispatch: (input) => inputs.push(input)
  }
  return {
    controller,
    inputs,
    subscriberCount: () => subscribers.size,
    publish: (next: unknown) => {
      snapshot = next as PlayCanvasWidgetViewModel
      for (const subscriber of subscribers) subscriber()
    }
  }
}

export const mount = (options: Parameters<typeof createMmoommBrowserUi>[0]) => {
  const container = options.container
  const handle = createMmoommBrowserUi(options)
  handles.push(handle)
  return { container, handle }
}

export const createContainer = (): HTMLElement => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return container
}

export const findButton = (container: HTMLElement, label: string): HTMLButtonElement => {
  const button = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
    (candidate) => candidate.getAttribute('aria-label') === label
  )
  if (!button) throw new Error('Button not found: ' + label)
  return button
}

export const cleanupBrowserUi = (): void => {
  for (const handle of handles.splice(0)) handle.dispose()
  document.body.replaceChildren()
  try {
    window.localStorage.clear()
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    window.dispatchEvent(new Event('resize'))
  } catch {
    // The DOM test environment may disable storage access.
  }
}
