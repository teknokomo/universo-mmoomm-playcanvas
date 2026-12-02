# @teknokomo/mmoomm-server-policy

Authoritative MMOOMM economy, mining and per-room Colyseus policy. The room policy owns one ship seat per user, reconnect reservation semantics, validated intent ordering, spawn selection, movement state transitions and Product collision choices. The trusted Platformo adapter supplies generic movement and geometry primitives.

## Commands

```bash
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

The package is pure product policy and has no database, authentication or transport implementation. Platformo invokes it through the trusted versioned runtime adapter while retaining infrastructure ownership.
