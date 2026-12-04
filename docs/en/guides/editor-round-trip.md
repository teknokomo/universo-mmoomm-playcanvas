# Editor round-trip

## First-stage profile

The supported profile is scene editing, ESM `Script` parse/bind/publish, and sourcefile save/revert/conflict. Full Asset CRUD, Code Editor autosave, Launch, broad binary import, multi-user Editor collaboration and arbitrary upstream ZIP round-trip are not mandatory in this stage. Existing operations needed by current MMOOMM import/publication/run remain available.

## Canonical flow

1. Edit or generate repository sources.
2. Import the metahub/application and Editor projects into the pinned Platformo instance.
3. Change the scene, script component attributes/order/enabled state, or sourcefile in the real Editor.
4. Save through the compatibility backend.
5. Reconcile native `components.script` with `sceneScriptBindings` atomically and invalidate stale publication manifests.
6. Export or stage changes back to repository sources.
7. Re-import, publish and run the published application.

## Repository write-back

The product repository is canonical. PlayCanvas Editor storage is only a working editing area: an export is a proposal, not permission to replace repository sources. Review the exported files, stop concurrent repository writers, and keep the staged artifact and receipt outside the canonical source tree.

`mmoomm-bundle` is separate from `mmoomm-generator`. It consumes a strict `MmoommWriteBackBundle` (`schemaVersion: 1`) with `product`, `productVersion`, `sourceRevision`, and unique `files`. Each file contains a portable repository-relative `file`, lowercase SHA-256 `baseSha256` and `sha256`, and UTF-8 `text` of at most 5 MiB. `sha256` is the digest of the exact exported text; `baseSha256` is the digest of the repository file used as the editing base. A new file uses 64 zeros as `baseSha256`. Unknown fields and dangerous JSON keys (`__proto__`, `prototype`, `constructor`) are rejected. No schema or metahub template version bump is needed.

1. Export the reviewed Editor changes as `write-back.json`. Use the generator plan's `sourceBundle.provenance.sourceRevision` when the export originates from that plan.
2. Stage the proposal against the canonical checkout:

   ```sh
   mmoomm-bundle stage --input write-back.json --root /path/to/product --out staged.json
   ```

   Stage validates the complete contract, every target text hash, the product identity/version, every path and the current base hash. Existing parent directories must be present. The output is canonical JSON, written atomically only after all checks pass; a conflict never replaces an existing `staged.json`.

3. Inspect the staged files and resolve any reported conflict by rebasing or explicitly exporting again. Do not edit hashes merely to make a check pass.
4. Apply the reviewed artifact:

   ```sh
   mmoomm-bundle apply --input staged.json --root /path/to/product > receipt.json
   ```

   Apply repeats all validation and base checks immediately before writing. Repository I/O is anchored to an open product-root directory handle on Linux: the absolute root is opened component-by-component from `/`, every path component is opened with `O_NOFOLLOW`, and reads, renames and links use `/proc/self/fd/<directory-handle>/...` rather than re-resolving a checkout path. A concurrent symlink substitution therefore cannot redirect the operation outside the anchored directory. The CLI fails closed on non-Linux systems, when procfs is unavailable, when directory `fsync` is unsupported, or when a target is on a different filesystem from the journal. Input JSON is limited to 64 MiB, each existing target to 64 MiB, and the internal journal to 32 MiB.

   Apply prepares and fsyncs new files and independent backup copies before the first repository mutation. It records a durable journal under the reserved, mode-`0700` `.mmoomm-write-back/` directory. For an existing target, apply atomically moves the current inode into private quarantine, verifies that it still matches the staged base, and publishes the prepared inode with an exclusive hard link that fails rather than overwriting a racing creator. New files use the same exclusive-link publication. The affected directories are fsynced; the prepared inode/hash records let recovery infer intermediate commits, and a single durable completion record is written after every commit succeeds. If any commit fails, files already written by that invocation are restored. Incomplete rollback is reported as `ROLLBACK_FAILED`; inspect the repository before retrying.

A successful apply prints a deterministic JSON receipt containing `status`, every file's `beforeSha256`/`afterSha256` and status (`created`, `updated`, `unchanged`), and sorted `changedPaths`. There is no timestamp or machine-specific path. Redirect stdout to retain the receipt. Applying the same original staged artifact again is a base conflict, not an implicit overwrite. A bundle whose bases already equal its targets is a `noop` and creates no journal or other repository state.

### Durability and recovery

An invocation interrupted before its completion record leaves an `applying` or `rollback` journal. The next `apply` automatically recovers a journal owned by a terminated process: committed files are matched by inode and hash, existing files are restored from their backups, and newly created files are removed only while they still match the prepared inode and hash. Externally replaced or modified content is never intentionally overwritten or deleted; recovery reports `ROLLBACK_FAILED` and retains the journal and transaction directory for inspection. A completed journal is used only for idempotent cleanup.

The guarantee is recoverable all-or-nothing behavior, not an atomic multi-file snapshot: after a hard crash and before recovery, readers can observe a prefix of committed files. Replacing an existing file briefly exposes an absent target between quarantine and exclusive-link publication; the window contains no partial file content. Durability also depends on the filesystem honoring file and directory `fsync`. Anchored handles prevent symlink-resolution races, but Linux cannot stop a same-privileged actor from renaming an already-open directory, changing mount topology, or tampering with the private journal directory. Such interference fails closed and may require manual inspection. Rollback also requires filesystem hard-link support so restored backups can be linked into an absent target without overwriting external content. Per-file races fail closed, but concurrent writers remain unsupported when a deterministic multi-file result is required.

## Conflict behavior

Uncommitted Editor changes are never silently overwritten. A save carries an expected checksum. A conflicting version fails closed with a localized user-facing state and offers explicit resolution or cancellation.

Repository staging/apply failures emit structured JSON on stderr. `BASE_CONFLICT` includes `conflicts[]` with `file`, `expectedBaseSha256`, `actualBaseSha256`, and `reason` (`base_hash_mismatch`, `missing_file_requires_zero_base_hash`, or `base_identity_changed` when the inode or mode changed without a detectable base-hash change). Re-export from the current canonical sources and repeat review; never force an apply. Journal ownership is tracked per root identity, including concurrent calls in one Node process. No-clobber publication protects each target, but it is not a repository-wide lock or an atomic multi-file transaction.

## Proof requirements

Acceptance requires real browser evidence for both MMOOMM projects and Visual Linkup Lab: script visibility, script order, attributes, enabled state, conflict/recovery, publication, runtime and no page-level horizontal overflow. Screenshots are reviewed visually; passing commands alone are not enough.
