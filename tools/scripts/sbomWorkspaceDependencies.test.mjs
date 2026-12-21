import assert from 'node:assert/strict'
import test from 'node:test'
import { mergeWorkspaceDependencyEdges } from './sbomWorkspaceDependencies.mjs'

const createRootSbom = () => ({
  metadata: { component: { 'bom-ref': 'pkg:npm/root@1.0.0' } },
  components: [{ 'bom-ref': 'pkg:npm/%40scope/workspace@1.0.0' }, { 'bom-ref': 'pkg:npm/alpha@2.0.0' }, { 'bom-ref': 'pkg:npm/zod@4.6.7' }],
  dependencies: [
    { ref: 'pkg:npm/root@1.0.0', dependsOn: ['pkg:npm/%40scope/workspace@1.0.0'] },
    { ref: 'pkg:npm/%40scope/workspace@1.0.0', dependsOn: [] },
    { ref: 'pkg:npm/alpha@2.0.0', dependsOn: [] },
    { ref: 'pkg:npm/zod@4.6.7', dependsOn: [] }
  ]
})

const createWorkspaceSbom = () => ({
  metadata: { component: { 'bom-ref': 'pkg:npm/%40scope/workspace@1.0.0' } },
  dependencies: [
    {
      ref: 'pkg:npm/%40scope/workspace@1.0.0',
      dependsOn: ['pkg:npm/zod@4.6.7', 'pkg:npm/alpha@2.0.0', 'pkg:npm/zod@4.6.7']
    }
  ]
})

test('copies sorted unique direct dependencies from each filtered workspace SBOM', () => {
  const sbom = createRootSbom()

  mergeWorkspaceDependencyEdges(sbom, [createWorkspaceSbom()])

  assert.deepEqual(sbom.dependencies[1].dependsOn, ['pkg:npm/alpha@2.0.0', 'pkg:npm/zod@4.6.7'])
})

test('fails closed when a filtered workspace dependency is absent from the root SBOM', () => {
  const workspaceSbom = createWorkspaceSbom()
  workspaceSbom.dependencies[0].dependsOn.push('pkg:npm/missing@1.0.0')

  assert.throws(() => mergeWorkspaceDependencyEdges(createRootSbom(), [workspaceSbom]), /references a missing SBOM component/u)
})

test('fails closed when workspace identity or dependency records are incomplete', () => {
  const rootSbom = createRootSbom()
  const workspaceSbom = createWorkspaceSbom()
  workspaceSbom.dependencies = []

  assert.throws(() => mergeWorkspaceDependencyEdges(rootSbom, [workspaceSbom]), /graph is incomplete/u)
})

test('ignores workspace packages that are not components in the root SBOM', () => {
  const rootSbom = createRootSbom()
  const filteredPackage = createWorkspaceSbom()
  filteredPackage.metadata.component['bom-ref'] = 'pkg:npm/%40scope/private-package@1.0.0'
  filteredPackage.dependencies[0].ref = 'pkg:npm/%40scope/private-package@1.0.0'

  assert.doesNotThrow(() => mergeWorkspaceDependencyEdges(rootSbom, [filteredPackage]))
})
