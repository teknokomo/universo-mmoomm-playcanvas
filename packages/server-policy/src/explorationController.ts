import { evaluateMmoommExplorationScan, type MmoommExplorationScanInput, type MmoommExplorationScanResult } from './explorationPolicy'

export interface MmoommExplorationController {
  scan(input: MmoommExplorationScanInput): MmoommExplorationScanResult
}

/** Room-host adapter for scanning; persistence and cooldown remain host-owned. */
export const createMmoommExplorationController = (): MmoommExplorationController => ({
  scan: evaluateMmoommExplorationScan
})

/** Product-adapter entry point for the host-owned exploration command. */
export const scanMmoommExploration = (input: MmoommExplorationScanInput): MmoommExplorationScanResult =>
  createMmoommExplorationController().scan(input)
