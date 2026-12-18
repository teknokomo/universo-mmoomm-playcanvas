import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MmoommLogisticsCommand, MmoommLogisticsPanelClient, MmoommLogisticsSnapshot } from '../logisticsPanel.js'
import type { MmoommMissionPanelClient } from '../missionPanel.js'
import type { MmoommOnboardingPanelClient, OnboardingCommand } from '../onboardingPanel.js'
import type { MmoommBrowserOrganizationClient, MmoommOrganizationCommand } from '../organizationPanel.js'
import type { RemoteFactoryCommand } from '../remoteFactoryPanel.js'
import { cleanupBrowserUi, createContainer, createController, findButton, mount } from './browserUiTestFixtures.js'

afterEach(cleanupBrowserUi)

describe('MMOOMM browser UI artifact', () => {
  it('mounts the remote factory panel through the authenticated full-window host capability', () => {
    const container = createContainer()
    const operationId = '019b0000-0000-7000-8000-000000000099'
    const commands: RemoteFactoryCommand[] = []
    const remoteFactoryClient = {
      createOperationId: () => operationId,
      execute: async (command: RemoteFactoryCommand) => {
        commands.push(command)
        return { result: { kind: 'snapshot', sites: [], factories: [], shipInventory: [] } }
      }
    }

    mount({ container, controller: createController().controller, remoteFactoryClient })

    const productionWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="production"]')
    expect(productionWindow?.hidden).toBe(false)
    expect(container.querySelector('[data-mmoomm-remote-factories]')).not.toBeNull()
    expect(commands[0]).toMatchObject({
      contractVersion: 1,
      scope: 'runtime',
      commandName: 'mmoomm.remote-factory.snapshot'
    })
    expect(container.textContent).not.toContain(operationId)
  })

  it('mounts and disposes the mission panel inside the missions window through its host capability', () => {
    const container = createContainer()
    const operationId = '019b0000-0000-7000-8000-000000000098'
    const commands: string[] = []
    const missionClient: MmoommMissionPanelClient = {
      createOperationId: () => operationId,
      execute: async (command) => {
        commands.push(command.commandName)
        return {
          contractVersion: 1,
          operationId: command.operationId,
          status: 'completed',
          result: { missions: [], journal: [] }
        }
      }
    }

    const { handle } = mount({ container, controller: createController().controller, missionClient })
    const missionsWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="missions"]')
    if (!missionsWindow) throw new Error('The missions window was not rendered.')
    expect(missionsWindow.hidden).toBe(true)
    expect(findButton(container, 'Missions').disabled).toBe(false)
    expect(missionsWindow.querySelector('[data-mmoomm-missions]')?.closest('[data-mmoomm-window="missions"]')).toBe(missionsWindow)
    expect(commands[0]).toBe('mmoomm.mission.list')

    findButton(container, 'Missions').click()
    expect(missionsWindow.hidden).toBe(false)

    handle.dispose()
    expect(container.querySelector('[data-mmoomm-missions]')).toBeNull()
  })

  it('mounts logistics as a workspace window and puts first-run onboarding in the open overview', async () => {
    const container = createContainer()
    const locationId = '019b0000-0000-7000-8000-000000000301'
    const logisticsSnapshot: MmoommLogisticsSnapshot = {
      kind: 'snapshot',
      revision: 0,
      reconnectRequired: false,
      carrier: { name: { en: 'Hauler', ru: 'Транспортник' }, capacityUnits: 20 },
      source: { name: { en: 'Source Depot', ru: 'Исходный склад' } },
      destinations: [{ locationId, code: 'NORTH-PORT', name: { en: 'Northport', ru: 'Северный порт' } }],
      inventory: [],
      shipments: []
    }
    const onboardingSnapshot = {
      kind: 'snapshot' as const,
      revision: 0,
      reconnectRequired: false,
      selection: { avatarCode: null, shipModelCode: null, worldCode: null },
      choices: {
        avatars: [{ code: 'PILOT', name: { en: 'Pilot', ru: 'Пилот' } }],
        shipModels: [{ code: 'SCOUT', name: { en: 'Scout', ru: 'Разведчик' } }],
        worlds: [{ code: 'SOL', name: { en: 'Sol', ru: 'Солнце' } }]
      },
      training: { status: 'not_started' as const, currentStepId: null, completedStepIds: [], steps: [] },
      settingsConfigured: false,
      settings: { locale: 'en' as const, theme: 'system' as const, cameraSensitivity: 100 }
    }
    const logisticsCommands: MmoommLogisticsCommand[] = []
    let logisticsOperation = 1
    const logisticsClient: MmoommLogisticsPanelClient = {
      createOperationId: () => '019b0000-0000-7000-8000-' + String(logisticsOperation++).padStart(12, '0'),
      execute: async (command) => {
        logisticsCommands.push(command)
        return {
          contractVersion: 1,
          operationId: command.operationId,
          status: 'completed',
          result: logisticsSnapshot
        }
      }
    }
    let onboardingOperation = 1
    const onboardingCommands: OnboardingCommand[] = []
    const onboardingClient: MmoommOnboardingPanelClient = {
      createOperationId: () => '019b0000-0000-7000-8001-' + String(onboardingOperation++).padStart(12, '0'),
      execute: async (command) => {
        onboardingCommands.push(command)
        return {
          contractVersion: 1,
          operationId: command.operationId,
          status: 'completed',
          result: onboardingSnapshot
        }
      }
    }

    const { handle } = mount({
      container,
      controller: createController().controller,
      locale: 'ru',
      logisticsClient,
      onboardingClient
    })
    const root = container.querySelector<HTMLElement>('.mmoomm-browser-ui')
    const overview = container.querySelector<HTMLElement>('[data-mmoomm-window="overview"]')
    const logisticsWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="logistics"]')
    expect(root?.lang).toBe('ru')
    expect(overview?.hidden).toBe(false)
    expect(overview?.querySelector('[data-mmoomm-onboarding]')).not.toBeNull()
    expect(overview?.querySelector('[data-mmoomm-onboarding]')?.closest('[data-mmoomm-window="overview"]')).toBe(overview)
    expect(logisticsWindow?.hidden).toBe(true)
    expect(logisticsWindow?.querySelector('[data-mmoomm-logistics]')).not.toBeNull()

    await vi.waitFor(() =>
      expect(overview?.querySelector('[data-mmoomm-onboarding] [role="status"]')?.textContent).toBe('Профиль игрока актуален.')
    )
    await vi.waitFor(() =>
      expect(logisticsWindow?.querySelector('[data-mmoomm-logistics] [role="status"]')?.textContent).toBe('Данные логистики актуальны.')
    )
    expect(findButton(container, 'Логистика').disabled).toBe(false)
    findButton(container, 'Логистика').click()
    expect(logisticsWindow?.hidden).toBe(false)
    expect(logisticsWindow?.textContent).toContain('Северный порт')
    expect(container.textContent).not.toContain(locationId)
    expect(logisticsCommands[0]).toMatchObject({
      commandName: 'mmoomm.logistics.snapshot',
      payload: {}
    })
    expect(onboardingCommands[0]?.commandName).toBe('mmoomm.onboarding.snapshot')

    handle.dispose()
    expect(container.querySelector('[data-mmoomm-logistics]')).toBeNull()
    expect(container.querySelector('[data-mmoomm-onboarding]')).toBeNull()
  })

  it('mounts the localized organization window through the host capability and disposes its panel', async () => {
    const container = createContainer()
    const organizationId = '019b0000-0000-7000-8000-000000000501'
    const userId = '019b0000-0000-7000-8000-000000000502'
    const commands: MmoommOrganizationCommand[] = []
    let operation = 1
    const organizationClient: MmoommBrowserOrganizationClient = {
      createOperationId: () => '019b0000-0000-7000-8003-' + String(operation++).padStart(12, '0'),
      execute: async (command) => {
        commands.push(command)
        let result: unknown
        if (command.commandName === 'mmoomm.organization.list') {
          result = { organizations: [{ organizationId, name: 'Orbital Guild', role: 'owner', revision: 4 }] }
        } else if (command.commandName === 'mmoomm.organization.invitations.list') {
          result = { invitations: [] }
        } else if (command.commandName === 'mmoomm.organization.snapshot') {
          result = {
            organization: {
              organizationId,
              name: 'Orbital Guild',
              description: 'Shared orbital operations.',
              role: 'owner',
              revision: 4,
              memberCount: 1,
              storage: { capacityUnits: 20, usedUnits: 0, items: [] },
              members: [{ userId, displayName: 'Анна Орлова', role: 'owner', joinedAtMs: 1_700_000_000_000 }],
              invitations: []
            }
          }
        } else {
          result = {}
        }
        return {
          contractVersion: 1,
          operationId: command.operationId,
          status: 'completed',
          result
        }
      },
      dispose: vi.fn()
    }

    const { handle } = mount({
      container,
      controller: createController().controller,
      locale: 'ru',
      organizationClient
    })
    const organizationWindow = container.querySelector<HTMLElement>('[data-mmoomm-window="organization"]')
    if (!organizationWindow) throw new Error('The organization window was not rendered.')
    expect(organizationWindow.hidden).toBe(true)
    expect(findButton(container, 'Организация').disabled).toBe(false)
    findButton(container, 'Организация').click()
    expect(organizationWindow.hidden).toBe(false)
    expect(organizationWindow.querySelector('[data-mmoomm-organization]')).not.toBeNull()
    await vi.waitFor(() =>
      expect(organizationWindow.querySelector('[data-mmoomm-organization] [role="status"]')?.textContent).toBe(
        'Данные организации актуальны.'
      )
    )
    expect(organizationWindow.textContent).toContain('Orbital Guild')
    expect(organizationWindow.textContent).toContain('Анна Орлова')
    expect(commands.map((command) => command.commandName)).toEqual([
      'mmoomm.organization.list',
      'mmoomm.organization.invitations.list',
      'mmoomm.organization.snapshot',
      'mmoomm.organization.treasury.snapshot'
    ])
    expect(commands[2]).toMatchObject({
      scope: 'runtime',
      commandName: 'mmoomm.organization.snapshot',
      payload: { organizationId, locale: 'ru' }
    })
    expect(commands[3]).toMatchObject({
      scope: 'runtime',
      commandName: 'mmoomm.organization.treasury.snapshot',
      payload: { organizationId }
    })
    expect(container.textContent).not.toContain(organizationId)
    expect(container.textContent).not.toContain(userId)

    handle.dispose()
    expect(container.querySelector('[data-mmoomm-organization]')).toBeNull()
  })
})
