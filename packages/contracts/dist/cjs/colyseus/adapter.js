"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommSchemaAdapter = void 0;
const schema_1 = require("./schema");
const protocol_1 = require("./protocol");
/** Schema-only contract factory; the root adapter composes this with server policy. */
const createMmoommSchemaAdapter = () => ({
    manifest: protocol_1.MMOOMM_RUNTIME_ADAPTER_MANIFEST,
    createSchemaClasses: schema_1.createMmoommSchemaClasses
});
exports.createMmoommSchemaAdapter = createMmoommSchemaAdapter;
//# sourceMappingURL=adapter.js.map