export type CleanupScope = 'runtime' | 'mount';
export interface CleanupRegistry {
    add(cleanup: () => void, scope?: CleanupScope): void;
    disposeResources(): void;
    dispose(): void;
}
export declare const createCleanupRegistry: () => CleanupRegistry;
