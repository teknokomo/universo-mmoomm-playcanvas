import assert from 'node:assert/strict'
import test from 'node:test'
import { assertSbomContentMatches, canonicalizeSbom, compareSbomContent, sbomCanonicalDigest } from './sbomCanonical.mjs'

const createSbom = () => ({
  $schema: 'http://cyclonedx.org/schema/bom-1.7.schema.json',
  bomFormat: 'CycloneDX',
  specVersion: '1.7',
  serialNumber: 'urn:uuid:00000000-0000-4000-8000-000000000000',
  version: 1,
  metadata: {
    timestamp: '2026-01-01T00:00:00.000Z',
    tools: { components: [{ type: 'application', name: 'pnpm', version: '12.23.0' }] },
    component: {
      type: 'application',
      name: 'mmoomm-playcanvas',
      version: '0.1.0',
      'bom-ref': 'pkg:npm/%40teknokomo/mmoomm-playcanvas@0.1.0',
      licenses: [{ license: { name: 'Omsk Open License' } }]
    }
  },
  components: [
    {
      type: 'library',
      name: 'alpha',
      version: '1.0.0',
      'bom-ref': 'pkg:npm/alpha@1.0.0',
      licenses: [{ license: { id: 'MIT' } }, { expression: 'Apache-2.0 OR MIT' }],
      hashes: [
        { alg: 'SHA-256', content: 'a'.repeat(64) },
        { alg: 'SHA-512', content: 'b'.repeat(128) }
      ],
      externalReferences: [
        {
          type: 'distribution',
          url: 'https://registry.npmjs.org/alpha/-/alpha-1.0.0.tgz',
          hashes: [{ alg: 'SHA-512', content: 'd'.repeat(128) }]
        },
        { type: 'website', url: 'https://example.test/alpha' }
      ]
    },
    {
      type: 'library',
      name: 'beta',
      version: '2.0.0',
      'bom-ref': 'pkg:npm/beta@2.0.0',
      licenses: [{ license: { id: 'ISC' } }]
    }
  ],
  dependencies: [
    { ref: 'pkg:npm/%40teknokomo/mmoomm-playcanvas@0.1.0', dependsOn: ['pkg:npm/alpha@1.0.0', 'pkg:npm/beta@2.0.0'] },
    { ref: 'pkg:npm/alpha@1.0.0', dependsOn: ['pkg:npm/beta@2.0.0'] },
    { ref: 'pkg:npm/beta@2.0.0', dependsOn: [] }
  ]
})

test('canonical SBOM content ignores object, component, graph and nested set ordering', () => {
  const original = createSbom()
  const reordered = structuredClone(original)
  reordered.components.reverse()
  reordered.dependencies.reverse()
  reordered.dependencies.find((dependency) => dependency.ref === original.metadata.component['bom-ref']).dependsOn.reverse()
  reordered.components[1].licenses.reverse()
  reordered.components[1].hashes.reverse()
  reordered.components[1].externalReferences.reverse()
  reordered.metadata = { component: original.metadata.component, tools: original.metadata.tools, timestamp: original.metadata.timestamp }

  assert.equal(canonicalizeSbom(reordered), canonicalizeSbom(original))
  assert.equal(compareSbomContent(reordered, original).matches, true)
  assert.doesNotThrow(() => assertSbomContentMatches(reordered, original))
})

test('canonical SBOM content ignores only generated serial number and timestamp', () => {
  const original = createSbom()
  const regenerated = structuredClone(original)
  regenerated.serialNumber = 'urn:uuid:11111111-1111-4111-8111-111111111111'
  regenerated.metadata.timestamp = '2026-02-02T02:02:02.002Z'

  assert.equal(canonicalizeSbom(regenerated), canonicalizeSbom(original))
})

test('canonical content preserves unexpected keys that resemble volatile paths', () => {
  const original = createSbom()
  const changed = structuredClone(original)
  Object.defineProperty(changed, '__proto__', { value: { marker: 'retained' }, enumerable: true })
  changed['metadata.timestamp'] = 'not-the-volatile-metadata-field'

  assert.notEqual(sbomCanonicalDigest(changed), sbomCanonicalDigest(original))
  assert.match(canonicalizeSbom(changed), /"__proto__":/u)
  assert.match(canonicalizeSbom(changed), /"metadata.timestamp":"not-the-volatile-metadata-field"/u)
})

test('canonical digest detects versions, licenses, integrity, root, tools and dependency graph drift', () => {
  const original = createSbom()
  const baseline = sbomCanonicalDigest(original)
  const mutations = [
    ['component version', (sbom) => (sbom.components[0].version = '1.0.1')],
    ['component license', (sbom) => (sbom.components[0].licenses[0].license.id = 'BSD-3-Clause')],
    ['component integrity', (sbom) => (sbom.components[0].hashes[0].content = 'c'.repeat(64))],
    ['external reference integrity', (sbom) => (sbom.components[0].externalReferences[0].hashes[0].content = 'e'.repeat(128))],
    ['root component', (sbom) => (sbom.metadata.component.version = '0.2.0')],
    ['root license', (sbom) => (sbom.metadata.component.licenses[0].license.name = 'MIT')],
    ['SBOM tool version', (sbom) => (sbom.metadata.tools.components[0].version = '12.23.1')],
    ['dependency edge', (sbom) => sbom.dependencies[0].dependsOn.pop()],
    ['dependency node', (sbom) => sbom.dependencies.pop()],
    ['component removal', (sbom) => sbom.components.pop()],
    ['component addition', (sbom) => sbom.components.push({ ...structuredClone(sbom.components[0]), 'bom-ref': 'pkg:npm/gamma@3.0.0' })]
  ]

  for (const [name, mutate] of mutations) {
    const changed = structuredClone(original)
    mutate(changed)
    assert.notEqual(sbomCanonicalDigest(changed), baseline, name)
    assert.equal(compareSbomContent(changed, original).matches, false, name)
  }
})

test('SBOM drift errors expose both canonical SHA-256 digests', () => {
  const original = createSbom()
  const changed = structuredClone(original)
  changed.components[0].version = '1.0.1'
  assert.throws(() => assertSbomContentMatches(changed, original), /current SHA-256 [0-9a-f]{64}, committed SHA-256 [0-9a-f]{64}/u)
})

test('malformed SBOMs and duplicate graph identities fail closed', () => {
  const duplicateComponent = createSbom()
  duplicateComponent.components[1]['bom-ref'] = duplicateComponent.components[0]['bom-ref']
  assert.throws(() => canonicalizeSbom(duplicateComponent), /Duplicate SBOM component identity/u)

  const duplicateDependency = createSbom()
  duplicateDependency.dependencies[1].ref = duplicateDependency.dependencies[0].ref
  assert.throws(() => canonicalizeSbom(duplicateDependency), /Duplicate SBOM dependency ref/u)

  const missingRoot = createSbom()
  delete missingRoot.metadata.component
  assert.throws(() => canonicalizeSbom(missingRoot), /root is required/u)

  const missingGraph = createSbom()
  delete missingGraph.dependencies
  assert.throws(() => canonicalizeSbom(missingGraph), /dependencies must be an array/u)
})
