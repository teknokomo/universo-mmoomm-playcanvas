import { createMmoommSchemaClasses } from './schema'
import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './protocol'

/** Schema-only contract factory; the root adapter composes this with server policy. */
export const createMmoommSchemaAdapter = () => ({
  manifest: MMOOMM_RUNTIME_ADAPTER_MANIFEST,
  createSchemaClasses: createMmoommSchemaClasses
})
