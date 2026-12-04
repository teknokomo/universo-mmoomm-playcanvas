export interface BrowserColyseusCapabilities {
  Client?: unknown
  createClient?: unknown
}

let activeEngine: Record<string, unknown> | null = null
let activeColyseusCapabilities: BrowserColyseusCapabilities | null = null

export const configureBrowserRuntimeDependencies = (engine: object, colyseusCapabilities: BrowserColyseusCapabilities = {}): void => {
  if (!engine || typeof engine !== 'object') {
    throw new TypeError('The host PlayCanvas engine namespace is required')
  }
  activeEngine = engine as Record<string, unknown>
  activeColyseusCapabilities = colyseusCapabilities
}

export const getBrowserEngineNamespace = (): Record<string, unknown> => {
  if (!activeEngine) {
    throw new Error('The host PlayCanvas engine namespace has not been configured')
  }
  return activeEngine
}

export const getBrowserColyseusCapabilities = (): BrowserColyseusCapabilities => activeColyseusCapabilities ?? {}
