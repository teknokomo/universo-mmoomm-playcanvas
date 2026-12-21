import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = await readFile(new URL('../src/generator/data.ts', import.meta.url), 'utf8')
const domainSource = await readFile(new URL('../src/generator/domainData.ts', import.meta.url), 'utf8')
const shipOperationsSource = await readFile(new URL('../src/generator/shipOperationsDomainData.ts', import.meta.url), 'utf8')
const economyPostingModule = await readFile(new URL('../modules/mmoomm-economy-posting-module.ts', import.meta.url), 'utf8')
const newline = String.fromCharCode(10)

const readJsonConstant = (name) => {
  const match = domainSource.match(new RegExp(`export const ${name}\\s*=\\s*'([^'\\r\\n]*)'`, 'u'))
  assert.ok(match, 'Missing ' + name)
  const json = match[1]
  return { json, value: JSON.parse(json) }
}

const componentNames = (definition) => [...definition.matchAll(/codename: '([^']+)',\s*dataType: '[A-Z]+'/gu)].map((match) => match[1])

const componentLine = (definition, codename) => {
  return componentDefinition(definition, codename)
}

const assertDataType = (definition, codename, dataType) => {
  assert.ok(componentLine(definition, codename).includes(`dataType: '${dataType}'`))
}

const assertComponentTypes = (definition, expectedTypes) => {
  for (const [codename, dataType] of Object.entries(expectedTypes)) assertDataType(definition, codename, dataType)
}

const componentDefinition = (definition, codename) => {
  const codenameStart = definition.indexOf("codename: '" + codename + "'")
  assert.notEqual(codenameStart, -1, 'Missing component ' + codename)
  const start = definition.lastIndexOf('{', codenameStart)
  let depth = 0
  let quote = null
  let escaped = false
  for (let index = start; index < definition.length; index += 1) {
    const character = definition[index]
    if (quote) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === quote) quote = null
      continue
    }
    if (character === "'" || character === '"') quote = character
    else if (character === '{') depth += 1
    else if (character === '}') {
      depth -= 1
      if (depth === 0) return definition.slice(start, index + 1)
    }
  }
  assert.fail('Missing end of component ' + codename)
}

const domainDataStart = domainSource.indexOf('export const MMOOMM_DOMAIN_DATA = {')
const domainObjectsStart = domainSource.indexOf('  objects: [', domainDataStart)
const domainRowsStart = domainSource.indexOf('  rows: [', domainObjectsStart)
const domainRowsEnd = domainSource.indexOf(newline + '  ]' + newline + '}', domainRowsStart)
assert.ok(domainDataStart >= 0 && domainObjectsStart >= 0 && domainRowsStart >= 0 && domainRowsEnd >= 0)
const domainObjects = domainSource.slice(domainObjectsStart, domainRowsStart)
const domainRows = domainSource.slice(domainRowsStart, domainRowsEnd)

const readDomainObject = (codename) => {
  const marker = 'codename: ' + codename + ','
  const start = domainObjects.indexOf(marker)
  assert.notEqual(start, -1, 'Missing domain object ' + codename)
  const end = domainObjects.indexOf(newline + '    },', start)
  assert.notEqual(end, -1, 'Missing end of domain object ' + codename)
  return domainObjects.slice(start, end)
}

const resolveObjectCodename = (expression) => {
  if (expression.startsWith("'")) return expression.slice(1, -1)
  const declaration = domainSource.match(new RegExp(`export const ${expression} = '([^']+)'`, 'u'))
  assert.ok(declaration, 'Missing object codename declaration ' + expression)
  return declaration[1]
}

test('MMOOMM authoring declares unique objects and unique seed row identities', () => {
  const domainObjectExpressions = [...domainObjects.matchAll(/^ {6}codename: ('[^']+'|[A-Z][A-Z0-9_]*),/gmu)].map((match) => match[1])
  const shipObjectExpressions = [...shipOperationsSource.matchAll(/^ {6}codename: ('[^']+'|[A-Z][A-Z0-9_]*),/gmu)].map((match) => match[1])
  const objectCodenames = [...domainObjectExpressions, ...shipObjectExpressions].map(resolveObjectCodename)
  assert.ok(objectCodenames.length > 0)
  assert.equal(new Set(objectCodenames).size, objectCodenames.length, 'Object codenames must be unique')

  const mainSeedIdentities = [...domainRows.matchAll(/^ {6}objectCodename:\s*('[^']+'|[A-Z][A-Z0-9_]*),\s*\n {6}key:\s*'([^']+)'/gmu)]
  const shipSeedIdentities = [
    ...shipOperationsSource.matchAll(/^ {6}objectCodename:\s*('[^']+'|[A-Z][A-Z0-9_]*),\s*\n {6}key:\s*'([^']+)'/gmu)
  ]
  const seedIdentities = [...mainSeedIdentities, ...shipSeedIdentities].map((match) => `${resolveObjectCodename(match[1])}:${match[2]}`)
  assert.ok(seedIdentities.length > 0)
  assert.equal(new Set(seedIdentities).size, seedIdentities.length, 'Seed row identities must be unique per object')
})

test('authored domain string literals stay within the platform STRING seed bound', () => {
  const maximumLength = 4096
  for (const authoredSource of [domainSource, shipOperationsSource]) {
    const stringLiterals = [...authoredSource.matchAll(/'((?:\\.|[^'\\])*)'/gu)].map((match) => match[1])
    for (const value of stringLiterals) {
      assert.ok(value.length <= maximumLength, 'STRING seed literal exceeds the character bound')
      assert.ok(Buffer.byteLength(value, 'utf8') <= maximumLength, 'STRING seed literal exceeds the UTF-8 byte bound')
    }
  }
})

test('production recipe and starter inventory JSON are valid, canonical, and bounded', () => {
  const maxLength = Number(domainSource.match(/PRODUCTION_CATALOG_JSON_MAX_LENGTH = (\d+)/u)?.[1])
  assert.equal(maxLength, 4096)
  const recipesSeed = readJsonConstant('PRODUCTION_RECIPE_CATALOG_JSON')
  const inventorySeed = readJsonConstant('PRODUCTION_STARTER_INVENTORY_JSON')

  for (const seed of [recipesSeed, inventorySeed]) {
    assert.ok(seed.json.length <= maxLength)
    assert.ok(Buffer.byteLength(seed.json, 'utf8') <= maxLength)
    assert.ok(Array.isArray(seed.value))
  }

  const recipes = recipesSeed.value
  assert.deepEqual(
    recipes.map((recipe) => recipe.recipeId),
    ['smelt-ore', 'craft-module', 'assemble-engine']
  )
  assert.equal(new Set(recipes.map((recipe) => recipe.recipeId)).size, recipes.length)
  assert.ok(recipes.length <= 256)

  const recipeItemIds = new Set()
  const recipeUnitIds = new Set()
  for (const recipe of recipes) {
    assert.deepEqual(Object.keys(recipe), ['recipeId', 'durationMsPerBatch', 'inputs', 'outputs'])
    assert.match(recipe.recipeId, /^[a-z][a-z0-9-]*$/u)
    assert.ok(Number.isSafeInteger(recipe.durationMsPerBatch) && recipe.durationMsPerBatch > 0)
    assert.ok(Array.isArray(recipe.inputs) && recipe.inputs.length <= 64)
    assert.ok(Array.isArray(recipe.outputs) && recipe.outputs.length > 0 && recipe.outputs.length <= 64)
    for (const line of [...recipe.inputs, ...recipe.outputs]) {
      assert.deepEqual(Object.keys(line), ['itemId', 'unitId', 'quantity'])
      assert.match(line.itemId, /^[A-Z][A-Z0-9_-]*$/u)
      assert.match(line.unitId, /^[A-Z][A-Za-z0-9_-]*$/u)
      assert.ok(Number.isSafeInteger(line.quantity) && line.quantity > 0)
      recipeItemIds.add(line.itemId)
      recipeUnitIds.add(line.unitId)
    }
  }

  const inventory = inventorySeed.value
  assert.ok(inventory.length > 0 && inventory.length <= 4096)
  for (const line of inventory) {
    assert.deepEqual(Object.keys(line), ['itemId', 'unitId', 'quantity'])
    assert.match(line.itemId, /^[A-Z][A-Z0-9_-]*$/u)
    assert.match(line.unitId, /^[A-Z][A-Za-z0-9_-]*$/u)
    assert.ok(Number.isSafeInteger(line.quantity) && line.quantity > 0)
    recipeItemIds.add(line.itemId)
    recipeUnitIds.add(line.unitId)
  }

  const economyStart = source.indexOf('  economy: {')
  const economySeedRowsStart = source.indexOf('    seedRows: [', economyStart)
  const economySeedRowsEnd = source.indexOf(newline + '    ]' + newline + '  },' + newline + '  mining:', economySeedRowsStart)
  assert.ok(economyStart >= 0 && economySeedRowsStart >= 0 && economySeedRowsEnd >= 0)
  const economySeedRows = source.slice(economySeedRowsStart, economySeedRowsEnd)
  const itemCodes = new Set([...economySeedRows.matchAll(/Code: '([A-Z]+)'/gu)].map((match) => match[1]))
  for (const itemId of recipeItemIds) assert.ok(itemCodes.has(itemId), 'Missing authored nomenclature ' + itemId)

  const unitEnumStart = source.indexOf('codename: UNIT_ENUM', economyStart)
  const unitValuesStart = source.indexOf('values: [', unitEnumStart)
  const unitValuesEnd = source.indexOf(newline + '        ]', unitValuesStart)
  const unitValues = source.slice(unitValuesStart, unitValuesEnd)
  const unitCodenames = new Set([...unitValues.matchAll(/\{ codename: '([^']+)'/gu)].map((match) => match[1]))
  for (const unitId of recipeUnitIds) assert.ok(unitCodenames.has(unitId), 'Missing authored unit ' + unitId)
})

test('production objects match the host schema and seed only the shared catalog', () => {
  const catalog = readDomainObject('PRODUCTION_CATALOG_CODE')
  const facility = readDomainObject('PRODUCTION_FACILITY_CODE')
  const state = readDomainObject('PRODUCTION_STATE_CODE')

  assert.deepEqual(componentNames(catalog), ['Code', 'RecipeCatalogJson', 'StarterInventoryJson', 'WorldId'])
  assert.deepEqual(componentNames(facility), ['Code', 'NameEn', 'NameRu', 'OwnerUserId', 'WorldId'])
  assert.deepEqual(componentNames(state), ['OwnerUserId', 'FacilityId', 'WorldId', 'Revision', 'StateJson'])

  for (const codename of ['Code', 'RecipeCatalogJson', 'StarterInventoryJson']) {
    const line = componentLine(catalog, codename)
    assert.ok(line.includes("dataType: 'STRING'"))
    assert.ok(line.includes('required: true'))
    assert.ok(!line.includes('serverOwned: true'))
  }
  assert.ok(
    componentLine(catalog, 'WorldId').includes("dataType: 'REF'") &&
      componentLine(catalog, 'WorldId').includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }")
  )

  for (const codename of ['NameEn', 'NameRu']) {
    const line = componentLine(facility, codename)
    assert.ok(line.includes('required: true'))
    assert.ok(!line.includes('serverOwned: true'))
  }
  for (const codename of ['Code', 'NameEn', 'NameRu']) assert.ok(componentLine(facility, codename).includes("dataType: 'STRING'"))
  assert.ok(componentLine(facility, 'Code').includes('serverOwned: true'))
  const facilityWorldField = componentDefinition(facility, 'WorldId')
  assert.ok(
    facilityWorldField.includes("dataType: 'REF'") &&
      facilityWorldField.includes('serverOwned: true') &&
      facilityWorldField.includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }")
  )
  assert.ok(
    componentLine(facility, 'OwnerUserId').includes("dataType: 'STRING'") &&
      componentLine(facility, 'OwnerUserId').includes('required: true, serverOwned: true')
  )

  for (const [codename, dataType] of [
    ['OwnerUserId', 'STRING'],
    ['FacilityId', 'REF'],
    ['WorldId', 'REF'],
    ['Revision', 'NUMBER'],
    ['StateJson', 'STRING']
  ]) {
    const line = componentLine(state, codename)
    assert.ok(line.includes("dataType: '" + dataType + "'"))
    assert.ok(line.includes('required: true'))
    assert.ok(line.includes('serverOwned: true'))
  }
  assert.ok(componentLine(state, 'FacilityId').includes("ref: { kind: 'object', codename: PRODUCTION_FACILITY_CODE }"))
  assert.ok(componentLine(state, 'WorldId').includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }"))
  assert.ok(componentLine(state, 'Revision').includes('precision: 15'))

  const catalogRowStart = domainRows.indexOf('objectCodename: PRODUCTION_CATALOG_CODE')
  const catalogRowEnd = domainRows.indexOf(newline + '      }', catalogRowStart)
  assert.ok(catalogRowStart >= 0 && catalogRowEnd >= 0)
  const catalogRow = domainRows.slice(catalogRowStart, catalogRowEnd)
  assert.ok(domainSource.includes("PRODUCTION_CATALOG_ROW_CODE = 'starter'"))
  assert.ok(catalogRow.includes("key: 'starter'"))
  assert.ok(catalogRow.includes('Code: PRODUCTION_CATALOG_ROW_CODE'))
  assert.ok(catalogRow.includes('RecipeCatalogJson: PRODUCTION_RECIPE_CATALOG_JSON'))
  assert.ok(catalogRow.includes('StarterInventoryJson: PRODUCTION_STARTER_INVENTORY_JSON'))
  assert.ok(catalogRow.includes("WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } }"))

  const defaultWorldStart = domainRows.indexOf('objectCodename: FLIGHT_WORLD_CODE')
  const defaultWorldEnd = domainRows.indexOf(newline + '      },', defaultWorldStart)
  const defaultWorldRow = domainRows.slice(defaultWorldStart, defaultWorldEnd)
  assert.ok(defaultWorldRow.includes("key: 'sol'"))
  assert.ok(defaultWorldRow.includes('IsDefault: true'))
  assert.ok(!domainRows.includes('objectCodename: PRODUCTION_FACILITY_CODE'))
  assert.ok(!domainRows.includes('objectCodename: PRODUCTION_STATE_CODE'))
})

test('organization runtime records are server-owned and seeded from bounded product rules', () => {
  const organization = readDomainObject('ORGANIZATION_CODE')
  const member = readDomainObject('ORGANIZATION_MEMBER_CODE')
  const invitation = readDomainObject('ORGANIZATION_INVITATION_CODE')
  const storage = readDomainObject('ORGANIZATION_STORAGE_ITEM_CODE')
  const journal = readDomainObject('ORGANIZATION_JOURNAL_ENTRY_CODE')
  const rules = readDomainObject('ORGANIZATION_RULES_CODE')

  assert.deepEqual(componentNames(organization), [
    'Name',
    'Description',
    'OwnerUserId',
    'Revision',
    'StorageCapacityUnits',
    'MaximumMembers',
    'MaximumPendingInvitations',
    'InvitationLifetimeMs',
    'CreatedAtMs'
  ])
  assert.deepEqual(componentNames(member), ['OrganizationId', 'UserId', 'Role', 'Status', 'JoinedAtMs', 'RemovedAtMs'])
  assert.deepEqual(componentNames(invitation), [
    'OrganizationId',
    'InvitedUserId',
    'InvitedByUserId',
    'Role',
    'Status',
    'CreatedAtMs',
    'ExpiresAtMs',
    'AcceptedAtMs',
    'RevokedAtMs'
  ])
  assert.deepEqual(componentNames(storage), [
    'OrganizationId',
    'ItemDefinitionId',
    'ResourceCode',
    'UnitCode',
    'Quantity',
    'Revision',
    'UpdatedAtMs'
  ])
  assert.deepEqual(componentNames(journal), [
    'OrganizationId',
    'ActorUserId',
    'OperationId',
    'RequestFingerprint',
    'EventType',
    'TargetUserId',
    'ItemDefinitionId',
    'ResourceCode',
    'UnitCode',
    'Quantity',
    'ResultJson',
    'OccurredAtMs'
  ])
  assert.deepEqual(componentNames(rules), [
    'Code',
    'DefaultStorageCapacityUnits',
    'MaximumStorageCapacityUnits',
    'MaximumMembers',
    'MaximumPendingInvitations',
    'InvitationLifetimeMs'
  ])

  for (const [definition, fields] of [
    [
      organization,
      {
        Name: 'STRING',
        Description: 'STRING',
        OwnerUserId: 'STRING',
        Revision: 'NUMBER',
        StorageCapacityUnits: 'NUMBER',
        MaximumMembers: 'NUMBER',
        MaximumPendingInvitations: 'NUMBER',
        InvitationLifetimeMs: 'NUMBER',
        CreatedAtMs: 'NUMBER'
      }
    ],
    [
      member,
      {
        OrganizationId: 'REF',
        UserId: 'STRING',
        Role: 'STRING',
        Status: 'STRING',
        JoinedAtMs: 'NUMBER',
        RemovedAtMs: 'NUMBER'
      }
    ],
    [
      invitation,
      {
        OrganizationId: 'REF',
        InvitedUserId: 'STRING',
        InvitedByUserId: 'STRING',
        Role: 'STRING',
        Status: 'STRING',
        CreatedAtMs: 'NUMBER',
        ExpiresAtMs: 'NUMBER',
        AcceptedAtMs: 'NUMBER',
        RevokedAtMs: 'NUMBER'
      }
    ],
    [
      storage,
      {
        OrganizationId: 'REF',
        ItemDefinitionId: 'REF',
        ResourceCode: 'STRING',
        UnitCode: 'STRING',
        Quantity: 'NUMBER',
        Revision: 'NUMBER',
        UpdatedAtMs: 'NUMBER'
      }
    ],
    [
      journal,
      {
        OrganizationId: 'REF',
        ActorUserId: 'STRING',
        OperationId: 'STRING',
        RequestFingerprint: 'STRING',
        EventType: 'STRING',
        TargetUserId: 'STRING',
        ItemDefinitionId: 'REF',
        ResourceCode: 'STRING',
        UnitCode: 'STRING',
        Quantity: 'NUMBER',
        ResultJson: 'STRING',
        OccurredAtMs: 'NUMBER'
      }
    ],
    [
      rules,
      {
        Code: 'STRING',
        DefaultStorageCapacityUnits: 'NUMBER',
        MaximumStorageCapacityUnits: 'NUMBER',
        MaximumMembers: 'NUMBER',
        MaximumPendingInvitations: 'NUMBER',
        InvitationLifetimeMs: 'NUMBER'
      }
    ]
  ]) {
    assertComponentTypes(definition, fields)
  }

  for (const definition of [organization, member, invitation, storage, journal]) {
    for (const codename of componentNames(definition)) {
      assert.ok(componentLine(definition, codename).includes('serverOwned: true'), `Expected server ownership for ${codename}`)
    }
  }
  for (const definition of [member, invitation, storage, journal]) {
    const organizationRef = componentDefinition(definition, 'OrganizationId')
    assert.ok(organizationRef.includes("dataType: 'REF'"))
    assert.ok(organizationRef.includes("ref: { kind: 'object', codename: ORGANIZATION_CODE }"))
  }
  for (const definition of [storage, journal]) {
    const itemRef = componentDefinition(definition, 'ItemDefinitionId')
    assert.ok(itemRef.includes("dataType: 'REF'"))
    assert.ok(itemRef.includes("ref: { kind: 'object', codename: 'MmoommItemDefinition' }"))
  }

  const rulesRowStart = domainRows.indexOf('objectCodename: ORGANIZATION_RULES_CODE')
  const rulesRowEnd = domainRows.indexOf(newline + '      }', rulesRowStart)
  assert.ok(rulesRowStart >= 0 && rulesRowEnd >= 0)
  const rulesRow = domainRows.slice(rulesRowStart, rulesRowEnd)
  assert.ok(rulesRow.includes("key: 'baseline'"))
  assert.ok(rulesRow.includes("Code: 'baseline'"))
  assert.ok(rulesRow.includes('DefaultStorageCapacityUnits: 10000'))
  assert.ok(rulesRow.includes('MaximumStorageCapacityUnits: 100000'))
  assert.ok(rulesRow.includes('MaximumMembers: 100'))
  assert.ok(rulesRow.includes('MaximumPendingInvitations: 100'))
  assert.ok(rulesRow.includes('InvitationLifetimeMs: 604800000'))
  for (const runtimeObject of [
    'ORGANIZATION_CODE',
    'ORGANIZATION_MEMBER_CODE',
    'ORGANIZATION_INVITATION_CODE',
    'ORGANIZATION_STORAGE_ITEM_CODE',
    'ORGANIZATION_JOURNAL_ENTRY_CODE'
  ]) {
    assert.ok(!domainRows.includes(`objectCodename: ${runtimeObject}`), `Unexpected pre-created runtime records for ${runtimeObject}`)
  }
})

test('onboarding uses server-owned profile state and bounded localized starter catalogs', () => {
  const profile = readDomainObject('PLAYER_PROFILE_CODE')
  const catalog = readDomainObject('ONBOARDING_CATALOG_CODE')

  assert.deepEqual(componentNames(profile), ['OwnerUserId', 'Revision', 'StateJson'])
  assertComponentTypes(profile, { OwnerUserId: 'STRING', Revision: 'NUMBER', StateJson: 'STRING' })
  for (const codename of componentNames(profile)) {
    assert.ok(componentLine(profile, codename).includes('required: true'))
    assert.ok(componentLine(profile, codename).includes('serverOwned: true'))
  }
  assert.deepEqual(componentNames(catalog), ['Code', 'AvatarCatalogJson', 'ShipModelCatalogJson', 'TrainingStepsJson'])
  assertComponentTypes(catalog, {
    Code: 'STRING',
    AvatarCatalogJson: 'STRING',
    ShipModelCatalogJson: 'STRING',
    TrainingStepsJson: 'STRING'
  })
  for (const codename of componentNames(catalog)) {
    assert.ok(componentLine(catalog, codename).includes('required: true'))
    assert.ok(componentLine(catalog, codename).includes('serverOwned: true'))
  }
  assert.ok(!componentNames(catalog).includes('WorldId'), 'World options must come from GameWorld records')
  assert.ok(!domainRows.includes('objectCodename: PLAYER_PROFILE_CODE'), 'Player profile rows are runtime-owned')

  const onboardingRows = [...domainRows.matchAll(/objectCodename: ONBOARDING_CATALOG_CODE,\s*key: '([^']+)'/gu)]
  assert.deepEqual(
    onboardingRows.map((match) => match[1]),
    ['starter']
  )
  const rowStart = domainRows.indexOf('objectCodename: ONBOARDING_CATALOG_CODE')
  const rowEnd = domainRows.indexOf(newline + '      }', rowStart)
  assert.ok(rowStart >= 0 && rowEnd > rowStart)
  const row = domainRows.slice(rowStart, rowEnd)
  assert.ok(row.includes("Code: 'starter'"))

  const maxLength = Number(domainSource.match(/ONBOARDING_CATALOG_JSON_MAX_LENGTH = (\d+)/u)?.[1])
  assert.equal(maxLength, 4096)
  const avatars = readJsonConstant('ONBOARDING_AVATAR_CATALOG_JSON')
  const ships = readJsonConstant('ONBOARDING_SHIP_MODEL_CATALOG_JSON')
  const steps = readJsonConstant('ONBOARDING_TRAINING_STEPS_JSON')
  for (const [seed, fieldName, constantName] of [
    [avatars, 'AvatarCatalogJson', 'ONBOARDING_AVATAR_CATALOG_JSON'],
    [ships, 'ShipModelCatalogJson', 'ONBOARDING_SHIP_MODEL_CATALOG_JSON'],
    [steps, 'TrainingStepsJson', 'ONBOARDING_TRAINING_STEPS_JSON']
  ]) {
    assert.ok(seed.json.length <= maxLength)
    assert.ok(Buffer.byteLength(seed.json, 'utf8') <= maxLength)
    assert.ok(Array.isArray(seed.value))
    assert.ok(row.includes(`${fieldName}: ${constantName}`))
  }

  assert.deepEqual(
    avatars.value.map((avatar) => avatar.code),
    ['robot-amber', 'robot-cobalt', 'robot-mint']
  )
  assert.ok(
    avatars.value.every((avatar) => avatar.displayName.en && avatar.displayName.ru && avatar.description.en && avatar.description.ru)
  )
  assert.deepEqual(
    ships.value.map((ship) => ship.modelCode),
    ['scout', 'cargo-skiff']
  )
  assert.ok(ships.value.every((ship) => ship.name.en && ship.name.ru && ship.description.en && ship.description.ru))
  for (const modelCode of ['scout', 'cargo-skiff']) {
    assert.match(
      shipOperationsSource,
      new RegExp(`objectCodename: 'MmoommShipModel',[\\s\\S]*?key: '${modelCode}',[\\s\\S]*?Code: '${modelCode}'`, 'u')
    )
  }
  assert.deepEqual(
    steps.value.map((step) => step.sequence),
    [1, 2, 3, 4, 5]
  )
  assert.ok(steps.value.every((step) => step.title.en && step.title.ru && step.description.en && step.description.ru))
  assert.match(steps.value[1].description.en, /GameWorld/u)
  assert.match(steps.value[1].description.ru, /каталога игровых миров/u)
})

test('logistics player and location inventory state stay server-owned without authored state rows', () => {
  const logistics = readDomainObject('LOGISTICS_STATE_CODE')
  const inventory = readDomainObject('LOGISTICS_INVENTORY_STATE_CODE')

  assert.deepEqual(componentNames(logistics), ['OwnerUserId', 'CarrierId', 'SourceLocationId', 'Revision', 'StateJson'])
  assert.deepEqual(componentNames(inventory), ['OwnerUserId', 'LocationId', 'StockJson', 'UpdatedAtMs'])
  assertComponentTypes(logistics, {
    OwnerUserId: 'STRING',
    CarrierId: 'REF',
    SourceLocationId: 'REF',
    Revision: 'NUMBER',
    StateJson: 'STRING'
  })
  assertComponentTypes(inventory, {
    OwnerUserId: 'STRING',
    LocationId: 'REF',
    StockJson: 'STRING',
    UpdatedAtMs: 'NUMBER'
  })
  for (const definition of [logistics, inventory]) {
    for (const codename of componentNames(definition)) {
      assert.ok(componentLine(definition, codename).includes('required: true'))
      assert.ok(componentLine(definition, codename).includes('serverOwned: true'), `Expected server ownership for ${codename}`)
    }
  }
  assert.ok(componentDefinition(logistics, 'CarrierId').includes("ref: { kind: 'object', codename: FLIGHT_SHIP_CODE }"))
  for (const codename of ['SourceLocationId', 'LocationId']) {
    const reference = componentDefinition(codename === 'LocationId' ? inventory : logistics, codename)
    assert.ok(reference.includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }"))
  }
  assert.ok(!domainRows.includes('objectCodename: LOGISTICS_STATE_CODE'))
  assert.ok(!domainRows.includes('objectCodename: LOGISTICS_INVENTORY_STATE_CODE'))
})

test('production sites author bounded orbital factory configs while player factory state stays runtime-owned', () => {
  const site = readDomainObject('PLANETARY_SITE_CODE')
  const factoryState = readDomainObject('REMOTE_FACTORY_STATE_CODE')

  assert.deepEqual(componentNames(site), ['Code', 'NameEn', 'NameRu', 'WorldId', 'BlueprintJson', 'StarterSupplyJson'])
  assert.deepEqual(componentNames(factoryState), ['OwnerUserId', 'WorldId', 'PlanetarySiteId', 'Revision', 'StateJson'])
  for (const [definition, fields] of [
    [
      site,
      {
        Code: 'STRING',
        NameEn: 'STRING',
        NameRu: 'STRING',
        WorldId: 'REF',
        BlueprintJson: 'STRING',
        StarterSupplyJson: 'STRING'
      }
    ],
    [factoryState, { OwnerUserId: 'STRING', WorldId: 'REF', PlanetarySiteId: 'REF', Revision: 'NUMBER', StateJson: 'STRING' }]
  ]) {
    assertComponentTypes(definition, fields)
    for (const codename of Object.keys(fields)) {
      assert.ok(componentLine(definition, codename).includes('required: true'))
      assert.ok(componentLine(definition, codename).includes('serverOwned: true'))
    }
  }
  assert.ok(componentDefinition(site, 'WorldId').includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }"))
  assert.ok(componentDefinition(factoryState, 'WorldId').includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }"))
  assert.ok(componentDefinition(factoryState, 'PlanetarySiteId').includes("ref: { kind: 'object', codename: PLANETARY_SITE_CODE }"))

  const siteKeys = [...domainRows.matchAll(/objectCodename: PLANETARY_SITE_CODE,\s*key: '([^']+)'/gu)].map((match) => match[1])
  assert.deepEqual(siteKeys, ['mars-orbital-works', 'europa-research-orbit', 'kestrel-industrial-orbit'])
  assert.equal(new Set(siteKeys).size, siteKeys.length)
  assert.ok(!domainRows.includes('objectCodename: REMOTE_FACTORY_STATE_CODE'))

  for (const key of siteKeys) {
    const rowStart = domainRows.search(new RegExp(`objectCodename: PLANETARY_SITE_CODE,\\s*key: '${key}'`, 'u'))
    const rowEnd = domainRows.indexOf(newline + '      }', rowStart)
    assert.ok(rowStart >= 0 && rowEnd > rowStart)
    const row = domainRows.slice(rowStart, rowEnd)
    const readBoundedJsonSeed = (field) => {
      const encoded = row.match(new RegExp(`${field}:\\s*'([^']*)'`, 'u'))?.[1]
      assert.ok(encoded, 'Missing ' + field + ' for ' + key)
      assert.ok(encoded.length <= 4096)
      assert.ok(Buffer.byteLength(encoded, 'utf8') <= 4096)
      assert.doesNotThrow(() => JSON.parse(encoded))
      return JSON.parse(encoded)
    }

    const blueprint = readBoundedJsonSeed('BlueprintJson')
    assert.deepEqual(Object.keys(blueprint), ['recipe', 'limits'])
    assert.deepEqual(Object.keys(blueprint.recipe), [
      'inputPerCycle',
      'outputResourceId',
      'outputUnitsPerCycle',
      'powerPerCycle',
      'fuelPerCycle',
      'productionCyclesPerHour'
    ])
    assert.deepEqual(Object.keys(blueprint.limits), [
      'inputBufferCapacityUnits',
      'powerCapacityUnits',
      'fuelCapacityUnits',
      'outputBufferCapacityUnits',
      'maxQueuedCycles',
      'maxOfflineProgressMs'
    ])
    assert.ok(Number.isSafeInteger(blueprint.recipe.productionCyclesPerHour) && blueprint.recipe.productionCyclesPerHour > 0)
    assert.ok(blueprint.recipe.outputUnitsPerCycle <= blueprint.limits.outputBufferCapacityUnits)
    assert.ok(blueprint.limits.maxOfflineProgressMs <= 604800000)

    const supply = readBoundedJsonSeed('StarterSupplyJson')
    assert.deepEqual(Object.keys(supply), ['resources', 'powerUnits', 'fuelUnits'])
    assert.ok(Object.values(supply.resources).every((quantity) => Number.isSafeInteger(quantity) && quantity >= 0))
    assert.ok(Number.isSafeInteger(supply.powerUnits) && supply.powerUnits >= 0)
    assert.ok(Number.isSafeInteger(supply.fuelUnits) && supply.fuelUnits >= 0)
  }
})

test('mission catalogs are authored while per-user progress and journal rows stay server-owned', () => {
  const catalog = readDomainObject('MISSION_CATALOG_CODE')
  const playerMission = readDomainObject('PLAYER_MISSION_CODE')
  const journal = readDomainObject('MISSION_JOURNAL_ENTRY_CODE')

  assert.deepEqual(componentNames(catalog), [
    'Code',
    'TitleEn',
    'TitleRu',
    'DescriptionEn',
    'DescriptionRu',
    'WorldId',
    'ObjectivesJson',
    'RewardsJson',
    'SortOrder'
  ])
  assert.deepEqual(componentNames(playerMission), [
    'OwnerUserId',
    'MissionCatalogId',
    'Status',
    'ProgressJson',
    'Revision',
    'AcceptedAtMs',
    'CompletedAtMs',
    'ClaimedAtMs'
  ])
  assert.deepEqual(componentNames(journal), [
    'OwnerUserId',
    'MissionCatalogId',
    'EventType',
    'MessageEn',
    'MessageRu',
    'MetadataJson',
    'OccurredAtMs'
  ])
  assertComponentTypes(catalog, {
    Code: 'STRING',
    TitleEn: 'STRING',
    TitleRu: 'STRING',
    DescriptionEn: 'STRING',
    DescriptionRu: 'STRING',
    WorldId: 'REF',
    ObjectivesJson: 'STRING',
    RewardsJson: 'STRING',
    SortOrder: 'NUMBER'
  })
  assertComponentTypes(playerMission, {
    OwnerUserId: 'STRING',
    MissionCatalogId: 'REF',
    Status: 'STRING',
    ProgressJson: 'STRING',
    Revision: 'NUMBER',
    AcceptedAtMs: 'NUMBER',
    CompletedAtMs: 'NUMBER',
    ClaimedAtMs: 'NUMBER'
  })
  assertComponentTypes(journal, {
    OwnerUserId: 'STRING',
    MissionCatalogId: 'REF',
    EventType: 'STRING',
    MessageEn: 'STRING',
    MessageRu: 'STRING',
    MetadataJson: 'STRING',
    OccurredAtMs: 'NUMBER'
  })
  assert.ok(componentDefinition(catalog, 'WorldId').includes("ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }"))
  for (const definition of [playerMission, journal]) {
    assert.ok(componentDefinition(definition, 'MissionCatalogId').includes("ref: { kind: 'object', codename: MISSION_CATALOG_CODE }"))
  }

  for (const codename of ['OwnerUserId', 'MissionCatalogId', 'Status', 'ProgressJson', 'Revision']) {
    assert.ok(componentLine(playerMission, codename).includes('serverOwned: true'))
  }
  for (const codename of ['AcceptedAtMs', 'CompletedAtMs', 'ClaimedAtMs']) {
    assert.ok(componentLine(playerMission, codename).includes('precision: 15'))
    assert.ok(componentLine(playerMission, codename).includes('serverOwned: true'))
  }
  for (const codename of ['OwnerUserId', 'MissionCatalogId', 'EventType', 'MessageEn', 'MessageRu', 'MetadataJson', 'OccurredAtMs']) {
    assert.ok(componentLine(journal, codename).includes('serverOwned: true'))
  }

  const missionKeys = [...domainRows.matchAll(/objectCodename: MISSION_CATALOG_CODE,\s*key: '([^']+)'/gu)].map((match) => match[1])
  assert.deepEqual(missionKeys, ['visit-frontier', 'mine-alloy-ore', 'smelt-alloy'])
  assert.ok(!domainRows.includes('objectCodename: PLAYER_MISSION_CODE'))
  assert.ok(!domainRows.includes('objectCodename: MISSION_JOURNAL_ENTRY_CODE'))
  assert.ok(domainSource.includes('MISSION_CATALOG_JSON_MAX_LENGTH = 4096'))

  const objectiveJson = [...domainRows.matchAll(/ObjectivesJson: '([^']+)'/gu)].map((match) => match[1])
  const rewardJson = [...domainRows.matchAll(/RewardsJson: '([^']+)'/gu)].map((match) => match[1])
  const maximumLength = Number(domainSource.match(/MISSION_CATALOG_JSON_MAX_LENGTH = (\d+)/u)?.[1])
  assert.equal(objectiveJson.length, 3)
  assert.equal(rewardJson.length, 3)
  for (const value of [...objectiveJson, ...rewardJson]) {
    assert.ok(value.length <= maximumLength)
    assert.ok(Buffer.byteLength(value, 'utf8') <= maximumLength)
    assert.doesNotThrow(() => JSON.parse(value))
  }
  for (const reward of rewardJson.map((value) => JSON.parse(value))) {
    assert.deepEqual(Object.keys(reward), ['credits'])
    assert.ok(Number.isSafeInteger(reward.credits) && reward.credits > 0)
  }
  assert.ok(source.includes("{ codename: 'MissionReward', name: localizedInput('Mission reward', 'Награда за миссию'), isDefault: false }"))
})

test('MissionReward posts a bounded positive wallet credit without changing inventory', () => {
  const start = economyPostingModule.indexOf("if (operationKind === 'MissionReward')")
  const end = economyPostingModule.indexOf("if (operationKind === 'Mine')", start)
  assert.ok(start >= 0 && end > start)
  const branch = economyPostingModule.slice(start, end)
  assert.ok(branch.includes('quantity !== 0'))
  assert.ok(branch.includes('unitPrice !== 0'))
  assert.ok(branch.includes('!(totalPrice > 0)'))
  assert.ok(branch.includes('ledgerCodename: WALLET_LEDGER_CODE'))
  assert.ok(!branch.includes('INVENTORY_LEDGER_CODE'))
})

test('Mine validates server-stamped price fields before entering its inventory posting branch', () => {
  const mineStart = economyPostingModule.indexOf("if (operationKind === 'Mine')")
  assert.ok(mineStart > 0)

  const prelude = economyPostingModule.slice(0, mineStart)
  assert.ok(prelude.includes("operation.TotalPrice === undefined || operation.TotalPrice === null || operation.TotalPrice === ''"))
  assert.ok(prelude.includes("operation.UnitPrice === undefined || operation.UnitPrice === null || operation.UnitPrice === ''"))
  assert.ok(prelude.includes("operation.Quantity === undefined || operation.Quantity === null || operation.Quantity === ''"))
})

test('economy posting validates exact server-stamped market amounts and explicit operation kinds', () => {
  const helpersStart = economyPostingModule.indexOf('const CURRENCY_CODE =')
  const helpersEnd = economyPostingModule.indexOf('\n\nconst readText', helpersStart)
  assert.ok(helpersStart >= 0 && helpersEnd > helpersStart)

  const context = {}
  runInNewContext(
    `${economyPostingModule.slice(
      helpersStart,
      helpersEnd
    )}; globalThis.economyPostingHelpers = { parseServerStampedAmount, resolveMarketOperationKind }`,
    context
  )
  const { parseServerStampedAmount, resolveMarketOperationKind } = context.economyPostingHelpers
  const amount = (value, fieldName) => parseServerStampedAmount(value, fieldName)

  assert.equal(
    resolveMarketOperationKind('Sell', 'ORE', amount('0.7', 'Quantity'), amount('0.1', 'UnitPrice'), amount('0.070', 'TotalPrice')),
    'sell'
  )
  assert.equal(
    resolveMarketOperationKind('Buy', 'FUEL', amount('0.5', 'Quantity'), amount('0.001', 'UnitPrice'), amount('0.001', 'TotalPrice')),
    'buy'
  )
  assert.equal(
    resolveMarketOperationKind('Buy', 'FUEL', amount('1', 'Quantity'), amount('1.2300', 'UnitPrice'), amount('1.230', 'TotalPrice')),
    'buy'
  )
  assert.equal(
    resolveMarketOperationKind('StarterGrant', 'ORE', amount('5', 'Quantity'), amount('0', 'UnitPrice'), amount('500', 'TotalPrice')),
    'starterGrant'
  )

  assert.throws(() => amount('1e-9999', 'UnitPrice'), /invalid server-stamped UnitPrice/u)
  assert.throws(() => amount('9007199254740993', 'Quantity'), /invalid server-stamped Quantity/u)
  assert.throws(() => amount(9007199254740992, 'Quantity'), /invalid server-stamped Quantity/u)
  assert.throws(() => amount('0.100000000000000001', 'UnitPrice'), /invalid server-stamped UnitPrice/u)
  assert.throws(
    () => resolveMarketOperationKind('Buy', 'FUEL', amount('2', 'Quantity'), amount('5', 'UnitPrice'), amount('1', 'TotalPrice')),
    /TotalPrice does not match/u
  )
  assert.throws(
    () => resolveMarketOperationKind('Buy', 'FUEL', amount('2', 'Quantity'), amount('5', 'UnitPrice'), amount('10.0001', 'TotalPrice')),
    /exceeds its canonical scale/u
  )
  assert.throws(
    () => resolveMarketOperationKind('Buy', 'FUEL', amount('2', 'Quantity'), amount('0', 'UnitPrice'), amount('10', 'TotalPrice')),
    /invalid server-stamped market amounts/u
  )
  assert.throws(
    () => resolveMarketOperationKind('Sell', 'FUEL', amount('2', 'Quantity'), amount('5', 'UnitPrice'), amount('10', 'TotalPrice')),
    /does not match its server-stamped nomenclature/u
  )
  assert.throws(
    () => resolveMarketOperationKind(null, 'FUEL', amount('2', 'Quantity'), amount('5', 'UnitPrice'), amount('10', 'TotalPrice')),
    /unsupported server-stamped OperationKind/u
  )
})
