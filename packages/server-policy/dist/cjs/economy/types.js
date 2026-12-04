"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.policyFailure = exports.policySuccess = void 0;
const policySuccess = (value) => ({ ok: true, value });
exports.policySuccess = policySuccess;
const policyFailure = (code) => ({ ok: false, code });
exports.policyFailure = policyFailure;
//# sourceMappingURL=types.js.map