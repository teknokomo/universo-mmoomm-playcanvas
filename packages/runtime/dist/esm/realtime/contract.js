export const isMmoommRealtimeMovementEnabled = (status, canControlScene) => (status === 'connected' || status === 'restored') && canControlScene;
export const isFiniteMmoommVector3 = (value) => {
    if (!value || typeof value !== 'object')
        return false;
    const candidate = value;
    return Number.isFinite(candidate.x) && Number.isFinite(candidate.y) && Number.isFinite(candidate.z);
};
//# sourceMappingURL=contract.js.map