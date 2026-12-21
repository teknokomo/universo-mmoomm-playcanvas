# universo-mmoomm-playcanvas

Канонический product repository Universo MMOOMM PlayCanvas: исходники авторинга, проекты PlayCanvas Editor, runtime, продуктовые контракты, server policy, тесты и документация.

Platformo остаётся backend/application host для идентичности, прав, публикации, данных, ledger'ов и транспорта Colyseus. Первая интеграция направлена на Platformo commit `62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2`.

## Структура репозитория

- `packages/contracts` — продуктовые HTTP, authoring-bundle, Visual Linkup, Colyseus protocol и Schema контракты.
- `packages/authoring` — каноническая модель metahub/application, проекты Editor, сцены и ESM scripts.
- `packages/runtime` — продуктовый PlayCanvas/Colyseus client runtime и typed widget adapter.
- `packages/mmoomm-browser-ui` — самостоятельный PCUI-интерфейс MMOOMM, который хост монтирует в полноэкранное приложение.
- `packages/server-policy` — авторитетные правила экономики, навигации, производства, удалённых фабрик, миссий, организаций и мира.
- `tools/bundle` — детерминированные authoring-bundle, ограниченный ZIP transport и declarative generator-plan CLI.
- `tools/write-back` — anchored repository stage/apply с durable recovery.
- `docs` — [Сценарии MMOOMM MVP Plus](docs/ru/product/mmoomm-mvp-plus.md) и синхронизированная продуктовая документация EN/RU.

## Разработка

- Node `>=22.12.0`, PNPM `12.23.0`.
- `pnpm install --frozen-lockfile`
- `pnpm test:fast`
- `pnpm build`
- `pnpm lint`
- `pnpm format:check`
- `pnpm generate:sbom`
- `pnpm bundle:generate --plan-only --out /tmp/mmoomm-plan.json`

Packed root artifact предоставляет `mmoomm-generator`. По умолчанию выдаётся self-contained `MmoommGeneratorPlan`; `--bundle-only` выдаёт path/hash inventory. MMOOMM владеет исходниками авторинга и declarative plan. Platformo владеет snapshot envelope, публикацией и выполнением runtime.

### Repository write-back

`mmoomm-bundle` выполняет stage/apply проверенных `MmoommWriteBackBundle`. Apply использует Linux procfs directory handles с `O_NOFOLLOW` для I/O, привязанного к product root, ограниченное чтение input/target, независимые rollback backups, публикацию через quarantine/exclusive link без перезаписи, учёт владения журналом в одном процессе и durable journal в `.mmoomm-write-back/`. Прерванный apply восстанавливается следующим apply; внешне изменённый контент сохраняется и возвращается как `ROLLBACK_FAILED`. CLI fail-closed, если Linux/procfs, directory fsync или same-filesystem гарантии недоступны. Ограничения и recovery описаны в [Editor round-trip](docs/ru/guides/editor-round-trip.md#repository-write-back).

Не используйте `pnpm dev`. Browser E2E запускается через Platformo Playwright wrapper с выделенным локальным Supabase minimal.

## Профиль Editor

Исходники репозитория каноничны. Editor storage — рабочая область редактирования. Первый этап поддерживает scene editing, ESM `Script` parse/bind/publish и sourcefile save/revert/conflict. Полный Asset CRUD, Code Editor autosave, Launch, широкий binary import и произвольный upstream ZIP round-trip не требуются.

Незакоммиченные изменения Editor нельзя перезаписывать молча. Version conflict останавливает операцию или требует явного разрешения.

## Runtime adapter

Root package экспортирует `createProductRuntimeAdapter` с `policyVersion: 1`. Фабрика `createRoomPolicy(context, capabilities)` передаёт product policy проверенный контекст комнаты и предоставленные host возможности: UUIDv7, время, Schema constructors, отправку и переподключение транспорта и обновление состояния. MMOOMM владеет своей Schema, связью player и ship, spawn и movement, именами и проверкой продуктовых сообщений, fixed-tick simulation, поведением reconnect/drop и непрозрачной проекцией контекста участника для economy-кода. Flight tuning читается из `productConfiguration`; нейтральный scene DTO содержит только объекты сцены и идентификаторы выбора. Policy обменивается данными через общие именованные сообщения с непрозрачными payload и напрямую не импортирует Platformo, его БД или Colyseus. Platformo загружает adapter через доверенную границу и до регистрации проверяет точные product id, product version, policy version, protocol version и Schema fingerprint. Отсутствующий, несовместимый, изменённый или частично настроенный adapter завершается fail-closed.

## Git delivery

Root package потребляется из Git по фиксированному commit с prebuilt `dist`. Он не использует `prepare`, registry publication, `workspace:` или `catalog:` в потребляемом manifest. Git delivery требует owner-approved exact commit/origin и SHA-256 artifact digest; local file delivery требует точного non-symlinked artifact path и того же digest. Digest покрывает `package.json`, root adapter files и каждый объявленный package file. Интеграция Platformo требует реального load/publish/run через совместимый Platformo.

## Лицензия

[Omsk Open License 0.2.0](LICENSE.md). Сторонние notices — [NOTICE.md](NOTICE.md); security reporting — [SECURITY.md](SECURITY.md).
