import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from '@teknokomo/mmoomm-contracts/colyseus'
import { normalizePlayCanvasRuntimeManifestMetadata } from '@teknokomo/mmoomm-contracts/playcanvas'
import {
  BROWSER_ADAPTER_ABI_VERSION,
  PLAYCANVAS_HOST_CONTRACT_VERSION,
  type PlayCanvasBrowserAdapterDescriptor,
  type PlayCanvasHostAdapter,
  type PlayCanvasHostAdapterContext
} from '@teknokomo/platformo-react-contracts/playcanvas/host'
import * as playcanvasNamespace from 'playcanvas'
import { configureBrowserRuntimeDependencies, type BrowserColyseusCapabilities } from './browser/dependencies.js'
import { createMmoommPlayCanvasAdapter, createMmoommVisualLabAdapter } from './adapter/runtime.js'
import type { MmoommPlayCanvasRuntimeOptions } from './adapter/contract.js'

export type MmoommBrowserAdapterDescriptor = Omit<PlayCanvasBrowserAdapterDescriptor, 'artifactHash'>

export const descriptor: Readonly<MmoommBrowserAdapterDescriptor> = Object.freeze({
  adapterAbiVersion: BROWSER_ADAPTER_ABI_VERSION,
  productId: MMOOMM_RUNTIME_ADAPTER_MANIFEST.productId,
  productVersion: MMOOMM_RUNTIME_ADAPTER_MANIFEST.productVersion,
  protocolVersion: MMOOMM_RUNTIME_ADAPTER_MANIFEST.protocolVersion,
  schemaFingerprint: MMOOMM_RUNTIME_ADAPTER_MANIFEST.schemaFingerprint
})

export type MmoommBrowserHostAdapterContext = PlayCanvasHostAdapterContext<HTMLCanvasElement, HTMLDivElement>

export type MmoommBrowserHostAdapter = PlayCanvasHostAdapter<HTMLCanvasElement, HTMLDivElement>

export interface MmoommBrowserProductRuntimeAdapter {
  descriptor: typeof descriptor
  normalizeRuntimeMetadata(metadata: unknown): Record<string, unknown> | undefined
  createHostAdapter(options: MmoommPlayCanvasRuntimeOptions): MmoommBrowserHostAdapter
}

const createHostAdapterWithCapabilities = (
  options: MmoommPlayCanvasRuntimeOptions,
  capabilities: BrowserColyseusCapabilities
): MmoommBrowserHostAdapter => {
  const runtimeAdapter = options.visualLabScene
    ? createMmoommVisualLabAdapter({
        visualLabScene: options.visualLabScene,
        requiresRuntimeModule: options.requiresRuntimeModule === true
      })
    : createMmoommPlayCanvasAdapter(options)
  return {
    contractVersion: PLAYCANVAS_HOST_CONTRACT_VERSION,
    mount(context) {
      configureBrowserRuntimeDependencies(context.engine, capabilities)
      ;(playcanvasNamespace as typeof playcanvasNamespace & { setHostEngineNamespace(engine: object): void }).setHostEngineNamespace(
        context.engine
      )
      return runtimeAdapter.mount(context)
    }
  }
}

export const createBrowserProductRuntimeAdapter = (capabilities: BrowserColyseusCapabilities = {}): MmoommBrowserProductRuntimeAdapter => ({
  descriptor,
  normalizeRuntimeMetadata: normalizePlayCanvasRuntimeManifestMetadata,
  createHostAdapter: (options) => createHostAdapterWithCapabilities(options, capabilities)
})

export const createHostAdapter = (
  options: MmoommPlayCanvasRuntimeOptions,
  capabilities: BrowserColyseusCapabilities = {}
): MmoommBrowserHostAdapter => createHostAdapterWithCapabilities(options, capabilities)
