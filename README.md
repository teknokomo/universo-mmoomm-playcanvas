# universo-mmoomm-playcanvas

Canonical product repository for Universo MMOOMM PlayCanvas: authoring sources, PlayCanvas Editor projects, runtime code, product contracts, server policy, tests and product documentation.

Platformo remains the backend/application host for identity, permissions, publication, data, ledgers and Colyseus transport. The first integration targets Platformo commit `62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2`.

## Repository layout

- `packages/contracts` — product HTTP, authoring-bundle, Visual Linkup, Colyseus protocol and Schema contracts.
- `packages/authoring` — canonical metahub/application model, Editor projects, scenes and ESM scripts.
- `packages/runtime` — product PlayCanvas/Colyseus client runtime and typed widget adapter.
- `packages/mmoomm-browser-ui` — framework-free PCUI product surface mounted inside the full-window MMOOMM application.
- `packages/server-policy` — authoritative economy, navigation, production, remote-factory, mission, organization and world policy.
- `tools/bundle` — deterministic authoring-bundle, bounded ZIP transport and declarative generator-plan CLI.
- `tools/write-back` — anchored repository stage/apply with durable recovery.
- `docs` — [MMOOMM MVP Plus runtime workflows](docs/en/product/mmoomm-mvp-plus.md) and synchronized EN/RU product documentation.

## Development

- Node `>=22.12.0`, PNPM `12.23.0`.
- `pnpm install --frozen-lockfile`
- `pnpm test:fast`
- `pnpm build`
- `pnpm lint`
- `pnpm format:check`
- `pnpm generate:sbom`
- `pnpm bundle:generate --plan-only --out /tmp/mmoomm-plan.json`

The packed root artifact exposes the same generator as `mmoomm-generator`. The default output is a self-contained `MmoommGeneratorPlan`; `--bundle-only` emits the path/hash inventory. MMOOMM owns authoring sources and the declarative plan only. Platformo owns snapshot enveloping, publication and runtime execution.

### Repository write-back

`mmoomm-bundle` stages and applies reviewed `MmoommWriteBackBundle` artifacts. Apply uses Linux procfs directory handles with `O_NOFOLLOW` for anchored root-boundary I/O, bounded input/target reads, independent rollback backups, no-clobber quarantine/exclusive-link publication, same-process-aware journal ownership, and a durable journal under `.mmoomm-write-back/`. Interrupted applies are recovered on the next apply; externally changed content is preserved and reported as `ROLLBACK_FAILED`. The CLI fails closed when the required Linux/procfs, directory-fsync, or same-filesystem guarantees are unavailable. See [Editor round-trip](docs/en/guides/editor-round-trip.md#repository-write-back) for limits, recovery semantics and platform constraints.

Do not use `pnpm dev`. Browser E2E uses the Platformo Playwright wrapper with dedicated local Supabase minimal infrastructure.

## Editor profile

Repository sources are canonical. Editor storage is a working editing area. The first-stage profile supports scene editing, ESM `Script` parse/bind/publish and sourcefile save/revert/conflict. Full Asset CRUD, Code Editor autosave, Launch, broad binary import and arbitrary upstream ZIP round-trip are not required.

Uncommitted Editor changes must never be overwritten silently. Version conflicts stop the operation or require explicit resolution.

## Runtime adapter

The root package exports `createProductRuntimeAdapter` with `policyVersion: 1`. Its `createRoomPolicy(context, capabilities)` factory gives the product policy verified room context and host-provided UUIDv7, time, Schema constructors, transport send/reconnect and state capabilities. MMOOMM owns its Schema, player-to-ship mapping, spawn and movement, product message names and validation, fixed-tick simulation, reconnect/drop behavior, and opaque participant-context projection used by economy code. Flight tuning is read from `productConfiguration`; the neutral scene DTO contains only scene objects and selection identifiers. The policy communicates through generic named messages with opaque payloads and does not import Platformo, its database, or Colyseus directly. Platformo loads the adapter through its trusted boundary and verifies the exact product id, product version, policy version, protocol version and Schema fingerprint before registration. A missing, mismatched, tampered or partially configured adapter fails closed.

## Git delivery

The root package is consumable from Git at a fixed commit with prebuilt `dist`. It does not use `prepare`, registry publication, `workspace:` or `catalog:` in the consumed manifest. Git delivery requires an owner-approved exact commit/origin plus a SHA-256 artifact digest; local file delivery requires an exact non-symlinked artifact path plus the same digest. The digest covers `package.json`, root adapter files and every declared package file. Platformo integration still requires real load/publish/run through a compatible Platformo instance.

## License

[Omsk Open License 0.2.0](LICENSE.md). Third-party notices are listed in [NOTICE.md](NOTICE.md); security reporting is described in [SECURITY.md](SECURITY.md).
