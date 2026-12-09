import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  getMmoommMvpPlusApplicationRole,
  MMOOMM_MVP_PLUS_SUITE_CATALOG,
  parseMmoommMvpPlusSuiteCatalog,
  validateMmoommMvpPlusSuiteCatalog
} from '../src/generator/mmoommMvpPlusSuite.mjs'

const rootManifestUrl = new URL('../../../package.json', import.meta.url)

test('catalog defines a meaningful bilingual suite with distinct roles and required source links', () => {
  const catalog = MMOOMM_MVP_PLUS_SUITE_CATALOG
  assert.equal(catalog.catalogId, 'mmoomm.mvp-plus.application-suite')
  assert.ok(catalog.applications.length >= 20)
  assert.ok(catalog.sources.length >= 20)
  assert.equal(new Set(catalog.applications.map(({ key }) => key)).size, catalog.applications.length)
  assert.equal(new Set(catalog.applications.map(({ role }) => role)).size, catalog.applications.length)
  assert.equal(new Set(catalog.applications.map(({ sourceIdentity }) => sourceIdentity)).size, catalog.applications.length)
  assert.equal(new Set(catalog.applications.map(({ purpose }) => `${purpose.en}\u0000${purpose.ru}`)).size, catalog.applications.length)
  assert.equal(new Set(catalog.sources.map(({ sourceIdentity }) => sourceIdentity)).size, catalog.sources.length)

  for (const localized of [
    ...catalog.sources.flatMap(({ name, purpose }) => [name, purpose]),
    ...catalog.applications.flatMap(({ name, purpose }) => [name, purpose])
  ]) {
    assert.deepEqual(Object.keys(localized).sort(), ['en', 'ru'])
    assert.ok(localized.en.trim())
    assert.ok(localized.ru.trim())
  }

  const mmoomm = catalog.applications.find(({ role }) => role === 'mmoomm-full-window')
  assert.equal(mmoomm?.renderer, 'playcanvas-full-window')
  assert.equal(mmoomm?.templateKey, 'playcanvas')
  assert.ok(mmoomm?.sourceKeys.includes('mmoomm-runtime'))

  const provider = catalog.applications.find(({ role }) => role === 'ringo-provider')
  const providerSource = catalog.sources.find(({ key }) => key === 'ringo-provider')
  assert.equal(provider?.key, 'ringo-standalone')
  assert.equal(providerSource?.templateCodename, 'empty')
  assert.equal(provider?.renderer, 'platformo-mui')
  assert.equal(provider?.templateKey, 'messenger-app')
  assert.equal(provider?.sourceKeys[0], 'ringo-provider')
  assert.equal(mmoomm?.requiredLinks[0]?.targetApplicationKey, provider?.key)
  assert.equal(mmoomm?.requiredLinks[0]?.sourceKey, 'ringo-provider')
  assert.ok(mmoomm?.sourceKeys.includes('ringo-provider'))
  assert.equal(getMmoommMvpPlusApplicationRole('mmoomm-full-window'), mmoomm)
  assert.equal(getMmoommMvpPlusApplicationRole('unknown-role'), undefined)
  assert.ok(Object.isFrozen(catalog.applications))
  assert.ok(Object.isFrozen(catalog.applications[0].requiredLinks))
})

test('catalog parser rejects duplicate roles, missing locales, unknown sources, and broken provider links', () => {
  const cloneCatalog = () => structuredClone(MMOOMM_MVP_PLUS_SUITE_CATALOG)

  const duplicateRole = cloneCatalog()
  duplicateRole.applications[1].role = duplicateRole.applications[0].role
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(duplicateRole), /applications\[\]\.role.*unique/u)

  const missingRussian = cloneCatalog()
  delete missingRussian.applications[0].purpose.ru
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(missingRussian), /expected exactly these keys/u)

  const unknownSource = cloneCatalog()
  unknownSource.applications[3].sourceKeys[0] = 'missing-source'
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(unknownSource), /unknown source key/u)

  const duplicateSourceIdentity = cloneCatalog()
  duplicateSourceIdentity.sources[2].sourceIdentity = duplicateSourceIdentity.sources[3].sourceIdentity
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(duplicateSourceIdentity), /sources\[\]\.sourceIdentity.*unique/u)

  const mismatchedProductIdentity = cloneCatalog()
  mismatchedProductIdentity.applications[3].productId = 'universo-ringo'
  mismatchedProductIdentity.applications[3].sourceIdentity = 'universo-ringo://application/world-atlas'
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(mismatchedProductIdentity), /product identity must match/u)

  const brokenProviderLink = cloneCatalog()
  brokenProviderLink.applications[0].requiredLinks[0].targetApplicationKey = 'missing-provider'
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(brokenProviderLink), /unknown application key/u)

  const insufficientRoles = cloneCatalog()
  insufficientRoles.applications.splice(0, 6)
  assert.throws(() => validateMmoommMvpPlusSuiteCatalog(insufficientRoles), /at least 20 application roles/u)

  assert.equal(
    parseMmoommMvpPlusSuiteCatalog(JSON.stringify(MMOOMM_MVP_PLUS_SUITE_CATALOG)).applications.length,
    MMOOMM_MVP_PLUS_SUITE_CATALOG.applications.length
  )
  assert.throws(() => parseMmoommMvpPlusSuiteCatalog('{'), /not valid JSON/u)
})

test('root package exports the catalog subpath and packs both runtime and declaration sources', async () => {
  const manifest = JSON.parse(await readFile(rootManifestUrl, 'utf8'))
  const entry = manifest.exports['./mmoomm-mvp-plus-suite']
  assert.deepEqual(entry, {
    types: './packages/authoring/src/generator/mmoommMvpPlusSuite.d.ts',
    import: './packages/authoring/src/generator/mmoommMvpPlusSuite.mjs'
  })
  assert.ok(manifest.files.includes('packages/authoring/src'))
  await readFile(new URL(entry.types, rootManifestUrl), 'utf8')
  const exported = await import(new URL(entry.import, rootManifestUrl))
  assert.ok(exported.MMOOMM_MVP_PLUS_SUITE_CATALOG.applications.length >= 20)
})
