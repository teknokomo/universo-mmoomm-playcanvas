# @teknokomo/mmoomm-server-policy

Authoritative MMOOMM economy, mining and per-room Colyseus policy. The room policy owns one ship seat per user, reconnect reservation semantics, lifecycle cleanup and validated intent ordering.

## Commands

```bash
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

The package is pure product policy and has no database, authentication or transport implementation. Platformo invokes it through the trusted versioned runtime adapter while retaining infrastructure ownership.
