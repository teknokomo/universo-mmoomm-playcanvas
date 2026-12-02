import { createHash } from 'node:crypto'

const isVolatilePath = (path) =>
  (path.length === 1 && path[0] === 'serialNumber') || (path.length === 2 && path[0] === 'metadata' && path[1] === 'timestamp')

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const componentIdentity = (component) => {
  if (!isRecord(component)) throw new Error('SBOM components must be objects')
  if (typeof component['bom-ref'] === 'string' && component['bom-ref']) return component['bom-ref']
  if (typeof component.purl === 'string' && component.purl) return component.purl
  if (typeof component.name === 'string' && component.name) {
    return JSON.stringify([component.group ?? '', component.name, component.version ?? ''])
  }
  throw new Error('SBOM component is missing bom-ref, purl or name')
}

const validateSbom = (sbom) => {
  if (!isRecord(sbom) || sbom.bomFormat !== 'CycloneDX') throw new Error('Expected a CycloneDX SBOM object')
  if (!Array.isArray(sbom.components)) throw new Error('SBOM components must be an array')
  if (!Array.isArray(sbom.dependencies)) throw new Error('SBOM dependencies must be an array')
  if (!isRecord(sbom.metadata) || !isRecord(sbom.metadata.component)) {
    throw new Error('SBOM metadata.component root is required')
  }

  const componentRefs = new Set()
  for (const component of sbom.components) {
    const identity = componentIdentity(component)
    if (componentRefs.has(identity)) throw new Error(`Duplicate SBOM component identity: ${identity}`)
    componentRefs.add(identity)
  }

  const dependencyRefs = new Set()
  for (const dependency of sbom.dependencies) {
    if (!isRecord(dependency) || typeof dependency.ref !== 'string' || !dependency.ref) {
      throw new Error('SBOM dependency is missing ref')
    }
    if (dependencyRefs.has(dependency.ref)) throw new Error(`Duplicate SBOM dependency ref: ${dependency.ref}`)
    dependencyRefs.add(dependency.ref)
    if (dependency.dependsOn !== undefined) {
      if (!Array.isArray(dependency.dependsOn) || dependency.dependsOn.some((ref) => typeof ref !== 'string' || !ref)) {
        throw new Error(`SBOM dependency ${dependency.ref} has invalid dependsOn entries`)
      }
    }
  }
}

const canonicalValue = (value, path = []) => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('SBOM contains a non-finite number')
    return value
  }
  if (Array.isArray(value)) {
    const normalized = value.map((entry, index) => canonicalValue(entry, [...path, String(index)]))
    return normalized.sort((left, right) => {
      const leftKey = JSON.stringify(left)
      const rightKey = JSON.stringify(right)
      return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0
    })
  }
  if (isRecord(value)) {
    const normalized = Object.create(null)
    for (const key of Object.keys(value).sort()) {
      const childPath = [...path, key]
      if (!isVolatilePath(childPath)) normalized[key] = canonicalValue(value[key], childPath)
    }
    return normalized
  }
  throw new Error(`SBOM contains unsupported value at ${path.join('.')}`)
}

/** Return deterministic full SBOM JSON, excluding only generated volatile fields. */
export const canonicalizeSbom = (sbom) => {
  validateSbom(sbom)
  return JSON.stringify(canonicalValue(sbom))
}

/** Compute a SHA-256 digest over the normalized full SBOM content. */
export const sbomCanonicalDigest = (sbom) => createHash('sha256').update(canonicalizeSbom(sbom)).digest('hex')

/** Compare normalized SBOM content and report both canonical digests. */
export const compareSbomContent = (current, committed) => {
  const currentContent = canonicalizeSbom(current)
  const committedContent = canonicalizeSbom(committed)
  const digest = (content) => createHash('sha256').update(content).digest('hex')
  return {
    matches: currentContent === committedContent,
    currentDigest: digest(currentContent),
    committedDigest: digest(committedContent)
  }
}

/** Throw a diagnostic error when generated SBOM content differs from the committed artifact. */
export const assertSbomContentMatches = (current, committed) => {
  const comparison = compareSbomContent(current, committed)
  if (!comparison.matches) {
    throw new Error(
      `SBOM content drifted from the committed artifact (current SHA-256 ${comparison.currentDigest}, committed SHA-256 ${comparison.committedDigest})`
    )
  }
  return comparison
}
