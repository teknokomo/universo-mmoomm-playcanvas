import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL, URL } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const scriptsRoot = path.join(repoRoot, 'packages/authoring/projects/mmoomm-authoring/scripts')

const createScriptModule = async (directory, filename) => {
  const playcanvasPath = path.join(directory, 'playcanvas.mjs')
  const flightMathPath = path.join(directory, 'flight-math.mjs')
  const scriptPath = path.join(scriptsRoot, filename)
  const modulePath = path.join(directory, filename)
  const source = await readFile(scriptPath, 'utf8')
  const moduleSource = source
    .replaceAll("from 'playcanvas'", `from '${pathToFileURL(playcanvasPath).href}'`)
    .replaceAll("from '@shared/flight-math'", `from '${pathToFileURL(flightMathPath).href}'`)
  await writeFile(modulePath, moduleSource)
  return import(pathToFileURL(modulePath).href)
}

test('authoring scripts resolve controlled ships by editor name or stable runtime id', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-controlled-entity-'))
  t.after(() => rm(directory, { recursive: true, force: true }))

  await writeFile(
    path.join(directory, 'playcanvas.mjs'),
    `export class Color { constructor(x, y, z) { Object.assign(this, { x, y, z }) } }\n` +
      `export class Entity {}\nexport class Quat {}\nexport class Script {}\n` +
      `export class StandardMaterial { update() {} }\n` +
      `export class Vec3 { constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }) } }\n`
  )
  await writeFile(
    path.join(directory, 'flight-math.mjs'),
    `export const AUTHORITATIVE_HARD_RESYNC_DISTANCE = 1;\n` +
      `export const CAMERA_COLLISION_HALF_EXTENTS = { x: 1, y: 1, z: 1 };\n` +
      `export const DEFAULT_GUARD_CLEARANCE = 0;\n` +
      `export const DEFAULT_PREDICTION_ACCELERATION = 1;\n` +
      `export const DEFAULT_PREDICTION_DECELERATION = 1;\n` +
      `export const DEFAULT_TURN_RESPONSE = 1;\n` +
      `export const MAX_TURN_RADIANS_PER_FRAME = 1;\n` +
      `export const REMOTE_SHIP_RENDER_CLEARANCE = 1;\n` +
      `export const clampSegmentBeforeObstacleContact = () => null;\n` +
      `export const createAabbObstacleBox = () => ({});\n` +
      `export const createOrientedBox = () => ({});\n` +
      `export const distanceToAabbSurface = () => 0;\n` +
      `export const expandAabb = () => ({});\n` +
      `export const expandAabbForOrientedBody = () => ({});\n` +
      `export const lerpVector3 = (value) => value;\n` +
      `export const moveNumberTowards = (value) => value;\n` +
      `export const moveTowards = (value) => value;\n` +
      `export const normalizeForward = (value) => value;\n` +
      `export const resolveCameraPositionOutsideGuardBoxes = (value) => value;\n` +
      `export const resolveFollowCameraPosition = (value) => value;\n` +
      `export const resolvePositionOutsideObstacle = (value) => value;\n` +
      `export const rotateFollowCamera = (yaw) => ({ yaw });\n` +
      `export const rotateForwardTowards = (value) => value;\n` +
      `export const vectorLength = () => 0;\n` +
      `export const zoomFollowCamera = (value) => value;\n`
  )

  const [flightModule, cameraModule, remoteShipsModule] = await Promise.all([
    createScriptModule(directory, 'flight-control.mjs'),
    createScriptModule(directory, 'follow-camera.mjs'),
    createScriptModule(directory, 'remote-ships.mjs')
  ])

  for (const lookupMode of ['editor-name', 'stable-id']) {
    await t.test(lookupMode, () => {
      const ship = { name: 'mmoomm-ship', getPosition: () => ({ x: 1, y: 2, z: 3 }) }
      const camera = { name: 'mmoomm-follow-camera' }
      const root = {
        findByName(name) {
          if (lookupMode === 'editor-name' && name === 'MMOOMM Ship') return ship
          if (lookupMode === 'stable-id' && name === 'mmoomm-ship') return ship
          return null
        }
      }
      const app = { graphicsDevice: { canvas: { dataset: {} } }, root }

      const flight = new flightModule.FlightControl()
      Object.assign(flight, { app, entity: ship, controlledEntityName: 'MMOOMM Ship', controlledEntityId: 'mmoomm-ship' })
      flight.initialize()
      assert.equal(flight.controlledEntity, ship)

      const cameraScript = new cameraModule.FollowCamera()
      Object.assign(cameraScript, {
        app,
        entity: camera,
        controlledEntityName: 'MMOOMM Ship',
        controlledEntityId: 'mmoomm-ship'
      })
      cameraScript.initialize()
      assert.equal(cameraScript.targetEntity, ship)

      const remoteShips = new remoteShipsModule.RemoteShips()
      Object.assign(remoteShips, { app, entity: ship, controlledEntityName: 'MMOOMM Ship', controlledEntityId: 'mmoomm-ship' })
      remoteShips.initialize()
      assert.equal(remoteShips.controlledEntity, ship)
    })
  }
})
