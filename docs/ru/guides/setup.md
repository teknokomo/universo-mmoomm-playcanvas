# Установка и разработка

## Требования

- Node.js `>=22.12.0` (проверенный toolchain Editor/CI — `22.22.0`).
- PNPM `12.23.0`.
- Доступ к каноническому репозиторию `teknokomo/universo-mmoomm-playcanvas`.

## Команды

```bash
pnpm install --frozen-lockfile
pnpm test:fast
pnpm build
pnpm lint
pnpm format:check
pnpm sbom
```

Не используйте `pnpm dev`. Browser E2E управляется Playwright-обертками Platformo и выделенным локальным Supabase minimal.

## Структура

- `packages/contracts` — продуктовые HTTP-, authoring-bundle-, Visual Linkup-, Colyseus-контракты и Schema.
- `packages/authoring` — каноническая модель MMOOMM, проекты Editor, сцены и ESM-скрипты.
- `packages/runtime` — продуктовые adapter-контракты и клиентский runtime.
- `packages/server-policy` — серверно-авторитетная продуктовая policy.
- `tools/bundle` — детерминированный bundle-инструментарий.

## Владение источниками

Источник истины — репозиторий. Editor storage — рабочая область. Сгенерированные snapshot и manifest создаются только generator/bundle CLI; редактировать их вручную запрещено. Platformo остаётся backend-хостом identity, прав, публикации, данных, ledgers и Colyseus transport.

Root-пакет экспортирует `createProductRuntimeAdapter`. Platformo проверяет точные product/version/protocol/Schema fingerprint до регистрации; частичная или несовпадающая конфигурация завершается fail-closed.
