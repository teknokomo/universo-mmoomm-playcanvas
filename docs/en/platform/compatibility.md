# Compatibility

| Surface           | First verified line                                                    |
| ----------------- | ---------------------------------------------------------------------- |
| Platformo         | `0.91.0-alpha` @ `62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2`            |
| PlayCanvas Editor | `v2.30.4` @ `cf296bcb669bdcb168778bf2979160a9fe8f67de`                 |
| PlayCanvas Engine | Runtime `2.21.4`; embedded Editor `2.21.3`                             |
| Colyseus          | Core `0.17.50`, SDK `0.17.43`, Schema `4.0.31`, WS transport `0.17.13` |
| Zod               | `3.25.76`                                                              |

Colyseus `0.18` / Schema `5` is a separate upgrade line and is not claimed compatible. The local Editor build lock differs from the upstream `v2.30.4` manifest; semantic tests use the recorded effective lock. No newer Platformo revision is declared compatible without re-test.

`@teknokomo/mmoomm-contracts` declares `@colyseus/schema@4.0.31` as an exact peer and uses the host's single physical runtime. Dynamic Schema factories must declare fields and initialize them in an explicit constructor after `super()`; class-field initialization is not wire-compatible with this Schema line. Full-state and incremental patch round-trips are mandatory compatibility checks.
