import * as pc from 'playcanvas';
import type { MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts';
import type { PlayCanvasHostAdapterMount } from '@teknokomo/platformo-react-contracts/playcanvas/host';
export interface VisualLinkupLabRuntimeMountOptions {
    app: pc.Application;
    canvas: HTMLCanvasElement;
    visualLabScene: MmoommVisualLabScene;
    requiresRuntimeModule: boolean;
}
export declare const mountVisualLinkupLabRuntime: ({ app, canvas, visualLabScene, requiresRuntimeModule }: VisualLinkupLabRuntimeMountOptions) => PlayCanvasHostAdapterMount & {
    focusVariant(slug: string): void;
};
//# sourceMappingURL=visualLinkupLab.d.ts.map