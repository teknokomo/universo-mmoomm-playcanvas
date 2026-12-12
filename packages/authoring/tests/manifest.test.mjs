import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const manifestPath = new URL('../projects/mmoomm-authoring/manifest.json', import.meta.url)

test('authoring declares the fixed-revision neutral extension SDK peer', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.peerDependencies['@teknokomo/platformo-react-contracts'], '0.1.0')
  assert.equal(manifest.peerDependenciesMeta, undefined)
  assert.equal(manifest.dependencies?.['@teknokomo/platformo-react-contracts'], undefined)
  const root = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url), 'utf8'))
  assert.equal(root.dependencies['@teknokomo/mmoomm-contracts'], 'workspace:*')
  assert.equal(root.peerDependencies['@teknokomo/platformo-react-contracts'], '0.1.0')
  assert.equal(root.dependencies?.['@teknokomo/platformo-react-contracts'], undefined)
  assert.equal(
    root.devDependencies['@teknokomo/platformo-react-contracts'],
    'git+https://github.com/teknokomo/universo-platformo-react-contracts.git#baaba7d15e6477c03837feb9f846ee93cda64f28'
  )
  for (const packageName of ['runtime', 'server-policy']) {
    const productPackage = JSON.parse(await readFile(new URL(`../../${packageName}/package.json`, import.meta.url), 'utf8'))
    assert.equal(productPackage.dependencies['@teknokomo/mmoomm-contracts'], 'workspace:*')
    assert.equal(productPackage.devDependencies['@teknokomo/mmoomm-contracts'], undefined)
  }
  const workspace = await readFile(new URL('../../../pnpm-workspace.yaml', import.meta.url), 'utf8')
  assert.doesNotMatch(workspace, /@universo-react\/extension-sdk/u)
  assert.match(workspace, /autoInstallPeers: false/u)
})

test('authoring manifest contains the three canonical MMOOMM scripts', async () => {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  assert.equal(manifest.projectCodename, 'mmoomm_authoring')
  assert.deepEqual(manifest.scripts.map((entry) => entry.file).sort(), [
    'scripts/flight-control.mjs',
    'scripts/follow-camera.mjs',
    'scripts/remote-ships.mjs'
  ])
  assert.equal(manifest.libraries[0]?.file, 'scripts/libraries/flight-math.ts')
})

test('both project manifests hash their canonical scene and source files', async () => {
  for (const directory of ['mmoomm-authoring', 'visual-linkup-lab']) {
    const projectRoot = new URL(`../projects/${directory}/`, import.meta.url)
    const manifest = JSON.parse(await readFile(new URL('manifest.json', projectRoot), 'utf8'))
    assert.equal(manifest.scenes.length, 1)
    for (const collection of ['scenes', 'scripts', 'libraries']) {
      for (const entry of manifest[collection]) {
        const bytes = await readFile(new URL(entry.file, projectRoot))
        assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, `${directory}/${entry.file}`)
      }
    }
  }
})

test('canonical scenes preserve native bindings and Visual Linkup Lab geometry without scripts', async () => {
  const authoring = JSON.parse(await readFile(new URL('../projects/mmoomm-authoring/scenes/main-scene.json', import.meta.url), 'utf8'))
  assert.equal(authoring.metadata.productId, 'universo-mmoomm')
  const ship = authoring.entities.find((entity) => entity.name === 'MMOOMM Ship')
  const camera = authoring.entities.find((entity) => entity.name === 'MMOOMM Follow Camera')
  assert.deepEqual(ship.components.script.order, ['flightControl', 'remoteShips'])
  assert.deepEqual(camera.components.script.order, ['followCamera'])

  const controlledEntityBindings = authoring.entities.flatMap((entity) =>
    Object.entries(entity.components.script?.scripts ?? {}).flatMap(([scriptName, script]) => {
      const controlledEntityName = script.attributes?.controlledEntityName
      const controlledEntityId = script.attributes?.controlledEntityId
      return typeof controlledEntityName === 'string' && typeof controlledEntityId === 'string'
        ? [{ scriptName, controlledEntityName, controlledEntityId }]
        : []
    })
  )
  assert.deepEqual(controlledEntityBindings.map(({ scriptName }) => scriptName).sort(), ['flightControl', 'followCamera', 'remoteShips'])
  for (const { scriptName, controlledEntityName, controlledEntityId } of controlledEntityBindings) {
    assert.deepEqual(
      authoring.entities.filter((entity) => entity.name === controlledEntityName).map((entity) => entity.id),
      [ship.id],
      `${scriptName} controlledEntityName must resolve to the ship exactly once`
    )
    assert.equal(controlledEntityId, ship.id, `${scriptName} controlledEntityId must resolve to the ship stable ID`)
  }

  const authoringRoot = new URL('../projects/mmoomm-authoring/', import.meta.url)
  const authoringManifest = JSON.parse(await readFile(new URL('manifest.json', authoringRoot), 'utf8'))
  for (const script of authoringManifest.scripts) {
    const source = await readFile(new URL(script.file, authoringRoot), 'utf8')
    assert.match(source, /controlledEntityName:\s*\{\s*type:\s*'string',\s*default:\s*'controlled'\s*\}/u, script.file)
    assert.match(source, /root\.findByName\(this\.controlledEntityName\)/u, script.file)
    assert.match(source, /controlledEntityId:\s*\{\s*type:\s*'string',\s*default:\s*''\s*\}/u, script.file)
    assert.match(source, /root\.findByName\(this\.controlledEntityId\)/u, script.file)
  }

  assert.equal(ship.components.script.enabled, true)
  assert.equal(ship.components.script.scripts.flightControl.enabled, true)

  const visual = JSON.parse(await readFile(new URL('../projects/visual-linkup-lab/scenes/main-scene.json', import.meta.url), 'utf8'))
  assert.equal(visual.metadata.productId, 'universo-mmoomm')
  assert.equal(visual.entities.length, 148)
  assert.equal(visual.assets.length, 144)
  assert.equal(visual.metadata.mmoomm.visualLab.variantCount, 16)
  assert.equal(
    visual.entities.every((entity) => !('script' in entity.components)),
    true
  )
})

test('fixed-tick flight room options identify the MMOOMM product adapter', async () => {
  const flight = await readFile(new URL('../modules/fixed-tick-flight-runtime.ts', import.meta.url), 'utf8')
  const executable = flight.replace(/^import .*$/mu, '').replace(/@AtServer\(\)/gu, '')
  const previousExtensionModule = globalThis.ExtensionModule
  globalThis.ExtensionModule = class {}
  try {
    const module = await import(`data:text/javascript;base64,${Buffer.from(executable).toString('base64')}`)
    const runtime = new module.default()
    runtime.ctx = { records: { list: async () => [] } }
    const options = await runtime.createRealtimeRoomOptions({ scene: { objects: [] } })
    assert.deepEqual(options.product, { productId: 'universo-mmoomm', productVersion: '0.1.0' })
    assert.equal(options.cruiseSpeed, 36)
  } finally {
    if (previousExtensionModule === undefined) delete globalThis.ExtensionModule
    else globalThis.ExtensionModule = previousExtensionModule
  }
})

test('generator data references module source files without duplicating their source text', async () => {
  const data = await readFile(new URL('../src/generator/data.ts', import.meta.url), 'utf8')
  const flight = await readFile(new URL('../modules/fixed-tick-flight-runtime.ts', import.meta.url), 'utf8')
  const economy = await readFile(new URL('../modules/mmoomm-economy-posting-module.ts', import.meta.url), 'utf8')
  assert.match(flight, /createRealtimeRoomOptions/u)
  assert.match(economy, /buildEconomyMovements/u)
  assert.equal(data.includes('createRealtimeRoomOptions'), false)
  assert.equal(data.includes('buildEconomyMovements'), false)
  assert.match(data, /packages\/authoring\/modules\/fixed-tick-flight-runtime\.ts/u)
  assert.match(data, /packages\/authoring\/modules\/mmoomm-economy-posting-module\.ts/u)
})
