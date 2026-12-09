# @teknokomo/mmoomm-runtime

Product PlayCanvas/Colyseus client runtime, flight controls, camera behavior and typed widget adapter for MMOOMM.

## Commands

```bash
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

The package contains the MMOOMM PlayCanvas client runtime and product-specific scene, mining and realtime behavior. It implements the neutral lifecycle contract from `@teknokomo/platformo-react-contracts/playcanvas/host`; the Platformo host owns the application, script loading, resize and destruction. Identity, access checks, API transport and persistence remain host-owned.

The root product package exposes this runtime as `@teknokomo/mmoomm-playcanvas/runtime`. The runtime does not import Platformo workspace packages or React UI packages. Its Colyseus SDK peer must match the host application.

## Browser adapter

The runtime build also emits the self-contained ESM artifact at `packages/runtime/dist/browser/adapter.js`. It exports `descriptor`, `createHostAdapter`, and `createBrowserProductRuntimeAdapter(capabilities)`. The browser adapter receives the host-owned PlayCanvas namespace as `context.engine`; multiplayer hosts may provide their `Client` constructor through `capabilities.Client` (or a synchronous `capabilities.createClient` factory).

The browser adapter descriptor carries `adapterAbiVersion`, `productId`, `productVersion`, `protocolVersion`, and `schemaFingerprint`. The server-side product adapter adds the exact bundle SHA-256 as its `artifactHash`; the browser descriptor deliberately omits that self-referential field.

When the host supplies a published `visualLabScene`, the browser adapter selects the Visual Linkup Lab runtime and forwards `requiresRuntimeModule` to it. Without `visualLabScene`, it uses the standard MMOOMM flight runtime.

## Ship-control lease

Member runtime controls acquire, renew, and release a short-lived ship-control lease through the authenticated Platformo host request capability. The runtime keeps the credential in memory, stops movement without a live lease, releases it when the page becomes hidden or the adapter is disposed, and attaches `controllerId` plus the monotonically fenced token to each movement intent. The MMOOMM server policy checks owner, lease expiry, controller ID, token, and active gate-transfer state before accepting movement.
