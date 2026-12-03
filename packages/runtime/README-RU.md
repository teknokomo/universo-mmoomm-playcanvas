# @teknokomo/mmoomm-runtime

MMOOMM PlayCanvas client runtime: продуктовая логика сцены, добычи и realtime.

## Команды

Из корня репозитория:

```bash
pnpm --filter @teknokomo/mmoomm-runtime build
pnpm --filter @teknokomo/mmoomm-runtime test
pnpm --filter @teknokomo/mmoomm-runtime lint
pnpm --filter @teknokomo/mmoomm-runtime typecheck
```

Пакет реализует нейтральный lifecycle-контракт `@teknokomo/platformo-react-contracts/playcanvas/host`. Host Platformo владеет приложением PlayCanvas, загрузкой скриптов, изменением размера и уничтожением. Идентификация, проверки доступа, API transport и хранение данных остаются на стороне host.

Корневой продуктовый пакет экспортирует runtime как `@teknokomo/mmoomm-playcanvas/runtime`. Runtime не импортирует workspace-пакеты Platformo и React UI. Peer dependency Colyseus SDK должна совпадать с версией SDK приложения host.

## Браузерный адаптер

Сборка runtime также создаёт самодостаточный ESM-файл `packages/runtime/dist/browser/adapter.js`. Он экспортирует `descriptor`, `createHostAdapter` и `createBrowserProductRuntimeAdapter(capabilities)`. Браузерный адаптер получает пространство имён PlayCanvas, которым владеет host, через `context.engine`; для multiplayer host может передать конструктор `Client` через `capabilities.Client` или синхронную фабрику `capabilities.createClient`.

Descriptor браузерного адаптера содержит `adapterAbiVersion`, `productId`, `productVersion`, `protocolVersion` и `schemaFingerprint`. Серверный продуктовый адаптер добавляет точный SHA-256 bundle в `artifactHash`; браузерный descriptor намеренно не содержит это самоссылочное поле.
