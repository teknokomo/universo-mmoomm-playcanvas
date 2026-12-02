# Совместимость

| Поверхность       | Первая проверенная линия                                               |
| ----------------- | ---------------------------------------------------------------------- |
| Platformo         | `0.91.0-alpha` @ `62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2`            |
| PlayCanvas Editor | `v2.30.4` @ `cf296bcb669bdcb168778bf2979160a9fe8f67de`                 |
| PlayCanvas Engine | runtime `2.21.4`; встроенный Editor `2.21.3`                           |
| Colyseus          | Core `0.17.50`, SDK `0.17.43`, Schema `4.0.31`, WS transport `0.17.13` |
| Zod               | `3.25.76`                                                              |

Colyseus `0.18` / Schema `5` — отдельная upgrade-линия и не заявляется совместимой. Локальный Editor build lock отличается от upstream manifest `v2.30.4`; semantic tests используют зафиксированный effective lock. Новая ревизия Platformo не считается совместимой без повторного теста.

`@teknokomo/mmoomm-contracts` объявляет `@colyseus/schema@4.0.31` как точный peer и использует единственный физический runtime хоста. Динамические Schema-фабрики должны объявлять поля через `declare` и инициализировать их в явном конструкторе после `super()`; class-field initialization несовместим с wire-контрактом этой линии Schema. Полный round-trip состояния и incremental patch-проверки обязательны.
