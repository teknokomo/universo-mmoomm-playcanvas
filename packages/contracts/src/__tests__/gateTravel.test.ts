import { describe, expect, it } from 'vitest'
import {
  buildMmoommGateTravelDestinations,
  mmoommGateTravelCommandResponseSchema,
  mmoommGateTravelCommandSchema,
  mmoommGateDirectoryGateSchema,
  mmoommGateDirectoryWorldSchema
} from '../gateTravel'

const ids = {
  solWorld: '019f47f2-5c42-7c9a-8f11-9f64a8c2d901',
  frontierWorld: '019f47f2-5c42-7c9a-8f11-9f64a8c2d902',
  nebulaWorld: '019f47f2-5c42-7c9a-8f11-9f64a8c2d903',
  solGate: '019f47f2-5c42-7c9a-8f11-9f64a8c2d904',
  frontierGate: '019f47f2-5c42-7c9a-8f11-9f64a8c2d905',
  nebulaGate: '019f47f2-5c42-7c9a-8f11-9f64a8c2d906',
  ship: '019f47f2-5c42-7c9a-8f11-9f64a8c2d907',
  transfer: '019f47f2-5c42-7c9a-8f11-9f64a8c2d908'
}

const worlds = [
  { worldId: ids.solWorld, code: 'SOL', nameEn: 'Sol System', nameRu: 'Система Солнца' },
  { worldId: ids.frontierWorld, code: 'FRONTIER', nameEn: 'Frontier Reach', nameRu: 'Пограничье' },
  { worldId: ids.nebulaWorld, code: 'NEBULA', nameEn: 'Nebula Expanse', nameRu: 'Туманная даль' }
]

const gates = [
  {
    gateId: ids.solGate,
    code: 'GATE-SOL-FRONTIER',
    nameEn: 'Frontier Gate',
    nameRu: 'Врата в Пограничье',
    routeCode: 'SOL-FRONTIER',
    worldId: ids.solWorld,
    destinationWorldId: ids.frontierWorld
  },
  {
    gateId: ids.frontierGate,
    code: 'GATE-FRONTIER-SOL',
    nameEn: 'Sol Gate',
    nameRu: 'Врата к Солнцу',
    routeCode: 'SOL-FRONTIER',
    worldId: ids.frontierWorld,
    destinationWorldId: ids.solWorld
  },
  {
    gateId: ids.nebulaGate,
    code: 'GATE-FRONTIER-NEBULA',
    nameEn: 'Nebula Gate',
    nameRu: 'Врата в Туманную даль',
    routeCode: 'FRONTIER-NEBULA',
    worldId: ids.frontierWorld,
    destinationWorldId: ids.nebulaWorld
  }
]

describe('MMOOMM gate travel contracts', () => {
  it('accepts only strict UUID v7 gate commands without client position fields', () => {
    const reserve = {
      contractVersion: 1,
      operationId: ids.transfer,
      scope: 'runtime',
      commandName: 'mmoomm.gate.reserve',
      payload: { sourceGateId: ids.solGate, destinationGateId: ids.frontierGate }
    }
    expect(mmoommGateTravelCommandSchema.safeParse(reserve).success).toBe(true)
    expect(
      mmoommGateTravelCommandSchema.safeParse({
        ...reserve,
        payload: { ...reserve.payload, position: { x: 1, y: 2, z: 3 } }
      }).success
    ).toBe(false)
    expect(
      mmoommGateTravelCommandSchema.safeParse({
        ...reserve,
        payload: { sourceGateId: ids.solGate, destinationGateId: ids.solGate }
      }).success
    ).toBe(false)
    expect(
      mmoommGateTravelCommandSchema.safeParse({
        ...reserve,
        operationId: '019f47f2-5c42-4c9a-8f11-9f64a8c2d901'
      }).success
    ).toBe(false)
  })

  it('accepts compact idempotent results but rejects position data in host responses', () => {
    expect(
      mmoommGateTravelCommandResponseSchema.safeParse({
        contractVersion: 1,
        operationId: ids.transfer,
        status: 'completed',
        result: { transferId: ids.transfer, shipId: ids.ship, status: 'committed' }
      }).success
    ).toBe(true)
    expect(
      mmoommGateTravelCommandResponseSchema.safeParse({
        contractVersion: 1,
        operationId: ids.transfer,
        status: 'completed',
        result: {
          transferId: ids.transfer,
          shipId: ids.ship,
          sourceWorldId: ids.solWorld,
          sourceGateId: ids.solGate,
          destinationWorldId: ids.frontierWorld,
          destinationGateId: ids.frontierGate,
          status: 'arrived',
          position: { x: 120, y: 0, z: 0 }
        }
      }).success
    ).toBe(false)
  })

  it('pairs both reciprocal Sol/Frontier directions and excludes the one-way Nebula candidate', () => {
    const parsedGates = gates.map((gate) => mmoommGateDirectoryGateSchema.parse(gate))
    const parsedWorlds = worlds.map((world) => mmoommGateDirectoryWorldSchema.parse(world))
    const choices = buildMmoommGateTravelDestinations(parsedGates, parsedWorlds)

    expect(choices).toHaveLength(2)
    expect(choices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceGateId: ids.solGate,
          destinationGateId: ids.frontierGate,
          sourceWorldCode: 'SOL',
          destinationWorldCode: 'FRONTIER'
        }),
        expect.objectContaining({
          sourceGateId: ids.frontierGate,
          destinationGateId: ids.solGate,
          sourceWorldCode: 'FRONTIER',
          destinationWorldCode: 'SOL'
        })
      ])
    )
  })
})
