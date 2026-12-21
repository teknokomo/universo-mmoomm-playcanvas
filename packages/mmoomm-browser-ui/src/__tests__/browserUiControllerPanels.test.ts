import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanupBrowserUi, createContainer, createController, createSnapshot, findButton, mount, text } from './browserUiTestFixtures.js'
import type { MmoommBrowserMarketClient, MmoommMarketCommand } from '../marketPanelContracts.js'

afterEach(cleanupBrowserUi)

describe('MMOOMM browser UI artifact', () => {
  it('renders the production workflow in its own localized window and keeps record IDs out of labels', () => {
    const snapshot = createSnapshot()
    snapshot.panels = [
      {
        id: 'production-facilities',
        label: text('production.facility', 'Production facility', 'Производственная площадка'),
        choices: [
          {
            value: 'private-facility-id',
            label: text('production.choice', 'Production facility · Sol', 'Производственная площадка · Солнце'),
            pressed: true
          }
        ]
      },
      {
        id: 'production-plan-steps',
        label: text('production.plan', 'Production chain', 'Цепочка производства'),
        choices: [
          {
            value: 'step-1',
            label: text('production.step1', 'Step 1', 'Шаг 1'),
            detail: text('production.step1detail', 'Recipe 1 · 1 batches', 'Рецепт 1 · партий: 1'),
            pressed: true
          },
          {
            value: 'step-2',
            label: text('production.step2', 'Step 2', 'Шаг 2'),
            detail: text('production.step2detail', 'Recipe 2 · 2 batches', 'Рецепт 2 · партий: 2'),
            pressed: false
          }
        ]
      },
      {
        id: 'production-plan-edges',
        label: text('production.edges', 'Production dependencies', 'Зависимости производства'),
        choices: [{ value: 'step-1|step-2', label: text('production.edge', 'Step 1 → Step 2', 'Шаг 1 → шаг 2'), pressed: true }]
      },
      {
        id: 'production-dependency-candidates',
        label: text('production.candidates', 'Prerequisites for Step 1', 'Предшествующие шаги для шага 1'),
        selectedSummary: text('production.edgeHint', 'Select a step to edit links.', 'Выберите шаг, чтобы изменить связи.'),
        choices: [{ value: 'step-2', label: text('production.step2', 'Step 2', 'Шаг 2'), pressed: false }]
      }
    ]
    snapshot.dialogs.push({
      id: 'production',
      title: text('production.title', 'Production', 'Производство'),
      closeLabel: text('close', 'Close', 'Закрыть'),
      sections: [
        {
          id: 'production-control',
          fields: [
            {
              id: 'production-batches:step-1',
              label: text('production.stepBatches', 'Step 1 batches', 'Количество партий для шага 1'),
              value: '1',
              type: 'number',
              min: 1,
              step: 1
            }
          ],
          rows: [
            {
              id: 'production-status',
              label: text('production.status', 'Status', 'Состояние'),
              value: text('production.ready', 'Choose a recipe and reserve a job.', 'Выберите рецепт и зарезервируйте задание.')
            },
            {
              id: 'production-step-row',
              label: text('production.step', 'Step 1', 'Шаг 1'),
              value: text('production.stepValue', 'Recipe 1 · 1 batches · First in chain', 'Рецепт 1 · партий: 1 · Первый шаг цепочки')
            }
          ],
          actions: [
            { id: 'production-initialize', label: text('production.initialize', 'Initialize factory', 'Инициализировать площадку') },
            { id: 'production-add-step', label: text('production.addStep', 'Add step', 'Добавить шаг') },
            { id: 'production-remove-step', label: text('production.removeStep', 'Remove selected step', 'Удалить выбранный шаг') },
            {
              id: 'production-reserve',
              label: text('production.reserve', 'Save plan and reserve job', 'Сохранить план и зарезервировать задание')
            }
          ]
        }
      ]
    })
    const fixture = createController(snapshot)
    const container = createContainer()
    mount({ container, controller: fixture.controller, locale: 'en' })

    const productionWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="production"]')
    const systemsWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="systems"]')
    expect(productionWindow?.hidden).toBe(false)
    expect(productionWindow?.textContent).toContain('Initialize factory')
    expect(productionWindow?.textContent).toContain('Production facility · Sol')
    expect(productionWindow?.textContent).toContain('Production dependencies')
    expect(productionWindow?.textContent).toContain('Step 1 → Step 2')
    expect(productionWindow?.textContent).toContain('Arrows point from prerequisites to dependent steps.')
    expect(systemsWindow?.hidden).toBe(true)
    expect(container.textContent).not.toContain('private-facility-id')
    findButton(container, 'Initialize factory').click()
    const addStep = findButton(container, 'Add step')
    addStep.focus()
    const addStepWithEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    addStep.dispatchEvent(addStepWithEnter)
    expect(addStepWithEnter.defaultPrevented).toBe(true)
    findButton(container, 'Remove selected step').click()
    const graphNodes = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-testid="production-plan-node"]'))
    expect(graphNodes).toHaveLength(2)
    const secondNode = graphNodes[1]
    if (!secondNode) throw new Error('Second production plan node was not rendered.')
    expect(secondNode.tagName).toBe('BUTTON')
    expect(secondNode.tabIndex).toBe(0)
    expect(secondNode.getAttribute('aria-pressed')).toBe('false')
    const graphFocusTarget = secondNode.getAttribute('data-mmoomm-focus-target')
    secondNode.focus()
    const enterNode = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    secondNode.dispatchEvent(enterNode)
    expect(enterNode.defaultPrevented).toBe(true)
    expect(productionWindow?.ownerDocument.activeElement?.getAttribute('data-mmoomm-focus-target')).toBe(graphFocusTarget)
    const dependencySection = Array.from(productionWindow?.querySelectorAll('section') ?? []).find((section) =>
      section.textContent?.includes('Prerequisites for Step 1')
    )
    const dependencyButton = dependencySection?.querySelector<HTMLButtonElement>('button')
    if (!dependencyButton) throw new Error('Keyboard accessible dependency control was not rendered.')
    expect(dependencyButton.tagName).toBe('BUTTON')
    expect(dependencyButton.tabIndex).toBe(0)
    expect(dependencyButton.getAttribute('aria-pressed')).toBe('false')
    dependencyButton.focus()
    const spaceDependency = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    dependencyButton.dispatchEvent(spaceDependency)
    expect(spaceDependency.defaultPrevented).toBe(true)
    const spaceDependencyUp = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true })
    dependencyButton.dispatchEvent(spaceDependencyUp)
    expect(spaceDependencyUp.defaultPrevented).toBe(true)
    findButton(container, 'Save plan and reserve job').click()
    const batches = container.querySelector<HTMLInputElement>('input[aria-label="Step 1 batches"]')
    if (!batches) throw new Error('The production chain batch field was not rendered.')
    batches.value = '2'
    batches.dispatchEvent(new Event('input', { bubbles: true }))
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-initialize' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-add-step' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-remove-step' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-reserve' })
    expect(fixture.inputs).toContainEqual({ type: 'select', panelId: 'production-plan-steps', value: 'step-2' })
    expect(fixture.inputs).toContainEqual({ type: 'select', panelId: 'production-dependency-candidates', value: 'step-2' })
    expect(fixture.inputs).toContainEqual({ type: 'change-field', fieldId: 'production-batches:step-1', value: '2' })

    const russianSnapshot = createSnapshot()
    russianSnapshot.panels = snapshot.panels
    russianSnapshot.dialogs.push(snapshot.dialogs[1]!)
    const russian = createContainer()
    mount({ container: russian, controller: createController(russianSnapshot).controller, locale: 'ru' })
    const russianProductionWindow = russian.querySelector<HTMLElement>('[data-mmoomm-window="production"]')
    expect(russianProductionWindow?.textContent).toContain('Инициализировать площадку')
    expect(russianProductionWindow?.textContent).toContain('Производственная площадка · Солнце')
    expect(russianProductionWindow?.textContent).toContain('Количество партий для шага 1')
    expect(russian.textContent).not.toContain('private-facility-id')
  })

  it('renders the controller mission dialog in its localized window and dispatches mission actions', () => {
    const snapshot = createSnapshot()
    snapshot.dialogs.push({
      id: 'missions',
      title: text('playcanvasCanvas.missions.title', 'Missions', 'Миссии'),
      closeLabel: text('dashboard.widget.economy.close', 'Close', 'Закрыть'),
      sections: [
        {
          id: 'mission-board-status',
          rows: [
            {
              id: 'mission-board-message',
              label: text('playcanvasCanvas.missions.boardStatus', 'Board status', 'Состояние списка'),
              value: text(
                'playcanvasCanvas.missions.ready',
                'Accept a mission and complete its objective.',
                'Примите миссию и выполните её цель.'
              )
            }
          ],
          actions: [
            {
              id: 'mission-refresh-all',
              label: text('playcanvasCanvas.missions.refresh', 'Refresh missions', 'Обновить миссии')
            }
          ]
        },
        {
          id: 'mission-survey-hidden-code',
          title: text('mission-survey-title', 'Survey the asteroid belt', 'Исследуйте пояс астероидов'),
          description: text(
            'mission-survey-description',
            'Map five mineral deposits across the belt.',
            'Найдите пять месторождений в поясе астероидов.'
          ),
          rows: [
            {
              id: 'mission-status-hidden-code',
              label: text('playcanvasCanvas.missions.missionStatus', 'Status', 'Состояние'),
              value: text('playcanvasCanvas.missions.status.available', 'Available', 'Доступна')
            },
            {
              id: 'mission-reward-hidden-code',
              label: text('playcanvasCanvas.missions.reward', 'Reward', 'Награда'),
              value: text('mission-reward', '250 CR', '250 CR')
            }
          ],
          progress: {
            value: 2,
            max: 5,
            label: text('playcanvasCanvas.missions.progress', 'Progress 2 of 5', 'Прогресс: 2 из 5')
          },
          actions: [
            {
              id: 'mission-accept:hidden-survey-code',
              label: text('playcanvasCanvas.missions.accept', 'Accept mission', 'Принять миссию')
            }
          ]
        }
      ]
    })
    const fixture = createController(snapshot)
    const english = createContainer()
    mount({ container: english, controller: fixture.controller, locale: 'en' })

    const englishWindow = english.querySelector<HTMLElement>('[data-mmoomm-window="missions"]')
    if (!englishWindow) throw new Error('The missions window was not rendered.')
    expect(englishWindow.hidden).toBe(true)
    const englishRailButton = findButton(english, 'Missions')
    expect(englishRailButton.disabled).toBe(false)
    englishRailButton.click()
    expect(englishWindow.hidden).toBe(false)
    expect(englishWindow.textContent).toContain('Survey the asteroid belt')
    expect(englishWindow.textContent).toContain('Map five mineral deposits across the belt.')
    expect(englishWindow.textContent).toContain('Progress 2 of 5')
    expect(englishWindow.textContent).toContain('Refresh missions')
    expect(englishWindow.textContent).not.toContain('hidden-survey-code')
    findButton(englishWindow, 'Accept mission').click()
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'mission-accept:hidden-survey-code' })

    const russianSnapshot = createSnapshot()
    russianSnapshot.dialogs.push(snapshot.dialogs[1]!)
    const russian = createContainer()
    mount({ container: russian, controller: createController(russianSnapshot).controller, locale: 'ru' })
    findButton(russian, 'Миссии').click()
    const russianWindow = russian.querySelector<HTMLElement>('[data-mmoomm-window="missions"]')
    expect(russianWindow?.textContent).toContain('Миссии')
    expect(russianWindow?.textContent).toContain('Исследуйте пояс астероидов')
    expect(russianWindow?.textContent).toContain('Найдите пять месторождений в поясе астероидов.')
    expect(russianWindow?.textContent).toContain('Прогресс: 2 из 5')
    expect(russianWindow?.textContent).toContain('Обновить миссии')
    expect(russian.textContent).not.toContain('hidden-survey-code')
  })

  it('opens the optional market workspace window and loads its player snapshot', async () => {
    const operationId = '019b0000-0000-7000-8000-000000000701'
    const marketClient: MmoommBrowserMarketClient = {
      execute: vi.fn(async (command: MmoommMarketCommand) => ({
        contractVersion: 1,
        operationId: command.operationId,
        status: 'completed',
        result: {
          marketCode: 'SOL',
          currencyCode: 'ISK',
          itemCode: 'IRON_ORE',
          priceUnitsPerCurrencyUnit: 1000,
          catalog: [{ code: 'IRON_ORE', unitCode: 'Kg', name: { en: 'Iron ore', ru: 'Железная руда' } }],
          account: { type: 'player', balanceMinorUnits: '2500', itemQuantity: 3 },
          bids: [],
          asks: [],
          ownOrders: []
        }
      })),
      createOperationId: () => operationId,
      dispose: vi.fn()
    }
    const container = createContainer()
    mount({ container, controller: createController().controller, locale: 'en', marketClient })

    const marketWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="market"]')
    if (!marketWindow) throw new Error('The market workspace window was not created.')
    expect(marketWindow.hidden).toBe(true)
    const marketRailButton = findButton(container, 'Market')
    expect(marketRailButton.disabled).toBe(false)
    marketRailButton.click()
    expect(marketWindow.hidden).toBe(false)
    await vi.waitFor(() => expect(marketWindow.textContent).toContain('Iron ore'))
    expect(marketWindow.textContent).toContain('2.5 ISK')
    expect(marketClient.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        commandName: 'mmoomm.market.orderbook.snapshot',
        payload: { accountType: 'player' }
      })
    )
    expect(marketWindow.textContent).not.toContain(operationId)
  })
})
