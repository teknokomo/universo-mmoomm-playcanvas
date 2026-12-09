# @teknokomo/mmoomm-contracts

Product-owned contracts for MMOOMM authoring bundles, deterministic generator plans, economy/mining DTOs, Editor scene metadata projection from neutral entity summaries, Visual Linkup metadata, Colyseus protocol fingerprints and Schema factories.

## Commands

```bash
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

The package ships dual CommonJS/ESM builds and TypeScript declarations. It has no Platformo dependency. The root product package re-exports the neutral runtime adapter; the `./authoring/write-back` subpath contains the strict repository write-back contract.

Colyseus Schema is an exact `4.0.31` peer, never bundled. Schema factories use declared fields plus explicit constructor initialization and are tested with real full-state and incremental wire round-trips.

Handshake compatibility uses the product wire-protocol version independently from the state Schema fingerprint. Wire-contract changes such as movement intents require a protocol version bump, so stale clients are rejected even when the state Schema is unchanged.
