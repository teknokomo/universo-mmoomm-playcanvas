import { type MmoommExplorationScanInput, type MmoommExplorationScanResult } from './explorationPolicy.d.ts';
export interface MmoommExplorationController {
    scan(input: MmoommExplorationScanInput): MmoommExplorationScanResult;
}
/** Room-host adapter for scanning; persistence and cooldown remain host-owned. */
export declare const createMmoommExplorationController: () => MmoommExplorationController;
/** Product-adapter entry point for the host-owned exploration command. */
export declare const scanMmoommExploration: (input: MmoommExplorationScanInput) => MmoommExplorationScanResult;
//# sourceMappingURL=explorationController.d.ts.map