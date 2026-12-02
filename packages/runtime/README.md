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
