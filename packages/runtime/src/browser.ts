import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from '@teknokomo/mmoomm-contracts/colyseus'
import {
  mmoommVisualLabSceneSchema,
  normalizeMmoommRuntimeMetadata,
  normalizePlayCanvasRuntimeManifestMetadata,
  type MmoommRuntimeMetadata,
  type MmoommRuntimeScene,
  type MmoommVisualLabScene
} from '@teknokomo/mmoomm-contracts/playcanvas'
import {
  BROWSER_ADAPTER_ABI_VERSION,
  PLAYCANVAS_HOST_CONTRACT_VERSION,
  type PlayCanvasBrowserAdapterDescriptor,
  type PlayCanvasBrowserAdapterOptions,
  type PlayCanvasBrowserProductRuntimeAdapter,
  type PlayCanvasBrowserRuntimeProjection,
  type PlayCanvasBrowserRuntimeProjectionInput,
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

export interface MmoommBrowserProductRuntimeAdapter extends PlayCanvasBrowserProductRuntimeAdapter<HTMLCanvasElement, HTMLDivElement> {
  readonly descriptor: typeof descriptor
}

const resolveRuntimeMetadata = (input: PlayCanvasBrowserRuntimeProjectionInput): MmoommRuntimeMetadata | null => {
  if (input.source === 'module') return normalizeMmoommRuntimeMetadata(input.value)
  const normalized = normalizePlayCanvasRuntimeManifestMetadata(input.value)
  return normalizeMmoommRuntimeMetadata(normalized?.mmoomm)
}

const toSceneObjects = (scene: MmoommRuntimeScene | undefined): PlayCanvasBrowserRuntimeProjection['sceneObjects'] =>
  (scene?.objects ?? []).map((object) => ({
    id: object.id,
    ...(object.role !== undefined ? { role: object.role } : {}),
    position: { x: object.position.x, y: object.position.y, z: object.position.z },
    scale: { x: object.scale.x, y: object.scale.y, z: object.scale.z },
    ...(object.selectable !== undefined ? { selectable: object.selectable } : {})
  }))

const projectRuntimeConfiguration = (input: PlayCanvasBrowserRuntimeProjectionInput): PlayCanvasBrowserRuntimeProjection => {
  const metadata = resolveRuntimeMetadata(input)
  const sceneObjects = toSceneObjects(metadata?.scene)
  const visualLabScene = metadata?.visualLab
  const hasVisualLab = Boolean(visualLabScene?.objects.length)
  return {
    sceneObjects,
    ...(metadata?.scene?.controlledObjectId ? { controlledObjectId: metadata.scene.controlledObjectId } : {}),
    ...(metadata?.scene?.targetObjectId ? { targetObjectId: metadata.scene.targetObjectId } : {}),
    sceneAvailable: sceneObjects.length > 0 || hasVisualLab,
    productConfiguration: hasVisualLab ? { visualLabScene } : {},
    attachManifestScripts: !hasVisualLab,
    realtimeEnabled: !hasVisualLab,
    ...(hasVisualLab ? { requiresRuntimeModule: false } : {})
  }
}

const resolveVisualLabScene = (productConfiguration: unknown): MmoommVisualLabScene | undefined => {
  if (!productConfiguration || typeof productConfiguration !== 'object' || Array.isArray(productConfiguration)) return undefined
  const visualLabScene = (productConfiguration as { visualLabScene?: unknown }).visualLabScene
  const parsed = mmoommVisualLabSceneSchema.safeParse(visualLabScene)
  return parsed.success ? parsed.data : undefined
}

const createHostAdapterWithCapabilities = (
  options: PlayCanvasBrowserAdapterOptions,
  capabilities: BrowserColyseusCapabilities
): MmoommBrowserHostAdapter => {
  const visualLabScene = resolveVisualLabScene(options.productConfiguration)
  const runtimeOptionsWithoutControl: Omit<MmoommPlayCanvasRuntimeOptions, 'controlledObjectId'> = {
    ...(options.applicationId !== undefined ? { applicationId: options.applicationId } : {}),
    apiBaseUrl: options.apiBaseUrl,
    canControlScene: options.canControlScene,
    ...(options.currentWorkspaceId !== undefined ? { currentWorkspaceId: options.currentWorkspaceId } : {}),
    ...(options.objectCollectionId !== undefined ? { objectCollectionId: options.objectCollectionId } : {}),
    moduleCodename: options.moduleCodename,
    runtimeAccessMode: options.runtimeAccessMode,
    ...(options.widgetId !== undefined ? { widgetId: options.widgetId } : {}),
    sceneObjects: options.sceneObjects.map((object) => ({
      ...object,
      role: object.role ?? 'mesh',
      position: { ...object.position },
      scale: { ...object.scale }
    })),
    ...(options.targetObjectId ? { targetObjectId: options.targetObjectId } : {}),
    ...(options.sceneConfig ? { sceneConfig: options.sceneConfig } : {}),
    ...(visualLabScene ? { visualLabScene } : {}),
    requiresRuntimeModule: options.requiresRuntimeModule,
    widgetCapabilities: options.widgetCapabilities,
    ...(options.onRealtimeStatus ? { onRealtimeStatus: options.onRealtimeStatus } : {}),
    ...(options.onParticipantSummary ? { onParticipantSummary: options.onParticipantSummary } : {}),
    ...(options.onLocalShipAssigned ? { onLocalShipAssigned: options.onLocalShipAssigned } : {})
  }
  const runtimeAdapter = visualLabScene
    ? createMmoommVisualLabAdapter({
        visualLabScene,
        requiresRuntimeModule: options.requiresRuntimeModule,
        runtimeAccessMode: options.runtimeAccessMode,
        widgetCapabilities: options.widgetCapabilities
      })
    : options.controlledObjectId
    ? createMmoommPlayCanvasAdapter({ ...runtimeOptionsWithoutControl, controlledObjectId: options.controlledObjectId })
    : (() => {
        throw new Error('MMOOMM_CONTROLLED_OBJECT_UNAVAILABLE')
      })()
  return {
    contractVersion: PLAYCANVAS_HOST_CONTRACT_VERSION,
    mount(context: MmoommBrowserHostAdapterContext) {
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
  projectRuntimeConfiguration,
  createHostAdapter: (options) => createHostAdapterWithCapabilities(options, capabilities)
})

export const createHostAdapter = (
  options: MmoommPlayCanvasRuntimeOptions,
  capabilities: BrowserColyseusCapabilities = {}
): MmoommBrowserHostAdapter => {
  const runtimeAdapter = options.visualLabScene
    ? createMmoommVisualLabAdapter({
        visualLabScene: options.visualLabScene,
        requiresRuntimeModule: options.requiresRuntimeModule === true,
        runtimeAccessMode: options.runtimeAccessMode,
        widgetCapabilities: options.widgetCapabilities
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
