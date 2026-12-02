export type MmoommJsonValue = string | number | boolean | null | MmoommJsonValue[] | { [key: string]: MmoommJsonValue }

type JsonObject = { [key: string]: MmoommJsonValue }

const volatileTimestampKeys = new Set(['createdAt', 'updatedAt'])

const isObject = (value: MmoommJsonValue): value is JsonObject => value !== null && typeof value === 'object' && !Array.isArray(value)

const stableEntityId = (name: string): string => {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '')
  if (!slug) throw new Error('MMOOMM scene entity name must produce a stable non-empty id')
  return slug
}

const requireEntity = (value: MmoommJsonValue, index: number): JsonObject => {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    throw new Error(`MMOOMM scene entity ${index} must have string id and name fields`)
  }
  return value
}

/**
 * Normalizes only fixture-volatile identity and timestamp fields. Entity ids are
 * replaced through an explicit name-derived mapping; every reference is rewritten
 * through that same mapping. Arrays, native script order/attributes/enabled flags,
 * component values, materials and Visual Linkup Lab geometry are left untouched.
 */
export const normalizeMmoommScenePayload = (value: unknown): JsonObject => {
  if (!isObject(value as MmoommJsonValue) || !Array.isArray((value as JsonObject).entities)) {
    throw new Error('MMOOMM scene payload must be an object with an entities array')
  }
  const payload = value as JsonObject
  const idByOriginal = new Map<string, string>()
  const stableIds = new Set<string>()

  for (const [index, entry] of payload.entities.entries()) {
    const entity = requireEntity(entry, index)
    const originalId = entity.id as string
    const stableId = originalId === 'root' ? 'root' : stableEntityId(entity.name)
    if (idByOriginal.has(originalId) || stableIds.has(stableId)) {
      throw new Error(`MMOOMM scene contains a duplicate or colliding entity id: ${originalId}`)
    }
    idByOriginal.set(originalId, stableId)
    stableIds.add(stableId)
  }

  const rewriteReference = (reference: string): string => {
    if (reference === 'root') return 'root'
    const stableId = idByOriginal.get(reference)
    if (!stableId) throw new Error(`MMOOMM scene contains an unknown entity reference: ${reference}`)
    return stableId
  }

  const normalizeValue = (entry: MmoommJsonValue): MmoommJsonValue => {
    if (Array.isArray(entry)) return entry.map((item) => normalizeValue(item))
    if (!isObject(entry)) return entry
    const normalized: JsonObject = {}
    for (const [childKey, childValue] of Object.entries(entry)) {
      if (volatileTimestampKeys.has(childKey)) continue
      if (
        childKey === 'parentId' ||
        childKey === 'controlledEntityId' ||
        childKey === 'controlledObjectId' ||
        childKey === 'targetObjectId'
      ) {
        normalized[childKey] = typeof childValue === 'string' ? rewriteReference(childValue) : childValue
        continue
      }
      if (childKey === 'id' && typeof childValue === 'string' && idByOriginal.has(childValue)) {
        normalized[childKey] = rewriteReference(childValue)
        continue
      }
      if (childKey === 'children' && Array.isArray(childValue)) {
        normalized[childKey] = childValue.map((child) => {
          if (typeof child !== 'string') throw new Error('MMOOMM scene children must contain entity ids')
          return rewriteReference(child)
        })
        continue
      }
      normalized[childKey] = normalizeValue(childValue)
    }
    return normalized
  }

  const normalized = normalizeValue(payload) as JsonObject
  const serialized = JSON.stringify(normalized)
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/iu.test(serialized)) {
    throw new Error('MMOOMM scene normalization left a volatile UUID behind')
  }
  if (/"createdAt"|"updatedAt"/u.test(serialized)) {
    throw new Error('MMOOMM scene normalization left a volatile timestamp behind')
  }

  const entities = normalized.entities as JsonObject[]
  for (const entity of entities) {
    const parentId = entity.parentId
    if (parentId !== null && typeof parentId !== 'string') {
      throw new Error(`MMOOMM scene entity ${entity.name as string} has an invalid parentId`)
    }
    if (typeof parentId === 'string' && !stableIds.has(parentId)) {
      throw new Error(`MMOOMM scene entity ${entity.name as string} references an unknown parent`)
    }
  }
  for (const entity of entities) {
    if (!Array.isArray(entity.children)) continue
    for (const childId of entity.children) {
      if (typeof childId !== 'string') throw new Error('MMOOMM scene children must contain entity ids')
      const child = entities.find((candidate) => candidate.id === childId)
      if (!child || child.parentId !== entity.id) {
        throw new Error(`MMOOMM scene parent/child references are inconsistent for ${entity.name as string}`)
      }
    }
  }
  return normalized
}
