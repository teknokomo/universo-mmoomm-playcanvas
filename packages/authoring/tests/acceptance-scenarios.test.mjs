import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  getMmoommAcceptanceScenario,
  MMOOMM_ACCEPTANCE_SCENARIO_CATALOG,
  parseMmoommAcceptanceScenarioCatalog,
  validateMmoommAcceptanceScenarioCatalog
} from '../src/generator/acceptanceScenarios.mjs'

const rootManifestUrl = new URL('../../../package.json', import.meta.url)
const rootManifest = JSON.parse(await readFile(rootManifestUrl, 'utf8'))

test('catalog exposes supported product workflows with bilingual steps and concrete surfaces', () => {
  const catalog = MMOOMM_ACCEPTANCE_SCENARIO_CATALOG
  assert.equal(catalog.catalogVersion, '1.0.0')
  assert.equal(catalog.target.applicationKey, 'mmoomm-app')
  assert.equal(catalog.scenarios.length, 8)
  assert.deepEqual(
    catalog.scenarios.map((scenario) => scenario.feature),
    ['mining', 'economy', 'ship-operations', 'production', 'mission', 'navigation', 'exploration', 'ringo']
  )

  for (const scenario of catalog.scenarios) {
    assert.ok(scenario.surfaces.length > 0, scenario.id)
    assert.ok(scenario.steps.length > 0, scenario.id)
    for (const localized of [scenario.title, scenario.summary, ...scenario.preconditions]) {
      assert.deepEqual(Object.keys(localized).sort(), ['en', 'ru'])
      assert.ok(localized.en.trim())
      assert.ok(localized.ru.trim())
    }
    for (const step of scenario.steps) {
      assert.ok(step.label.en.trim())
      assert.ok(step.label.ru.trim())
      assert.ok(step.expectedEffect.description.en.trim())
      assert.ok(step.expectedEffect.description.ru.trim())
      assert.ok(scenario.surfaces.some((surface) => surface.id === step.surfaceId))
    }
  }
  assert.equal(getMmoommAcceptanceScenario('mmoomm.navigation.complete-gate-transfer')?.feature, 'navigation')
  assert.equal(getMmoommAcceptanceScenario('unknown.scenario'), undefined)
  assert.ok(Object.isFrozen(catalog.scenarios))
  assert.ok(Object.isFrozen(catalog.scenarios[0].steps[0].operation))
})

test('catalog evidence paths and authored data references exist in product authoring sources', async () => {
  const sourceCache = new Map()
  const readSource = async (path) => {
    if (!sourceCache.has(path)) {
      sourceCache.set(path, await readFile(new URL(`../../../${path}`, import.meta.url), 'utf8'))
    }
    return sourceCache.get(path)
  }

  for (const scenario of MMOOMM_ACCEPTANCE_SCENARIO_CATALOG.scenarios) {
    const evidenceFiles = scenario.surfaces.flatMap((surface) => surface.sourceFiles)
    const evidence = await Promise.all(evidenceFiles.map(readSource))
    const evidenceText = evidence.join('\n')
    for (const reference of scenario.dataRefs) {
      const objectExists = evidence.some((source) => source.includes(reference.objectCodename))
      const rowExists = evidence.some((source) => source.includes(`key: '${reference.key}'`))
      assert.ok(objectExists && rowExists, `${scenario.id}: ${reference.objectCodename}:${reference.key}`)
    }
    for (const step of scenario.steps) {
      const { kind, name } = step.operation
      const action = name.split('.').at(-1)
      const operationIsPresent =
        evidenceText.includes(name) ||
        (kind === 'browser-client-method' && evidenceText.includes(`client.${name}(`)) ||
        (kind === 'host-command' &&
          (name.startsWith('mmoomm.mission.') || name.startsWith('mmoomm.production.')) &&
          evidenceText.includes(`mmoomm.${name.split('.')[1]}.\u0024{action}`) &&
          evidenceText.includes(`'${action}'`))
      assert.ok(operationIsPresent, `${scenario.id}: ${kind} ${name} has no matching product implementation evidence`)
    }
  }
})

test('root package export resolves the catalog and includes its source in packed files', async () => {
  const exportedCatalog = rootManifest.exports['./acceptance-scenarios']
  assert.deepEqual(exportedCatalog, {
    types: './packages/authoring/src/generator/acceptanceScenarios.d.ts',
    import: './packages/authoring/src/generator/acceptanceScenarios.mjs'
  })
  assert.ok(rootManifest.files.includes('packages/authoring/src'))
  await readFile(new URL(exportedCatalog.types, rootManifestUrl), 'utf8')
  const packedEntry = await import(new URL(exportedCatalog.import, rootManifestUrl))
  assert.equal(packedEntry.MMOOMM_ACCEPTANCE_SCENARIO_CATALOG.catalogId, 'mmoomm.mvp-plus.acceptance')
})

test('catalog parser rejects unknown fields, missing locales, duplicate IDs, and unsupported actions', () => {
  const cloneCatalog = () => structuredClone(MMOOMM_ACCEPTANCE_SCENARIO_CATALOG)

  const withUnknownField = cloneCatalog()
  withUnknownField.unreviewed = true
  assert.throws(() => validateMmoommAcceptanceScenarioCatalog(withUnknownField), /expected exactly these keys/u)

  const missingRussian = cloneCatalog()
  delete missingRussian.scenarios[0].title.ru
  assert.throws(() => validateMmoommAcceptanceScenarioCatalog(missingRussian), /expected exactly these keys/u)

  const duplicateScenario = cloneCatalog()
  duplicateScenario.scenarios[1].id = duplicateScenario.scenarios[0].id
  assert.throws(() => validateMmoommAcceptanceScenarioCatalog(duplicateScenario), /scenario IDs must be unique/u)

  const unsupportedOperation = cloneCatalog()
  unsupportedOperation.scenarios[0].steps[0].operation.name = 'invented-mining-action'
  assert.throws(() => validateMmoommAcceptanceScenarioCatalog(unsupportedOperation), /unsupported format|supported MMOOMM surface/u)

  const sparseArray = cloneCatalog()
  sparseArray.scenarios[0].preconditions = Array(1)
  assert.throws(() => validateMmoommAcceptanceScenarioCatalog(sparseArray), /dense|data properties/u)

  assert.throws(() => parseMmoommAcceptanceScenarioCatalog('{invalid json'), /expected valid JSON/u)
})
