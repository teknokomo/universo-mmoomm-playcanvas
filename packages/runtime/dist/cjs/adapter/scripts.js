"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMmoommEntityScriptInstance = exports.REMOTE_SHIPS_SCRIPT_NAME = exports.FOLLOW_CAMERA_SCRIPT_NAME = exports.FLIGHT_CONTROL_SCRIPT_NAME = exports.DEFAULT_INTENT_DISTANCE = void 0;
exports.DEFAULT_INTENT_DISTANCE = 720;
exports.FLIGHT_CONTROL_SCRIPT_NAME = 'flightControl';
exports.FOLLOW_CAMERA_SCRIPT_NAME = 'followCamera';
exports.REMOTE_SHIPS_SCRIPT_NAME = 'remoteShips';
const getMmoommEntityScriptInstance = (entity, scriptName) => {
    const component = entity?.script;
    if (!component || typeof component !== 'object')
        return null;
    return component[scriptName] ?? null;
};
exports.getMmoommEntityScriptInstance = getMmoommEntityScriptInstance;
//# sourceMappingURL=scripts.js.map