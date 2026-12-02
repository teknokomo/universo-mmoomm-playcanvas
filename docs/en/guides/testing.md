# Testing

## Fast loop

```bash
pnpm test:fast
pnpm build
pnpm lint
pnpm format:check
```

This checks product contracts, authoring manifest, runtime, server policy and package boundaries without a neighboring Platformo checkout.

## Generator artifact

```bash
pnpm bundle:generate --plan-only --out /tmp/mmoomm-plan.json
pnpm bundle:generate --bundle-only --out /tmp/mmoomm-bundle.json
pnpm test:bundle
```

The packed root package exposes `mmoomm-generator` with the same flags. Output is deterministic JSON with raw-byte SHA-256 inventory hashes. The plan embeds normalized scene payloads and script/module source text, so a consumer does not read product-repository paths or import a neighboring checkout.

`authorScene` creates script-free base scenes; `bindSceneScripts` applies native bindings after `authorScripts`. The Visual Linkup Lab scene remains script-free. MMOOMM does not implement Platformo snapshot enveloping, publication or runtime execution.

## Bounded archive transport

```bash
mmoomm-bundle-archive pack --input /tmp/mmoomm-bundle.json --out /tmp/mmoomm-bundle.zip
mmoomm-bundle-archive validate --input /tmp/mmoomm-bundle.zip
mmoomm-bundle-archive unpack --input /tmp/mmoomm-bundle.zip --out /tmp/mmoomm-roundtrip.json
```

The deterministic ZIP stores exactly one `bundle.json` entry and preserves its exact bytes. The reader bounds archive size, entry count, per-entry size, total uncompressed bytes and metadata before inflation. It verifies CRC-32 and rejects traversal, absolute or Windows paths, duplicate names, symlinks, special files, reparse points, encryption, data descriptors, prefixed/self-extracting, multi-disk and ZIP64 archives. Outputs are atomic no-clobber writes; unpacking never writes archive paths directly to disk.

## Integration

Platformo integration uses the pinned revision `62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2`, a fresh disposable test database and the dedicated local Supabase minimal stack. It must prove snapshot import, publication, runtime, economy/mining, persistence, two users, isolation, access denial and incompatible-version rejection.

For an integration plan, Platformo computes its current Git revision and Editor build-lock fingerprint and passes them as `MMOOMM_HOST_PLATFORM_REVISION` and `MMOOMM_HOST_EDITOR_BUILD_LOCK_HASH` to the product CLI. The CLI validates both values and embeds them in the plan. Standalone product generation uses the documented baseline profile; the product repository does not pin the consuming host's live lockfile.

## Evidence

Every result records command, both repository revisions, environment, exit code, CI/evidence link and explicit skips. Screenshots include locale, theme, viewport, command and provenance.
