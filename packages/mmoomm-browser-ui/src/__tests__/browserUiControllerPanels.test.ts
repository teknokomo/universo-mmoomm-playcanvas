import { afterEach, describe, expect, it } from 'vitest'
import { cleanupBrowserUi, createContainer, createController, createSnapshot, findButton, mount, text } from './browserUiTestFixtures.js'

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
            { id: 'production-reserve', label: text('production.reserve', 'Reserve job', 'Зарезервировать задание') }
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
    expect(productionWindow?.textContent).toContain('Recipe 1 · 1 batches · First in chain')
    expect(systemsWindow?.hidden).toBe(true)
    expect(container.textContent).not.toContain('private-facility-id')
    findButton(container, 'Initialize factory').click()
    const addStep = findButton(container, 'Add step')
    addStep.focus()
    const addStepWithEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    addStep.dispatchEvent(addStepWithEnter)
    expect(addStepWithEnter.defaultPrevented).toBe(true)
    findButton(container, 'Remove selected step').click()
    findButton(container, 'Reserve job').click()
    const batches = container.querySelector<HTMLInputElement>('input[aria-label="Step 1 batches"]')
    if (!batches) throw new Error('The production chain batch field was not rendered.')
    batches.value = '2'
    batches.dispatchEvent(new Event('input', { bubbles: true }))
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-initialize' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-add-step' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-remove-step' })
    expect(fixture.inputs).toContainEqual({ type: 'activate', actionId: 'production-reserve' })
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
})
