# Тестирование

## Быстрый контур

```bash
pnpm test:fast
pnpm build
pnpm lint
pnpm format:check
```

Он проверяет продуктовые контракты, manifest авторинга, runtime, server policy и package boundaries без соседнего checkout Platformo.

## Артефакт генератора

```bash
pnpm bundle:generate --plan-only --out /tmp/mmoomm-plan.json
pnpm bundle:generate --bundle-only --out /tmp/mmoomm-bundle.json
pnpm test:bundle
```

Упакованный root package предоставляет `mmoomm-generator` с теми же флагами. Результат — детерминированный JSON с SHA-256 сырых байтов inventory. План содержит нормализованные payload сцен и исходный текст scripts/modules, поэтому потребителю не нужно читать пути product repository или импортировать соседний checkout.

`authorScene` создаёт базовые сцены без scripts; `bindSceneScripts` применяет native bindings после `authorScripts`. Сцена Visual Linkup Lab остаётся без scripts. MMOOMM не реализует snapshot envelope, публикацию или выполнение runtime Platformo.

## Ограниченный архивный транспорт

```bash
mmoomm-bundle-archive pack --input /tmp/mmoomm-bundle.json --out /tmp/mmoomm-bundle.zip
mmoomm-bundle-archive validate --input /tmp/mmoomm-bundle.zip
mmoomm-bundle-archive unpack --input /tmp/mmoomm-bundle.zip --out /tmp/mmoomm-roundtrip.json
```

Детерминированный ZIP хранит ровно одну запись `bundle.json` и сохраняет её точные байты. Reader ограничивает размер архива, число записей, размер одной записи, суммарный распакованный объём и metadata до распаковки. Он проверяет CRC-32 и отклоняет traversal, абсолютные или Windows-пути, повторяющиеся имена, symlinks, специальные файлы, reparse points, шифрование, data descriptors, prefixed/self-extracting, multi-disk и ZIP64. Результат записывается атомарно без перезаписи; unpack никогда не пишет пути архива непосредственно на диск.

## Интеграция

Интеграция Platformo использует ревизию `62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2`, свежую disposable тестовую БД и выделенный локальный Supabase minimal. Нужно доказать snapshot import, публикацию, runtime, economy/mining, persistence, двух пользователей, изоляцию, отказ в доступе и несовместимую версию.

Для интеграционного плана Platformo вычисляет текущую Git-ревизию и fingerprint блокировки сборки Editor и передаёт их продуктовой CLI через `MMOOMM_HOST_PLATFORM_REVISION` и `MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH`. CLI проверяет оба значения и записывает их в план. При отдельной генерации продукта используется документированный baseline-профиль; продуктовый репозиторий не закрепляет живой lockfile репозитория-хоста.

## Доказательства

Каждый результат фиксирует команду, ревизии обоих репозиториев, окружение, exit code, ссылку на CI/evidence и явные пропуски. Скриншоты включают locale, theme, viewport, команду и происхождение.
