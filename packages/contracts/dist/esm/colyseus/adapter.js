import { createMmoommSchemaClasses } from './schema.js';
import { MMOOMM_RUNTIME_ADAPTER_MANIFEST } from './protocol.js';
/** Schema-only contract factory; the root adapter composes this with server policy. */
export const createMmoommSchemaAdapter = () => ({
    manifest: MMOOMM_RUNTIME_ADAPTER_MANIFEST,
    createSchemaClasses: createMmoommSchemaClasses
});
//# sourceMappingURL=adapter.js.map