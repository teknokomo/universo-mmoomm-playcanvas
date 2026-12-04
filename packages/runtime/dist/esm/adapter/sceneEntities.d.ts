import * as pc from 'playcanvas';
import type { MmoommSceneObjectConfig } from './contract.js';
type MmoommSceneObjectKind = 'ship' | 'station' | 'generic';
export interface MmoommSceneMaterials {
    ship: pc.Material;
    shipAccent: pc.Material;
    station: pc.Material;
    neutral: pc.Material;
}
export declare const createMmoommSceneObjectEntity: (object: MmoommSceneObjectConfig, kind: MmoommSceneObjectKind, materials: MmoommSceneMaterials) => pc.Entity;
export {};
//# sourceMappingURL=sceneEntities.d.ts.map