import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const domainSource = await readFile(new URL('../src/generator/domainData.ts', import.meta.url), 'utf8')
const shipOperationsSource = await readFile(new URL('../src/generator/shipOperationsDomainData.ts', import.meta.url), 'utf8')
const economySource = await readFile(new URL('../src/generator/data.ts', import.meta.url), 'utf8')

test('ship operations structures are included in generated MMOOMM domain data', () => {
  assert.ok(domainSource.includes("import { SHIP_OPERATIONS_DOMAIN_DATA } from './shipOperationsDomainData.js'"))
  assert.ok(domainSource.includes('...SHIP_OPERATIONS_DOMAIN_DATA.objects'))
  assert.ok(domainSource.includes('...SHIP_OPERATIONS_DOMAIN_DATA.rows'))
  for (const objectCode of [
    'MmoommItemDefinition',
    'MmoommShipModel',
    'MmoommOperationsStation',
    'MmoommShipOperationsState',
    'MmoommStationInventoryState',
    'MmoommShipOperationJournal'
  ]) {
    assert.ok(shipOperationsSource.includes("codename: '" + objectCode + "'"), 'Missing domain structure ' + objectCode)
  }
})

test('item catalog seeds include localized units, mass, volume, and fitting compatibility', () => {
  for (const itemCode of ['ORE', 'ALLOY', 'FUEL', 'POWER_CELL', 'MINING_LASER', 'CARGO_EXPANDER']) {
    assert.ok(shipOperationsSource.includes("Code: '" + itemCode + "'"), 'Missing item seed ' + itemCode)
  }
  assert.ok(shipOperationsSource.includes("UnitCode: 'Kg'"))
  assert.ok(shipOperationsSource.includes("UnitCode: 'Liter'"))
  assert.ok(shipOperationsSource.includes('VolumeMilliliters'))
  assert.ok(shipOperationsSource.includes('CompatibleSlotKindsJson'))
  assert.ok(shipOperationsSource.includes('CargoMassBonusGrams'))
  assert.ok(shipOperationsSource.includes('CargoVolumeBonusMilliliters'))
})

test('economy nomenclature covers every seeded ship item and station inventory item', () => {
  const economyStart = economySource.indexOf('  economy: {')
  const seedRowsStart = economySource.indexOf('    seedRows: [', economyStart)
  const seedRowsEnd = economySource.indexOf('\n    ]\n  },\n  mining:', seedRowsStart)
  assert.ok(economyStart >= 0 && seedRowsStart >= 0 && seedRowsEnd >= 0)

  const economySeedRows = economySource.slice(seedRowsStart, seedRowsEnd)
  const nomenclatureCodes = new Set(
    [...economySeedRows.matchAll(/objectCodename: NOMENCLATURE_CODE,[\s\S]*?Code: '([^']+)'/gu)].map((match) => match[1])
  )
  const itemDefinitionCodes = [...shipOperationsSource.matchAll(/objectCodename: 'MmoommItemDefinition',[\s\S]*?Code: '([^']+)'/gu)].map(
    (match) => match[1]
  )
  const initialInventoryMatch = shipOperationsSource.match(/InitialInventoryJson:\s*'([^']+)'/u)
  assert.ok(initialInventoryMatch, 'Missing station initial inventory seed')
  const initialInventoryCodes = Object.keys(JSON.parse(initialInventoryMatch[1]))

  for (const code of new Set([...itemDefinitionCodes, ...initialInventoryCodes])) {
    assert.ok(nomenclatureCodes.has(code), 'Missing economy nomenclature for ship inventory item ' + code)
  }
})

test('economy nomenclature mass, volume, and unit match the ship item catalog', () => {
  const itemCodes = ['ORE', 'ALLOY', 'FUEL', 'POWER_CELL', 'MINING_LASER', 'CARGO_EXPANDER']
  assert.match(economySource, /codename: 'VolumePerUnit', dataType: 'NUMBER', scale: 6/u)
  const seedBlock = (source, marker, code) => {
    const codeIndex = source.indexOf(`Code: '${code}'`)
    assert.notEqual(codeIndex, -1, `Missing ${code} seed`)
    const start = source.lastIndexOf(marker, codeIndex)
    const end = source.indexOf('\n      }', codeIndex)
    assert.ok(start >= 0 && end > start, `Could not isolate ${code} seed`)
    return source.slice(start, end)
  }
  const numericField = (block, field, code) => {
    const match = block.match(new RegExp(`${field}:\\s*([\\d.]+)`, 'u'))
    assert.ok(match, `Missing ${field} for ${code}`)
    return Number(match[1])
  }

  for (const code of itemCodes) {
    const item = seedBlock(shipOperationsSource, "objectCodename: 'MmoommItemDefinition',", code)
    const nomenclature = seedBlock(economySource, 'objectCodename: NOMENCLATURE_CODE,', code)
    const itemUnit = item.match(/UnitCode: '([^']+)'/u)?.[1]
    const nomenclatureUnit = nomenclature.match(/valueCodename: '([^']+)'/u)?.[1]

    assert.equal(nomenclatureUnit, itemUnit, `Unit mismatch for ${code}`)
    assert.equal(
      numericField(nomenclature, 'MassPerUnit', code),
      numericField(item, 'MassGrams', code) / 1_000,
      `Mass mismatch for ${code}`
    )
    assert.equal(
      numericField(nomenclature, 'VolumePerUnit', code),
      numericField(item, 'VolumeMilliliters', code) / 1_000_000,
      `Volume mismatch for ${code}`
    )
  }
})

test('flight gates use a shared explicit interaction distance measured in meters', () => {
  assert.match(domainSource, /FLIGHT_GATE_INTERACTION_RANGE_METERS\s*=\s*30/u)
  assert.match(domainSource, /codename: 'InteractionRange', dataType: 'NUMBER', precision: 15, required: true/u)
  assert.equal([...domainSource.matchAll(/InteractionRange: FLIGHT_GATE_INTERACTION_RANGE_METERS/gu)].length, 4)
})
