import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MmoommPilotSkillRuntimeCommand, MmoommPilotSkillsSnapshot } from '@teknokomo/mmoomm-contracts'
import { createMmoommPilotSkillsPanel, type MmoommPilotSkillsPanelClient } from '../pilotSkillsPanel.js'

const operationIds = [
  '019f0000-0000-7000-8000-000000000001',
  '019f0000-0000-7000-8000-000000000002',
  '019f0000-0000-7000-8000-000000000003'
]

const createSnapshot = (): MmoommPilotSkillsSnapshot => ({
  catalogVersion: 3,
  revision: 0,
  serverNowMs: 1_000,
  skills: [
    {
      skillCode: 'ore-processing',
      name: { en: 'Ore processing', ru: 'Переработка руды' },
      description: {
        en: 'Extract more ore per mining cycle.',
        ru: 'Увеличивает выход руды за цикл добычи.'
      },
      level: 0,
      maxLevel: 5,
      prerequisites: [],
      miningYieldBonusBpsPerLevel: 500,
      productionSpeedBonusBpsPerLevel: 250
    }
  ],
  training: null,
  effects: { miningYieldBonusBps: 0, productionSpeedBonusBps: 0 }
})

describe('MMOOMM pilot skills panel', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('loads the localized skill snapshot and submits a minimal training intent', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    let snapshot = createSnapshot()
    let operationIndex = 0
    const commands: MmoommPilotSkillRuntimeCommand[] = []
    const client: MmoommPilotSkillsPanelClient = {
      createOperationId: () => operationIds[operationIndex++] ?? operationIds[2]!,
      execute: vi.fn(async (command) => {
        commands.push(command)
        if (command.commandName === 'mmoomm.pilot-skills.snapshot') {
          return { result: { kind: 'snapshot', ...snapshot } }
        }
        snapshot = {
          ...snapshot,
          revision: 1,
          training: {
            skillCode: 'ore-processing',
            skillName: { en: 'Ore processing', ru: 'Переработка руды' },
            targetLevel: 1,
            startedAtMs: 1_000,
            completesAtMs: 1_100
          }
        }
        return { status: 'completed', result: { kind: 'training-started' } }
      })
    }
    const panel = createMmoommPilotSkillsPanel({ container, client, locale: 'en' })

    await vi.waitFor(() => expect(container.textContent).toContain('Ore processing'))
    expect(container.textContent).not.toContain('ore-processing')
    expect(container.textContent).not.toContain(operationIds[0])
    const startTraining = [...container.querySelectorAll<HTMLButtonElement>('.pcui-button')].find((button) =>
      button.textContent?.includes('Train next level')
    )
    startTraining?.click()

    await vi.waitFor(() => expect(container.textContent).toContain('Training in progress'))
    expect(commands).toContainEqual(
      expect.objectContaining({
        commandName: 'mmoomm.pilot-skills.training.start',
        payload: { skillCode: 'ore-processing' },
        operationId: operationIds[1],
        contractVersion: 1,
        scope: 'runtime'
      })
    )

    panel.dispose()
    expect(container.querySelector('[data-mmoomm-pilot-skills]')).toBeNull()
  })

  it('renders the Russian empty-training state and keeps skill codes hidden', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const client: MmoommPilotSkillsPanelClient = {
      createOperationId: () => operationIds[0],
      execute: vi.fn(async () => ({ result: { kind: 'snapshot', ...createSnapshot() } }))
    }
    const panel = createMmoommPilotSkillsPanel({ container, client, locale: 'ru' })

    await vi.waitFor(() => expect(container.textContent).toContain('Сейчас навыки не изучаются.'))
    expect(container.textContent).toContain('Переработка руды')
    expect(container.textContent).not.toContain('ore-processing')
    panel.dispose()
  })
})
