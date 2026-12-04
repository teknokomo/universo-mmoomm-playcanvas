"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.distance3D = void 0;
const distance3D = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
exports.distance3D = distance3D;
//# sourceMappingURL=geometry.js.map