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
