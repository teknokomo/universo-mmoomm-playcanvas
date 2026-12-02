import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const scriptPath = path.join(repoRoot, 'packages/authoring/projects/mmoomm-authoring/scripts/remote-ships.mjs')

test('remote ships destroy releases entities, material and canvas dataset markers idempotently', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-remote-ships-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const playcanvasStub = path.join(directory, 'playcanvas.mjs')
  const flightMathStub = path.join(directory, 'flight-math.mjs')
  await writeFile(
    playcanvasStub,
    `export class Color { constructor(x, y, z) { Object.assign(this, { x, y, z }) } }\n` +
      `export class Entity { constructor(name) { this.name = name; this.destroyCount = 0 } destroy() { this.destroyCount += 1 } }\n` +
      `export class Quat {}\nexport class Script {}\n` +
      `export class StandardMaterial { constructor() { this.destroyCount = 0 } update() {} destroy() { this.destroyCount += 1 } }\n` +
      `export class Vec3 {}\n`
  )
  await writeFile(
    flightMathStub,
    `export const DEFAULT_TURN_RESPONSE = 1; export const MAX_TURN_RADIANS_PER_FRAME = 1; ` +
      `export const REMOTE_SHIP_RENDER_CLEARANCE = 1; export const clampSegmentBeforeObstacleContact = () => null; ` +
      `export const createOrientedBox = () => ({}); export const lerpVector3 = (value) => value; ` +
      `export const normalizeForward = (value) => value; export const resolvePositionOutsideObstacle = (value) => value; ` +
      `export const rotateForwardTowards = (value) => value;`
  )
  const source = await readFile(scriptPath, 'utf8')
  const moduleSource = source
    .replace("from 'playcanvas'", `from '${pathToFileURL(playcanvasStub).href}'`)
    .replace("from '@shared/flight-math'", `from '${pathToFileURL(flightMathStub).href}'`)
  const modulePath = path.join(directory, 'remote-ships.mjs')
  await writeFile(modulePath, moduleSource)
  const { RemoteShips } = await import(pathToFileURL(modulePath).href)

  const canvas = { dataset: { keep: 'untouched' } }
  const controlledEntity = { name: 'controlled' }
  const script = new RemoteShips()
  script.app = { graphicsDevice: { canvas }, root: { findByName: () => controlledEntity } }
  script.entity = controlledEntity
  script.initialize()
  script.applySnapshot([['ship-1', { position: { x: 1, y: 2, z: 3 }, heading: { x: 1, y: 0, z: 0 } }]])
  script.renderedShips.set('ship-1', { position: { x: 1, y: 2, z: 3 }, heading: { x: 1, y: 0, z: 0 } })
  const remoteEntity = {
    destroyCount: 0,
    destroy() {
      this.destroyCount += 1
    }
  }
  script.entities.set('ship-1', remoteEntity)
  script.forwards.set('ship-1', { x: 1, y: 0, z: 0 })
  const material = script.remoteMaterial
  assert.ok(canvas.dataset.remoteShipCount)

  script.destroy()
  script.destroy()

  assert.equal(remoteEntity.destroyCount, 1)
  assert.equal(material.destroyCount, 1)
  assert.equal(script.remoteMaterial, null)
  assert.equal(script.controlledEntity, null)
  assert.equal(script.canvas, null)
  assert.equal(script.entities.size, 0)
  assert.equal(script.renderedShips.size, 0)
  assert.equal(script.forwards.size, 0)
  assert.equal(script.snapshotShips.size, 0)
  assert.deepEqual(canvas.dataset, { keep: 'untouched' })
})
