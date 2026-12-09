import { evaluateMmoommExplorationScan } from './explorationPolicy.js';
/** Room-host adapter for scanning; persistence and cooldown remain host-owned. */
export const createMmoommExplorationController = () => ({
    scan: evaluateMmoommExplorationScan
});
/** Product-adapter entry point for the host-owned exploration command. */
export const scanMmoommExploration = (input) => createMmoommExplorationController().scan(input);
//# sourceMappingURL=explorationController.js.map