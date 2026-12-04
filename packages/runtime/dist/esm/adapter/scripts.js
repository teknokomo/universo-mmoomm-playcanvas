export const DEFAULT_INTENT_DISTANCE = 720;
export const FLIGHT_CONTROL_SCRIPT_NAME = 'flightControl';
export const FOLLOW_CAMERA_SCRIPT_NAME = 'followCamera';
export const REMOTE_SHIPS_SCRIPT_NAME = 'remoteShips';
export const getMmoommEntityScriptInstance = (entity, scriptName) => {
    const component = entity?.script;
    if (!component || typeof component !== 'object')
        return null;
    return component[scriptName] ?? null;
};
//# sourceMappingURL=scripts.js.map