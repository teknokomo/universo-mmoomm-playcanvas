import { describe, expect, it } from 'vitest'
import {
  createMmoommRoomMovementPrimitives,
  findFreeSpawnPosition,
  orientedBodyBoxesOverlap,
  resolveSweptOrientedBodyContact,
  stepFixedTickMovement
} from '../roomMovement'

describe('MMOOMM-owned movement and geometry primitives', () => {
  it('uses acceleration and cruise speed for deterministic fixed ticks', () => {
    const state = { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, target: { x: 10, y: 0, z: 0 }, speed: 0 }
    const result = stepFixedTickMovement(state, 0.5, {
      cruiseSpeed: 5,
      acceleration: 10,
      deceleration: 10,
      arrivalRadius: 0.1
    })
    expect(result).toMatchObject({ arrived: false, blocked: false, state: { position: { x: 2.5, y: 0, z: 0 }, speed: 5 } })
    expect(state.position).toEqual({ x: 0, y: 0, z: 0 })
  })

  it('clamps movement before guard contact and treats oriented ship bodies as colliders', () => {
    const result = stepFixedTickMovement(
      { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, target: { x: 10, y: 0, z: 0 }, speed: 10 },
      1,
      {
        cruiseSpeed: 10,
        acceleration: 10,
        deceleration: 10,
        arrivalRadius: 0.1,
        guards: [{ center: { x: 5, y: 0, z: 0 }, halfExtents: { x: 1, y: 1, z: 1 } }],
        controlledHalfExtents: { x: 0.5, y: 0.5, z: 0.5 }
      }
    )
    expect(result.blocked).toBe(true)
    expect(result.state.position.x).toBeCloseTo(3.48, 2)
    expect(
      orientedBodyBoxesOverlap(
        { x: 0, y: 0, z: 0 },
        { x: 2, y: 1, z: 1 },
        { x: 1, y: 0, z: 0 },
        { x: 3, y: 0, z: 0 },
        { x: 1, y: 1, z: 1 },
        { x: 1, y: 0, z: 0 }
      )
    ).toBe(true)
    expect(
      orientedBodyBoxesOverlap(
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 1, z: 1 },
        { x: 1, y: 0, z: 0 },
        { x: 5, y: 0, z: 0 },
        { x: 1, y: 1, z: 1 },
        { x: 1, y: 0, z: 0 }
      )
    ).toBe(false)
  })

  it('finds collision-free spawn points and first swept-body contacts', () => {
    const spawn = findFreeSpawnPosition({
      origin: { x: 0, y: 0, z: 0 },
      blockers: [{ center: { x: 0, y: 0, z: 0 }, halfExtents: { x: 2, y: 2, z: 2 } }],
      bodyRadius: 1,
      safetyMargin: 1,
      maxAttempts: 64,
      ringSpacing: 4
    })
    expect(spawn).not.toBeNull()
    expect(Math.hypot(spawn!.x, spawn!.y, spawn!.z)).toBeGreaterThan(4)
    const contact = resolveSweptOrientedBodyContact({
      leftFrom: { x: -5, y: 0, z: 0 },
      leftTo: { x: 5, y: 0, z: 0 },
      leftHalfExtents: { x: 1, y: 1, z: 1 },
      leftHeading: { x: 1, y: 0, z: 0 },
      rightFrom: { x: 5, y: 0, z: 0 },
      rightTo: { x: -5, y: 0, z: 0 },
      rightHalfExtents: { x: 1, y: 1, z: 1 },
      rightHeading: { x: -1, y: 0, z: 0 }
    })
    expect(contact).not.toBeNull()
    expect(contact!.contactTime).toBeGreaterThan(0)
    expect(contact!.contactTime).toBeLessThan(0.5)
    expect(createMmoommRoomMovementPrimitives().findFreeSpawnPosition).toBe(findFreeSpawnPosition)
  })
})
