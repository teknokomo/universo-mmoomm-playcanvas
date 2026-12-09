import { describe, expect, it } from 'vitest'
import { createMmoommExplorationController, scanMmoommExploration } from '../explorationController'
import { evaluateMmoommExplorationScan } from '../explorationPolicy'

describe('MMOOMM exploration policy', () => {
  it('keeps site identity and reward hidden outside the matching server range', () => {
    expect(evaluateMmoommExplorationScan({ worldCode: 'SOL', position: { x: 0, y: 0, z: 0 }, hasPilotAccess: true })).toEqual({
      status: 'no_signal'
    })
  })

  it('does not reveal site details to a client without pilot access', () => {
    expect(evaluateMmoommExplorationScan({ worldCode: 'SOL', position: { x: -249, y: 7, z: 274 }, hasPilotAccess: false })).toEqual({
      status: 'no_signal'
    })
  })

  it('checks world and three dimensional range before returning the localized reward', () => {
    expect(evaluateMmoommExplorationScan({ worldCode: 'FRONTIER', position: { x: -249, y: 7, z: 274 }, hasPilotAccess: true })).toEqual({
      status: 'no_signal'
    })

    expect(evaluateMmoommExplorationScan({ worldCode: 'SOL', position: { x: -249, y: 7, z: 292 }, hasPilotAccess: true })).toMatchObject({
      status: 'discovery',
      discovery: {
        code: 'sol-uncharted-relay',
        worldCode: 'SOL',
        name: { en: 'Uncharted relay', ru: 'Неизвестный ретранслятор' },
        rewardExperience: 100
      }
    })

    expect(evaluateMmoommExplorationScan({ worldCode: 'SOL', position: { x: -249, y: 7, z: 292.01 }, hasPilotAccess: true })).toEqual({
      status: 'no_signal'
    })
  })

  it('exposes the pure policy through the room exploration controller', () => {
    const controller = createMmoommExplorationController()
    const input = { worldCode: 'SOL', position: { x: -249, y: 7, z: 274 }, hasPilotAccess: true }
    expect(controller.scan(input).status).toBe('discovery')
    expect(scanMmoommExploration(input)).toMatchObject({ status: 'discovery' })
  })
})
