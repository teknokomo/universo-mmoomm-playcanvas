# Setup and development

## Prerequisites

- Node.js `>=22.12.0` (the verified Editor/CI toolchain uses `22.22.0`).
- PNPM `12.23.0`.
- Git access to the canonical `teknokomo/universo-mmoomm-playcanvas` repository.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm test:fast
pnpm build
pnpm lint
pnpm format:check
pnpm sbom
```

Never use `pnpm dev`. Browser E2E is owned by Platformo Playwright wrappers and the dedicated local Supabase minimal stack.

## Layout

- `packages/contracts` — product HTTP, authoring bundle, Visual Linkup, Colyseus protocol and Schema contracts.
- `packages/authoring` — canonical MMOOMM model, Editor projects, scenes and ESM scripts.
- `packages/runtime` — product PlayCanvas/Colyseus adapter contracts and client runtime code.
- `packages/server-policy` — server-authoritative product policy.
- `tools/bundle` — deterministic bundle tooling.

## Source ownership

Repository sources are canonical. PlayCanvas Editor storage is a working area. Generated snapshots and manifests must be produced only through the generator/bundle CLI; never hand-edit them. Platformo remains the backend host for identity, permissions, publication, data, ledgers and Colyseus transport.

The root package exports `createProductRuntimeAdapter`. Platformo verifies the exact product/version/protocol/Schema fingerprint before registration; partial or mismatched configuration fails closed.
