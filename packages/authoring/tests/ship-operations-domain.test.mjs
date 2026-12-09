import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const domainSource = await readFile(new URL('../src/generator/domainData.ts', import.meta.url), 'utf8')
const shipOperationsSource = await readFile(new URL('../src/generator/shipOperationsDomainData.ts', import.meta.url), 'utf8')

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
  for (const itemCode of ['ORE', 'ALLOY', 'FUEL', 'MINING_LASER', 'CARGO_EXPANDER']) {
    assert.ok(shipOperationsSource.includes("Code: '" + itemCode + "'"), 'Missing item seed ' + itemCode)
  }
  assert.ok(shipOperationsSource.includes("UnitCode: 'Kg'"))
  assert.ok(shipOperationsSource.includes("UnitCode: 'Liter'"))
  assert.ok(shipOperationsSource.includes('VolumeMilliliters'))
  assert.ok(shipOperationsSource.includes('CompatibleSlotKindsJson'))
  assert.ok(shipOperationsSource.includes('CargoMassBonusGrams'))
  assert.ok(shipOperationsSource.includes('CargoVolumeBonusMilliliters'))
})

test('flight gates use a shared explicit interaction distance measured in meters', () => {
  assert.match(domainSource, /FLIGHT_GATE_INTERACTION_RANGE_METERS\s*=\s*30/u)
  assert.match(domainSource, /codename: 'InteractionRange', dataType: 'NUMBER', precision: 15, required: true/u)
  assert.equal([...domainSource.matchAll(/InteractionRange: FLIGHT_GATE_INTERACTION_RANGE_METERS/gu)].length, 4)
})
