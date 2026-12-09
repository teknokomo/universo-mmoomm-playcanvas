import { describe, expect, it, vi } from 'vitest'
import type { MmoommGateTravelCommand, MmoommGateTransferStatus } from '@teknokomo/mmoomm-contracts'
import type { PlayCanvasWidgetApiRequest } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { createMmoommGateTravelManager } from '../adapter/gateTravel.js'
import { createMmoommWidgetController } from '../adapter/widgetController.js'

const ids = {
  solWorld: '00000000-0000-7000-8000-000000000001',
  frontierWorld: '00000000-0000-7000-8000-000000000002',
  solGate: '00000000-0000-7000-8000-000000000003',
  frontierGate: '00000000-0000-7000-8000-000000000004',
  ship: '00000000-0000-7000-8000-000000000005',
  transfer: '00000000-0000-7000-8000-000000000006',
  initialCommit: '00000000-0000-7000-8000-000000000007',
  recoveryCommit: '00000000-0000-7000-8000-000000000008',
  recovery: '00000000-0000-7000-8000-000000000009',
  arrive: '00000000-0000-7000-8000-000000000010'
}

const gateRows = {
  rows: [
    {
      __runtimeSourceRowId: ids.solGate,
      Code: 'GATE-SOL-FRONTIER',
      NameEn: 'Frontier Gate',
      NameRu: 'Врата в Пограничье',
      RouteCode: 'SOL-FRONTIER',
      WorldId: ids.solWorld,
      DestinationWorldId: ids.frontierWorld
    },
    {
      __runtimeSourceRowId: ids.frontierGate,
      Code: 'GATE-FRONTIER-SOL',
      NameEn: 'Sol Gate',
      NameRu: 'Врата к Солнцу',
      RouteCode: 'SOL-FRONTIER',
      WorldId: ids.frontierWorld,
      DestinationWorldId: ids.solWorld
    }
  ]
}

const worldRows = {
  rows: [
    { __runtimeSourceRowId: ids.solWorld, Code: 'SOL', NameEn: 'Sol System', NameRu: 'Система Солнца' },
    { __runtimeSourceRowId: ids.frontierWorld, Code: 'FRONTIER', NameEn: 'Frontier Reach', NameRu: 'Пограничье' }
  ]
}

const transferStatus = (command: MmoommGateTravelCommand): MmoommGateTransferStatus => {
  switch (command.commandName) {
    case 'mmoomm.gate.reserve':
      return 'reserved'
    case 'mmoomm.gate.commit':
      return 'committed'
    case 'mmoomm.gate.recover':
      return 'recovering'
    case 'mmoomm.gate.arrive':
      return 'arrived'
    case 'mmoomm.gate.cancel':
      return 'cancelled'
    default: {
      const exhaustive: never = command
      return exhaustive
    }
  }
}

const hostResult = (command: MmoommGateTravelCommand) => {
  const transferId = command.commandName === 'mmoomm.gate.reserve' ? command.operationId : command.payload.transferId
  return {
    contractVersion: 1,
    operationId: command.operationId,
    status: 'completed',
    result: {
      transferId,
      shipId: ids.ship,
      sourceWorldId: ids.solWorld,
      sourceGateId: ids.solGate,
      destinationWorldId: ids.frontierWorld,
      destinationGateId: ids.frontierGate,
      status: transferStatus(command)
    }
  }
}

const readStatus = (manager: ReturnType<typeof createMmoommGateTravelManager>): string | undefined =>
  manager.getDialog().sections[0]?.rows?.find((row) => row.id === 'gate-travel-status')?.value.defaultValue

describe('MMOOMM gate travel manager', () => {
  it('retries the same operation, recovers a transfer, and arrives using host results only', async () => {
    const commands: MmoommGateTravelCommand[] = []
    const retryDelays: number[] = []
    const uuidSequence = [ids.transfer, ids.initialCommit, ids.recoveryCommit, ids.recovery, ids.arrive]
    let initialCommitFailures = 0
    const publish = vi.fn()
    const manager = createMmoommGateTravelManager({
      canTravel: () => true,
      createUuidV7: () => uuidSequence.shift() ?? ids.arrive,
      waitBeforeRetry: async (delayMs) => {
        retryDelays.push(delayMs)
      },
      requestCatalog: async (collection) => (collection === 'FlightGate' ? gateRows : worldRows),
      requestCommand: async (command) => {
        commands.push(command)
        if (command.commandName === 'mmoomm.gate.commit' && initialCommitFailures < 3) {
          initialCommitFailures += 1
          throw Object.assign(new Error('temporary host error'), { status: 503 })
        }
        return hostResult(command)
      },
      publish
    })

    await manager.load()
    expect(manager.getPanel().choices).toHaveLength(2)
    manager.select(ids.frontierGate)
    expect(manager.activate('gate-travel-request')).toBe(true)

    await vi.waitFor(() => expect(readStatus(manager)).toBe('The transfer needs recovery.'))
    expect(retryDelays).toEqual([120, 320])
    expect(commands[1]).toBe(commands[2])
    expect(commands[1]).toBe(commands[3])
    expect(commands.slice(0, 4).map((command) => command.operationId)).toEqual([
      ids.transfer,
      ids.initialCommit,
      ids.initialCommit,
      ids.initialCommit
    ])

    expect(manager.activate('gate-travel-recover')).toBe(true)
    await vi.waitFor(() => expect(readStatus(manager)).toBe('Arrived at the destination gate.'))

    expect(commands.map((command) => command.commandName)).toEqual([
      'mmoomm.gate.reserve',
      'mmoomm.gate.commit',
      'mmoomm.gate.commit',
      'mmoomm.gate.commit',
      'mmoomm.gate.commit',
      'mmoomm.gate.recover',
      'mmoomm.gate.arrive'
    ])
    expect(commands[0]).toMatchObject({
      operationId: ids.transfer,
      payload: { sourceGateId: ids.solGate, destinationGateId: ids.frontierGate }
    })
    expect(Object.keys(commands[0].payload).sort()).toEqual(['destinationGateId', 'sourceGateId'])
    for (const command of commands.slice(1)) {
      expect(command.payload).toEqual({ transferId: ids.transfer })
    }
    expect(commands.every((command) => !('position' in command.payload))).toBe(true)
    expect(publish).toHaveBeenCalled()
    manager.dispose()
  })

  it('rejects a host result outside the selected world pair and recovers with the original transfer id', async () => {
    const commands: MmoommGateTravelCommand[] = []
    const uuidSequence = [ids.transfer, ids.initialCommit, ids.recovery, ids.arrive]
    let mismatchedReserveResponses = 0
    const manager = createMmoommGateTravelManager({
      canTravel: () => true,
      createUuidV7: () => uuidSequence.shift() ?? ids.arrive,
      requestCatalog: async (collection) => (collection === 'FlightGate' ? gateRows : worldRows),
      requestCommand: async (command) => {
        commands.push(command)
        const response = hostResult(command)
        if (command.commandName === 'mmoomm.gate.reserve' && mismatchedReserveResponses === 0) {
          mismatchedReserveResponses += 1
          return { ...response, result: { ...response.result, destinationWorldId: ids.solWorld } }
        }
        return response
      },
      publish: vi.fn()
    })

    await manager.load()
    manager.select(ids.frontierGate)
    manager.activate('gate-travel-request')
    await vi.waitFor(() => expect(readStatus(manager)).toBe('The transfer needs recovery.'))
    expect(commands[0]?.operationId).toBe(ids.transfer)
    expect(commands[0]?.payload).toEqual({ sourceGateId: ids.solGate, destinationGateId: ids.frontierGate })

    manager.activate('gate-travel-recover')
    await vi.waitFor(() => expect(readStatus(manager)).toBe('Arrived at the destination gate.'))
    expect(commands[1]?.operationId).toBe(ids.transfer)
    const recoveryCommands = commands.slice(1)
    expect(
      recoveryCommands.every((command) => command.commandName === 'mmoomm.gate.reserve' || command.payload.transferId === ids.transfer)
    ).toBe(true)
    manager.dispose()
  })

  it('connects the localized controller flow to authorized catalog and idempotent command requests', async () => {
    const requests: PlayCanvasWidgetApiRequest[] = []
    const uuidSequence = [ids.transfer, ids.initialCommit, ids.recoveryCommit]
    const request = vi.fn(async (input: PlayCanvasWidgetApiRequest) => {
      requests.push(input)
      if (input.path === '/datasources/records/union') {
        const body = input.body as { datasource: { targets: Array<{ objectCollectionCodename: string }> } }
        return body.datasource.targets[0]?.objectCollectionCodename === 'FlightGate' ? gateRows : worldRows
      }
      if (input.path === '/mmoomm/commands') return hostResult(input.body as MmoommGateTravelCommand)
      return {}
    })
    const controller = createMmoommWidgetController({
      runtimeAccessMode: 'member',
      applicationId: 'application-1',
      widgetId: 'widget-1',
      currentWorkspaceId: 'workspace-1',
      canControlScene: true,
      sceneObjects: [],
      hostCapabilities: {
        data: { request, invalidateQueryFamily: vi.fn(async () => undefined) },
        createUuidV7: () => uuidSequence.shift() ?? ids.arrive
      },
      moveToTarget: () => undefined,
      stop: () => undefined,
      cameraControl: () => undefined,
      cameraDrag: () => undefined,
      pickAt: () => null
    })
    controller.setRealtimeStatus('connected')
    controller.setLocalShipAssigned(true)

    try {
      expect(controller.getSnapshot().actions.find((action) => action.id === 'open-gate-travel')?.label).toMatchObject({
        defaultValue: 'Gate travel',
        localized: { en: 'Gate travel', ru: 'Перелёт через врата' }
      })
      controller.dispatch({ type: 'activate', actionId: 'open-gate-travel' })
      await vi.waitFor(() =>
        expect(controller.getSnapshot().panels.find((panel) => panel.id === 'gate-destinations')?.choices).toHaveLength(2)
      )
      controller.dispatch({ type: 'select', panelId: 'gate-destinations', value: ids.frontierGate })
      controller.dispatch({ type: 'activate', actionId: 'gate-travel-request' })
      await vi.waitFor(() => {
        const dialog = controller.getSnapshot().dialogs.find((item) => item.id === 'gate-travel')
        expect(dialog?.sections[0]?.rows?.find((row) => row.id === 'gate-travel-status')?.value.defaultValue).toBe(
          'Arrived at the destination gate.'
        )
      })

      const catalogRequests = requests.filter((item) => item.path === '/datasources/records/union')
      expect(catalogRequests).toHaveLength(2)
      expect(catalogRequests[0]?.query).toEqual({ workspaceId: 'workspace-1' })
      expect(catalogRequests[0]?.body).toMatchObject({ datasource: { kind: 'records.union' }, limit: 1000, offset: 0 })

      const commands = requests.filter((item) => item.path === '/mmoomm/commands')
      expect(commands).toHaveLength(3)
      expect(commands[0]?.query).toEqual({ workspaceId: 'workspace-1', widgetId: 'widget-1' })
      for (const commandRequest of commands) {
        const command = commandRequest.body as MmoommGateTravelCommand
        expect(commandRequest.idempotencyKey).toBe(command.operationId)
        expect(command).not.toHaveProperty('position')
      }
    } finally {
      controller.dispose()
    }
  })

  it('replays an uncertain reserve with the original transfer operation id before recovery', async () => {
    const commands: MmoommGateTravelCommand[] = []
    const uuidSequence = [ids.transfer, ids.initialCommit, ids.recovery, ids.arrive]
    const retryDelays: number[] = []
    let reserveFailures = 0
    const manager = createMmoommGateTravelManager({
      canTravel: () => true,
      createUuidV7: () => uuidSequence.shift() ?? ids.arrive,
      waitBeforeRetry: async (delayMs) => {
        retryDelays.push(delayMs)
      },
      requestCatalog: async (collection) => (collection === 'FlightGate' ? gateRows : worldRows),
      requestCommand: async (command) => {
        commands.push(command)
        if (command.commandName === 'mmoomm.gate.reserve' && reserveFailures < 3) {
          reserveFailures += 1
          throw Object.assign(new Error('temporary host error'), { status: 503 })
        }
        return hostResult(command)
      },
      publish: vi.fn()
    })

    await manager.load()
    manager.select(ids.frontierGate)
    expect(manager.activate('gate-travel-request')).toBe(true)
    await vi.waitFor(() => expect(readStatus(manager)).toBe('The transfer needs recovery.'))

    expect(commands[0]).toBe(commands[1])
    expect(commands[0]).toBe(commands[2])
    expect(retryDelays).toEqual([120, 320])
    expect(manager.activate('gate-travel-recover')).toBe(true)
    await vi.waitFor(() => expect(readStatus(manager)).toBe('Arrived at the destination gate.'))

    expect(commands[3]?.commandName).toBe('mmoomm.gate.reserve')
    expect(commands[3]?.operationId).toBe(ids.transfer)
    expect(commands[3]?.payload).toEqual({ sourceGateId: ids.solGate, destinationGateId: ids.frontierGate })
    expect(commands.slice(4).map((command) => command.commandName)).toEqual([
      'mmoomm.gate.commit',
      'mmoomm.gate.recover',
      'mmoomm.gate.arrive'
    ])
    manager.dispose()
  })
})
