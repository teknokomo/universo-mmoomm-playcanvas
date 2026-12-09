"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scanMmoommExploration = exports.createMmoommExplorationController = void 0;
const explorationPolicy_1 = require("./explorationPolicy");
/** Room-host adapter for scanning; persistence and cooldown remain host-owned. */
const createMmoommExplorationController = () => ({
    scan: explorationPolicy_1.evaluateMmoommExplorationScan
});
exports.createMmoommExplorationController = createMmoommExplorationController;
/** Product-adapter entry point for the host-owned exploration command. */
const scanMmoommExploration = (input) => (0, exports.createMmoommExplorationController)().scan(input);
exports.scanMmoommExploration = scanMmoommExploration;
//# sourceMappingURL=explorationController.js.map