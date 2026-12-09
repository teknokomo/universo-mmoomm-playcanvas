# @teknokomo/mmoomm-authoring

Canonical MMOOMM authoring sources and declarative product definition: metahub/application model, both PlayCanvas Editor projects, scenes, ESM scripts, runtime modules, domain seeds, the 20+ application-suite catalog and versioned acceptance scenarios. The game application selects the full-window PlayCanvas renderer; companion applications keep their declared Platformo templates.

## Commands

```bash
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

`pnpm build` validates project manifests and raw source hashes. Repository sources are authoritative; Editor storage is a working editing area. The root `mmoomm-generator` consumes these sources and emits a self-contained plan without importing Platformo.

Authoring modules and the shared flight-math library import the neutral `@teknokomo/platformo-react-contracts/extension-sdk` export. The root workspace pins that Git-delivered contracts package to an immutable commit, and this package declares the SDK as a required peer. MMOOMM source therefore does not depend on Platformo's private workspace package name.
