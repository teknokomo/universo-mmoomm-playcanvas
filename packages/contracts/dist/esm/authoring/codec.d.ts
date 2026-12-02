import type { MmoommAuthoringBundle } from './bundle.d.ts';
import type { MmoommGeneratorPlan } from './generator.d.ts';
/** Sole JSON serializer for authoring values: recursive code-unit key order, unchanged array order. */
export declare const canonicalizeMmoommJson: (value: unknown) => string;
/** Bundle/plan convenience wrapper; all serialization remains in the canonical authoring codec. */
export declare const canonicalizeMmoommAuthoringBundle: (value: MmoommAuthoringBundle | MmoommGeneratorPlan) => string;
/** Plan convenience wrapper; all serialization remains in the canonical authoring codec. */
export declare const canonicalizeMmoommGeneratorPlan: (plan: MmoommGeneratorPlan) => string;
export declare const validateMmoommAuthoringBundle: (value: unknown) => MmoommAuthoringBundle;
export type MmoommBundleDifference = {
    path: string;
    reason: 'added' | 'removed' | 'changed';
    from?: unknown;
    to?: unknown;
};
export declare const diffMmoommAuthoringBundles: (from: MmoommAuthoringBundle, to: MmoommAuthoringBundle, basePath?: string) => MmoommBundleDifference[];
//# sourceMappingURL=codec.d.ts.map