export type CleanupScope = 'runtime' | 'mount'

export interface CleanupRegistry {
  add(cleanup: () => void, scope?: CleanupScope): void
  disposeResources(): void
  dispose(): void
}

export const createCleanupRegistry = (): CleanupRegistry => {
  const resources: Array<() => void> = []
  const mountResources: Array<() => void> = []
  let resourcesDisposed = false
  let mountDisposed = false
  let disposed = false

  const run = (cleanups: Array<() => void>): void => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      try {
        cleanup()
      } catch {
        // Continue releasing resources if one host cleanup has already failed.
      }
    }
  }

  return {
    add(cleanup, scope = 'runtime') {
      const isMountResource = scope === 'mount'
      const target = isMountResource ? mountResources : resources
      const isDisposed = isMountResource ? mountDisposed : resourcesDisposed
      if (disposed || isDisposed) {
        try {
          cleanup()
        } catch {
          // A late cleanup must not interrupt the rest of initialization.
        }
        return
      }
      target.push(cleanup)
    },
    disposeResources() {
      if (resourcesDisposed) return
      resourcesDisposed = true
      run(resources)
    },
    dispose() {
      if (disposed) return
      disposed = true
      resourcesDisposed = true
      mountDisposed = true
      run(resources)
      run(mountResources)
    }
  }
}
