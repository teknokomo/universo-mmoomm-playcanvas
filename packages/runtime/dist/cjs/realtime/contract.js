"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isFiniteMmoommVector3 = exports.isMmoommRealtimeMovementEnabled = void 0;
const isMmoommRealtimeMovementEnabled = (status, canControlScene) => (status === 'connected' || status === 'restored') && canControlScene;
exports.isMmoommRealtimeMovementEnabled = isMmoommRealtimeMovementEnabled;
const isFiniteMmoommVector3 = (value) => {
    if (!value || typeof value !== 'object')
        return false;
    const candidate = value;
    return Number.isFinite(candidate.x) && Number.isFinite(candidate.y) && Number.isFinite(candidate.z);
};
exports.isFiniteMmoommVector3 = isFiniteMmoommVector3;
//# sourceMappingURL=contract.js.map