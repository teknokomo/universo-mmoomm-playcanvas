import type { MmoommVector3 } from '@teknokomo/mmoomm-contracts/colyseus';
export interface MmoommExplorationScanInput {
    worldCode: string;
    position: MmoommVector3;
    hasPilotAccess: boolean;
}
export interface MmoommExplorationDiscovery {
    code: string;
    worldCode: string;
    name: Readonly<{
        en: string;
        ru: string;
    }>;
    rewardExperience: number;
}
export type MmoommExplorationScanResult = Readonly<{
    status: 'discovery';
    discovery: MmoommExplorationDiscovery;
}> | Readonly<{
    status: 'no_signal';
}>;
/** Returns site details only after an authorized ship enters the server-owned scan radius. */
export declare const evaluateMmoommExplorationScan: (input: MmoommExplorationScanInput) => MmoommExplorationScanResult;
//# sourceMappingURL=explorationPolicy.d.ts.map