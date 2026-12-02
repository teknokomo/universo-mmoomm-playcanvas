import stableStringify from 'json-stable-stringify'
import type { MmoommAuthoringBundle } from './bundle'
import type { MmoommGeneratorPlan } from './generator'
import { mmoommAuthoringBundleSchema } from './bundle'

/** Sole JSON serializer for authoring values: recursive code-unit key order, unchanged array order. */
export const canonicalizeMmoommJson = (value: unknown): string => {
  const serialized = stableStringify(value)
  if (serialized === undefined) throw new Error('Authoring value is not JSON serializable')
  return serialized
}

/** Bundle/plan convenience wrapper; all serialization remains in the canonical authoring codec. */
export const canonicalizeMmoommAuthoringBundle = (value: MmoommAuthoringBundle | MmoommGeneratorPlan): string =>
  canonicalizeMmoommJson(value)

/** Plan convenience wrapper; all serialization remains in the canonical authoring codec. */
export const canonicalizeMmoommGeneratorPlan = (plan: MmoommGeneratorPlan): string => canonicalizeMmoommAuthoringBundle(plan)

export const validateMmoommAuthoringBundle = (value: unknown): MmoommAuthoringBundle => mmoommAuthoringBundleSchema.parse(value)

export type MmoommBundleDifference = {
  path: string
  reason: 'added' | 'removed' | 'changed'
  from?: unknown
  to?: unknown
}

const hasOwnProperty = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key)

export const diffMmoommAuthoringBundles = (
  from: MmoommAuthoringBundle,
  to: MmoommAuthoringBundle,
  basePath = ''
): MmoommBundleDifference[] => {
  const differences: MmoommBundleDifference[] = []
  const fromRecord = from as unknown as Record<string, unknown>
  const toRecord = to as unknown as Record<string, unknown>
  const keys = [...new Set([...Object.keys(fromRecord), ...Object.keys(toRecord)])].sort()

  for (const key of keys) {
    const path = basePath ? `${basePath}.${key}` : key
    const left = hasOwnProperty(fromRecord, key) ? fromRecord[key] : undefined
    const right = hasOwnProperty(toRecord, key) ? toRecord[key] : undefined
    if (left === right) continue
    if (Array.isArray(left) && Array.isArray(right)) {
      const maxLength = Math.max(left.length, right.length)
      for (let index = 0; index < maxLength; index += 1) {
        const leftEntry = left[index]
        const rightEntry = right[index]
        if (leftEntry === rightEntry) continue
        if (
          leftEntry &&
          rightEntry &&
          typeof leftEntry === 'object' &&
          typeof rightEntry === 'object' &&
          !Array.isArray(leftEntry) &&
          !Array.isArray(rightEntry)
        ) {
          differences.push(
            ...diffMmoommAuthoringBundles(leftEntry as MmoommAuthoringBundle, rightEntry as MmoommAuthoringBundle, `${path}.${index}`)
          )
          continue
        }
        if (leftEntry === undefined) differences.push({ path: `${path}.${index}`, reason: 'added', to: rightEntry })
        else if (rightEntry === undefined) differences.push({ path: `${path}.${index}`, reason: 'removed', from: leftEntry })
        else differences.push({ path: `${path}.${index}`, reason: 'changed', from: leftEntry, to: rightEntry })
      }
      continue
    }
    if (left && right && typeof left === 'object' && typeof right === 'object' && !Array.isArray(left) && !Array.isArray(right)) {
      differences.push(...diffMmoommAuthoringBundles(left as MmoommAuthoringBundle, right as MmoommAuthoringBundle, path))
      continue
    }
    if (left === undefined) differences.push({ path, reason: 'added', to: right })
    else if (right === undefined) differences.push({ path, reason: 'removed', from: left })
    else differences.push({ path, reason: 'changed', from: left, to: right })
  }
  return differences
}
