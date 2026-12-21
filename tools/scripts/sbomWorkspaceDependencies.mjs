const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const readComponentRef = (component) => {
  if (!isRecord(component) || typeof component['bom-ref'] !== 'string' || !component['bom-ref']) {
    throw new Error('SBOM component is missing bom-ref')
  }
  return component['bom-ref']
}

/** Merge pnpm's package-scoped dependency edges into its workspace SBOM. */
export const mergeWorkspaceDependencyEdges = (rootSbom, workspaceSboms) => {
  if (!isRecord(rootSbom) || !Array.isArray(rootSbom.components) || !Array.isArray(rootSbom.dependencies)) {
    throw new Error('Root SBOM components and dependencies must be arrays')
  }
  if (!Array.isArray(workspaceSboms)) throw new Error('Workspace SBOMs must be an array')

  const componentRefs = new Set([readComponentRef(rootSbom.metadata?.component)])
  for (const component of rootSbom.components) componentRefs.add(readComponentRef(component))

  const dependenciesByRef = new Map()
  for (const dependency of rootSbom.dependencies) {
    if (!isRecord(dependency) || typeof dependency.ref !== 'string' || dependenciesByRef.has(dependency.ref)) {
      throw new Error('Root SBOM contains an invalid or duplicate dependency ref')
    }
    dependenciesByRef.set(dependency.ref, dependency)
  }

  const processedWorkspaceRefs = new Set()
  for (const workspaceSbom of workspaceSboms) {
    const workspaceRef = readComponentRef(workspaceSbom?.metadata?.component)
    if (processedWorkspaceRefs.has(workspaceRef)) throw new Error(`Duplicate workspace SBOM: ${workspaceRef}`)
    processedWorkspaceRefs.add(workspaceRef)

    if (!componentRefs.has(workspaceRef)) continue

    const sourceDependency = workspaceSbom.dependencies?.find((dependency) => dependency?.ref === workspaceRef)
    const targetDependency = dependenciesByRef.get(workspaceRef)
    if (!sourceDependency || !Array.isArray(sourceDependency.dependsOn) || !targetDependency) {
      throw new Error(`Workspace dependency graph is incomplete for ${workspaceRef}`)
    }

    const dependsOn = [...new Set(sourceDependency.dependsOn)]
    if (dependsOn.some((ref) => typeof ref !== 'string' || !componentRefs.has(ref))) {
      throw new Error(`Workspace dependency graph references a missing SBOM component: ${workspaceRef}`)
    }
    targetDependency.dependsOn = dependsOn.sort()
  }

  return rootSbom
}
