import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import { URL, fileURLToPath, pathToFileURL } from 'node:url'
import { MMOOMM_EMPTY_SHA256, mmoommWriteBackBundleSchema } from '@teknokomo/mmoomm-playcanvas/authoring/write-back'
import { MAX_JSON_BYTES, MAX_TARGET_BYTES } from './anchored-io.mjs'
import { applyWriteBack, recoverWriteBack } from './repository.mjs'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
const cliPath = path.join(repoRoot, 'tools', 'write-back', 'write-back-cli.mjs')
const repositoryPath = path.join(repoRoot, 'tools', 'write-back', 'repository.mjs')
const journalPath = (root) => path.join(root, '.mmoomm-write-back', 'journal.json')
const sha256 = (value) => createHash('sha256').update(value).digest('hex')

const runCli = (args) => spawnSync(process.execPath, [cliPath, ...args], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })

const fixture = async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mmoomm-write-back-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const root = path.join(directory, 'product')
  await fs.mkdir(path.join(root, 'packages', 'authoring'), { recursive: true })
  for (const sourceDirectory of ['src', 'modules', 'projects']) {
    await fs.cp(path.join(repoRoot, 'packages', 'authoring', sourceDirectory), path.join(root, 'packages', 'authoring', sourceDirectory), {
      recursive: true
    })
  }
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: '@teknokomo/mmoomm-playcanvas', version: '0.1.0' }))
  await fs.writeFile(path.join(root, 'packages', 'authoring', 'src', 'scene.json'), '{"old":true}\n')
  return { directory, root, scene: path.join(root, 'packages', 'authoring', 'src', 'scene.json') }
}

const bundleFor = async (root, files) => ({
  schemaVersion: 1,
  product: 'universo-mmoomm',
  productVersion: '0.1.0',
  sourceRevision: sha256('source-revision'),
  files
})

// Set by each test before constructing entries; avoids hiding path/hash intent in helpers.
let rootForTest

const entry = async (file, text) => ({
  file,
  baseSha256: sha256(await fs.readFile(path.join(rootForTest, file))),
  sha256: sha256(text),
  text
})

const writeInput = async (directory, value, name = 'write-back.json') => {
  const input = path.join(directory, name)
  await fs.writeFile(input, typeof value === 'string' ? value : JSON.stringify(value))
  return input
}

const stage = async (directory, root, value, name = 'write-back.json') => {
  const input = await writeInput(directory, value, name)
  const out = path.join(directory, name.replace(/\.json$/u, '-staged.json'))
  const result = runCli(['stage', '--input', input, '--root', root, '--out', out])
  return { result, input, out }
}

const expectFailure = (result, code) => {
  assert.notEqual(result.status, 0, result.stdout)
  const error = JSON.parse(result.stderr)
  assert.equal(error.code, code)
  return error
}

const interruptDuringRollback = (input, root) => {
  const code = `
    import fs from 'node:fs/promises'
    import path from 'node:path'
    import { applyWriteBack } from ${JSON.stringify(pathToFileURL(repositoryPath).href)}
    const [input, root] = process.argv.slice(1)
    const originalRename = fs.rename
    let injected = false
    fs.rename = async (source, destination) => {
      if (!injected && path.basename(destination) === 'b.json') {
        injected = true
        throw new Error('injected commit failure')
      }
      const result = await originalRename(source, destination)
      if (path.basename(destination) === '0.rollback') process.exit(74)
      return result
    }
    await applyWriteBack(input, root)
  `
  return spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', '--input-type=module', '-e', code, input, root],
    {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      timeout: 30000
    }
  )
}

const interruptAfterFirstPublish = (input, root) => {
  const code = `
    import fs from 'node:fs/promises'
    import path from 'node:path'
    import { applyWriteBack } from ${JSON.stringify(pathToFileURL(repositoryPath).href)}
    const [input, root] = process.argv.slice(1)
    const originalLink = fs.link
    let interrupted = false
    fs.link = async (source, destination) => {
      const result = await originalLink(source, destination)
      if (!interrupted && path.basename(destination) === 'a.json') {
        interrupted = true
        process.exit(73)
      }
      return result
    }
    await applyWriteBack(input, root)
  `
  return spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', '--input-type=module', '-e', code, input, root],
    {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      timeout: 30000
    }
  )
}

test('strict contract rejects unsafe paths, uppercase hashes, duplicate files, unknown fields and invalid text', () => {
  const valid = {
    schemaVersion: 1,
    product: 'universo-mmoomm',
    productVersion: '0.1.0',
    sourceRevision: 'a'.repeat(64),
    files: [{ file: 'packages/authoring/src/scene.json', baseSha256: 'b'.repeat(64), sha256: 'c'.repeat(64), text: '{}' }]
  }
  assert.equal(mmoommWriteBackBundleSchema.safeParse(valid).success, true)
  for (const file of [
    '../escape',
    '/absolute',
    'C:/escape',
    'a\\b',
    'a//b',
    './a',
    'a/../b',
    'CON',
    'a.',
    'a\u0000b',
    'packages/authoring/package.json',
    'packages/server-policy/src/roomPolicy.ts'
  ]) {
    assert.equal(mmoommWriteBackBundleSchema.safeParse({ ...valid, files: [{ ...valid.files[0], file }] }).success, false, file)
  }
  assert.equal(mmoommWriteBackBundleSchema.safeParse({ ...valid, files: [{ ...valid.files[0], sha256: 'A'.repeat(64) }] }).success, false)
  assert.equal(mmoommWriteBackBundleSchema.safeParse({ ...valid, files: [valid.files[0], valid.files[0]] }).success, false)
  assert.equal(
    mmoommWriteBackBundleSchema.safeParse({
      ...valid,
      files: [valid.files[0], { ...valid.files[0], file: 'packages/authoring/src/SCENE.json' }]
    }).success,
    false
  )
  assert.equal(mmoommWriteBackBundleSchema.safeParse({ ...valid, operations: [] }).success, false)
  assert.equal(mmoommWriteBackBundleSchema.safeParse({ ...valid, files: [{ ...valid.files[0], text: '\ud800' }] }).success, false)
})

test('write-back refuses code and package files outside the authoring source boundary', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const protectedFile = path.join(root, 'packages', 'server-policy', 'src', 'roomPolicy.ts')
  await fs.mkdir(path.dirname(protectedFile), { recursive: true })
  await fs.writeFile(protectedFile, 'export const policy = "protected"\n')

  for (const file of ['packages/server-policy/src/roomPolicy.ts', 'packages/authoring/package.json']) {
    const value = await bundleFor(root, [
      { file, baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('malicious replacement'), text: 'malicious replacement' }
    ])
    const staged = await stage(directory, root, value, `${path.basename(file)}.json`)
    expectFailure(staged.result, 'INVALID_BUNDLE')
    const input = await writeInput(directory, value, `apply-${path.basename(file)}.json`)
    expectFailure(runCli(['apply', '--input', input, '--root', root]), 'INVALID_BUNDLE')
  }

  assert.equal(await fs.readFile(protectedFile, 'utf8'), 'export const policy = "protected"\n')
})

test('successful stage/apply writes exact UTF-8, emits deterministic receipt and preserves file mode', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  await fs.chmod(scene, 0o640)
  const text = '{"name":"ММООММ","emoji":"🎮"}\n'
  const value = await bundleFor(root, [await entry('packages/authoring/src/scene.json', text)])
  const { result, out } = await stage(directory, root, value)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, `${JSON.stringify({ code: 'STAGED', sourceRevision: value.sourceRevision, files: 1 })}\n`)
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
  assert.deepEqual(JSON.parse(await fs.readFile(out, 'utf8')), value)

  const applied = runCli(['apply', '--input', out, '--root', root])
  assert.equal(applied.status, 0, applied.stderr)
  const receipt = JSON.parse(applied.stdout)
  assert.deepEqual(receipt, {
    schemaVersion: 1,
    product: 'universo-mmoomm',
    productVersion: '0.1.0',
    sourceRevision: value.sourceRevision,
    status: 'applied',
    files: [
      {
        file: 'packages/authoring/src/scene.json',
        status: 'updated',
        beforeSha256: value.files[0].baseSha256,
        afterSha256: value.files[0].sha256
      }
    ],
    changedPaths: ['packages/authoring/src/scene.json']
  })
  assert.equal(await fs.readFile(scene, 'utf8'), text)
  assert.equal((await fs.stat(scene)).mode & 0o777, 0o640)
  assert.deepEqual(
    (await fs.readdir(path.dirname(scene))).filter((name) => /\.(?:tmp|bak)$/u.test(name)),
    []
  )
})

test('missing file with zero base is created; nonzero base conflicts without output overwrite', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const file = 'packages/authoring/src/new-scene.json'
  const value = await bundleFor(root, [{ file, baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('{}\n'), text: '{}\n' }])
  const created = await stage(directory, root, value)
  assert.equal(created.result.status, 0, created.result.stderr)
  const applied = runCli(['apply', '--input', created.out, '--root', root])
  assert.equal(applied.status, 0, applied.stderr)
  assert.equal(JSON.parse(applied.stdout).files[0].status, 'created')
  assert.equal(await fs.readFile(path.join(root, file), 'utf8'), '{}\n')
  assert.equal((await fs.stat(path.join(root, file))).mode & 0o777, 0o666 & ~process.umask())

  await fs.rm(path.join(root, file))
  const conflicting = { ...value, files: [{ ...value.files[0], baseSha256: 'a'.repeat(64) }] }
  await fs.writeFile(created.out, 'sentinel')
  const failed = await stage(directory, root, conflicting)
  const error = expectFailure(failed.result, 'BASE_CONFLICT')
  assert.equal(error.conflicts[0].reason, 'missing_file_requires_zero_base_hash')
  assert.equal(await fs.readFile(created.out, 'utf8'), 'sentinel')
})

test('stage base conflict is structured, fail-closed and leaves every repository file unchanged', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const value = await bundleFor(root, [{ ...(await entry('packages/authoring/src/scene.json', 'new')), baseSha256: 'a'.repeat(64) }])
  await fs.writeFile(path.join(directory, 'write-back-staged.json'), 'sentinel')
  const { result } = await stage(directory, root, value)
  const error = expectFailure(result, 'BASE_CONFLICT')
  assert.deepEqual(error.conflicts, [
    {
      file: 'packages/authoring/src/scene.json',
      expectedBaseSha256: 'a'.repeat(64),
      actualBaseSha256: sha256('{"old":true}\n'),
      reason: 'base_hash_mismatch'
    }
  ])
  assert.equal(await fs.readFile(path.join(directory, 'write-back-staged.json'), 'utf8'), 'sentinel')
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
})

test('apply revalidates a stale staged base and preflights all files before writing any', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const second = path.join(root, 'packages', 'authoring', 'src', 'second.json')
  await fs.writeFile(second, 'second-old')
  const value = await bundleFor(root, [
    await entry('packages/authoring/src/scene.json', 'scene-new'),
    await entry('packages/authoring/src/second.json', 'second-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  await fs.writeFile(second, 'external-change')
  const result = runCli(['apply', '--input', staged.out, '--root', root])
  expectFailure(result, 'BASE_CONFLICT')
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
  assert.equal(await fs.readFile(second, 'utf8'), 'external-change')
})

test('traversal, absolute paths, symlink files and symlink parents fail closed', async (t) => {
  const { directory } = await fixture(t)
  const outside = path.join(directory, 'outside.txt')
  await fs.writeFile(outside, 'outside')
  for (const file of [
    '../outside.txt',
    '/tmp/escape.txt',
    'C:/escape.txt',
    'packages/authoring/src/link.json',
    'packages/authoring/src/link/escape.json'
  ]) {
    await t.test(file, async (t) => {
      const local = await fixture(t)
      rootForTest = local.root
      await fs.symlink(outside, path.join(local.root, 'packages', 'authoring', 'src', 'link.json'))
      await fs.symlink(directory, path.join(local.root, 'packages', 'authoring', 'src', 'link'))
      const value = await bundleFor(local.root, [{ file, baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('bad'), text: 'bad' }])
      const staged = await stage(local.directory, local.root, value)
      expectFailure(staged.result, file.includes('/') && !file.startsWith('packages/') ? 'INVALID_BUNDLE' : 'INVALID_TARGET')
      assert.equal(await fs.readFile(outside, 'utf8'), 'outside')
    })
  }
})

test('non-regular targets and missing parent directories are refused', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  await fs.mkdir(path.join(root, 'packages', 'authoring', 'src', 'directory.json'))
  for (const file of ['packages/authoring/src/directory.json', 'packages/authoring/src/missing/child.json']) {
    const value = await bundleFor(root, [{ file, baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('{}'), text: '{}' }])
    const staged = await stage(directory, root, value)
    expectFailure(staged.result, 'INVALID_TARGET')
  }
})

test('oversized UTF-8 text and mismatched target hashes fail validation', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const original = await entry('packages/authoring/src/scene.json', 'new')
  for (const value of [
    { ...original, text: 'é'.repeat(2.5 * 1024 * 1024 + 1) },
    { ...original, sha256: 'a'.repeat(64) }
  ]) {
    const staged = await stage(directory, root, await bundleFor(root, [value]))
    expectFailure(staged.result, 'INVALID_BUNDLE')
  }
})

test('tampered staged text is rejected before apply writes', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const staged = await stage(directory, root, await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'new')]))
  assert.equal(staged.result.status, 0, staged.result.stderr)
  const value = JSON.parse(await fs.readFile(staged.out, 'utf8'))
  value.files[0].text = 'tampered'
  await fs.writeFile(staged.out, JSON.stringify(value))
  expectFailure(runCli(['apply', '--input', staged.out, '--root', root]), 'INVALID_BUNDLE')
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
})

test('apply rejects an invalid resulting authoring manifest before creating a journal or writing', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const file = 'packages/authoring/projects/mmoomm-authoring/manifest.json'
  const manifestPath = path.join(root, file)
  const original = await fs.readFile(manifestPath, 'utf8')
  const manifest = JSON.parse(original)
  manifest.scripts[0].sha256 = 'f'.repeat(64)
  const text = `${JSON.stringify(manifest, null, 2)}\n`
  const staged = await stage(directory, root, await bundleFor(root, [await entry(file, text)]))
  assert.equal(staged.result.status, 0, staged.result.stderr)

  const error = expectFailure(runCli(['apply', '--input', staged.out, '--root', root]), 'INVALID_BUNDLE')
  assert.match(error.message, /complete authoring manifest.*Script hash mismatch/u)
  assert.equal(await fs.readFile(manifestPath, 'utf8'), original)
  await assert.rejects(fs.stat(path.join(root, '.mmoomm-write-back')), (failure) => failure.code === 'ENOENT')
})

test('apply regenerates a valid staged script and its complete project manifest together', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const projectRoot = 'packages/authoring/projects/mmoomm-authoring/'
  const scriptFile = `${projectRoot}scripts/flight-control.mjs`
  const manifestFile = `${projectRoot}manifest.json`
  const originalScript = await fs.readFile(path.join(root, scriptFile), 'utf8')
  const scriptText = `${originalScript}\n// staged authoring regeneration\n`
  const manifest = JSON.parse(await fs.readFile(path.join(root, manifestFile), 'utf8'))
  manifest.scripts.find((script) => script.file === 'scripts/flight-control.mjs').sha256 = sha256(scriptText)
  const updatedManifest = `${JSON.stringify(manifest, null, 2)}\n`
  const value = await bundleFor(root, [await entry(scriptFile, scriptText), await entry(manifestFile, updatedManifest)])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)

  const applied = runCli(['apply', '--input', staged.out, '--root', root])
  assert.equal(applied.status, 0, applied.stderr)
  assert.equal(JSON.parse(applied.stdout).status, 'applied')
  assert.equal(await fs.readFile(path.join(root, scriptFile), 'utf8'), scriptText)
  assert.equal(await fs.readFile(path.join(root, manifestFile), 'utf8'), updatedManifest)
})

test('atomic rollback restores earlier writes when a later publish fails', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const second = path.join(root, 'packages', 'authoring', 'src', 'second.json')
  const created = path.join(root, 'packages', 'authoring', 'src', 'new.json')
  await fs.writeFile(second, 'second-old')
  const value = await bundleFor(root, [
    { file: 'packages/authoring/src/new.json', baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('new-created'), text: 'new-created' },
    await entry('packages/authoring/src/scene.json', 'scene-new'),
    await entry('packages/authoring/src/second.json', 'second-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  const originalLink = fs.link
  const mock = t.mock.method(fs, 'link', async (source, destination) => {
    if (path.basename(source) === '2.new' && path.basename(destination) === 'second.json') throw new Error('injected publish failure')
    return originalLink(source, destination)
  })
  await assert.rejects(applyWriteBack(staged.out, root), (error) => error.code === 'WRITE_FAILED' && /rolled back/u.test(error.message))
  mock.mock.restore()
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
  assert.equal(await fs.readFile(second, 'utf8'), 'second-old')
  await assert.rejects(fs.readFile(created), (error) => error.code === 'ENOENT')
  assert.deepEqual(
    (await fs.readdir(path.dirname(scene))).filter((name) => /\.(?:tmp|bak)$/u.test(name)),
    []
  )
})

test('a conflict at the final per-file check rolls back an earlier commit', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const second = path.join(root, 'packages', 'authoring', 'src', 'second.json')
  await fs.writeFile(second, 'second-old')
  const value = await bundleFor(root, [
    await entry('packages/authoring/src/scene.json', 'scene-new'),
    await entry('packages/authoring/src/second.json', 'second-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  const originalLink = fs.link
  const mock = t.mock.method(fs, 'link', async (source, destination) => {
    await originalLink(source, destination)
    if (path.basename(destination) === 'scene.json') await fs.writeFile(second, 'concurrent-change')
  })
  await assert.rejects(applyWriteBack(staged.out, root), (error) => error.code === 'BASE_CONFLICT')
  mock.mock.restore()
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
  assert.equal(await fs.readFile(second, 'utf8'), 'concurrent-change')
})

test('a writer that races target quarantine is restored instead of clobbered', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const staged = await stage(directory, root, await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'scene-new')]))
  assert.equal(staged.result.status, 0, staged.stderr)
  const originalRename = fs.rename
  let injected = false
  const mock = t.mock.method(fs, 'rename', async (source, destination) => {
    if (!injected && path.basename(source) === 'scene.json' && path.basename(destination) === '0.rollback') {
      injected = true
      await fs.writeFile(scene, 'external-before-quarantine')
    }
    return originalRename(source, destination)
  })
  await assert.rejects(applyWriteBack(staged.out, root), (error) => error.code === 'BASE_CONFLICT')
  mock.mock.restore()
  assert.equal(injected, true)
  assert.equal(await fs.readFile(scene, 'utf8'), 'external-before-quarantine')
  await assert.rejects(fs.stat(journalPath(root)), (error) => error.code === 'ENOENT')
})

test('a racing creator is never overwritten by prepared write-back content', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const file = 'packages/authoring/src/racing-created.json'
  const target = path.join(root, file)
  const value = await bundleFor(root, [{ file, baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('prepared'), text: 'prepared' }])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.stderr)
  const originalLink = fs.link
  let injected = false
  const mock = t.mock.method(fs, 'link', async (source, destination) => {
    if (!injected && path.basename(source) === '0.new' && path.basename(destination) === path.basename(file)) {
      injected = true
      await fs.writeFile(target, 'external-created')
    }
    return originalLink(source, destination)
  })
  await assert.rejects(applyWriteBack(staged.out, root), (error) => error.code === 'BASE_CONFLICT')
  mock.mock.restore()
  assert.equal(injected, true)
  assert.equal(await fs.readFile(target, 'utf8'), 'external-created')
  await assert.rejects(fs.stat(journalPath(root)), (error) => error.code === 'ENOENT')
})

test('a second same-process apply observes the active root owner instead of recovering it as stale', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const staged = await stage(directory, root, await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'scene-new')]))
  assert.equal(staged.result.status, 0, staged.stderr)
  const originalLink = fs.link
  let release
  let entered
  const gate = new Promise((resolve) => {
    release = resolve
  })
  const publishStarted = new Promise((resolve) => {
    entered = resolve
  })
  const mock = t.mock.method(fs, 'link', async (source, destination) => {
    if (path.basename(source) === '0.new' && path.basename(destination) === 'scene.json') {
      entered()
      await gate
    }
    return originalLink(source, destination)
  })
  const first = applyWriteBack(staged.out, root)
  try {
    await publishStarted
    await assert.rejects(applyWriteBack(staged.out, root), (error) => error.code === 'WRITE_FAILED' && /still active/u.test(error.message))
  } finally {
    release()
    await first
    mock.mock.restore()
  }
  assert.equal(await fs.readFile(path.join(root, 'packages/authoring/src/scene.json'), 'utf8'), 'scene-new')
})

test('repeat apply conflicts rather than overwriting; an already-current bundle is a deterministic no-op', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const value = await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'new')])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  assert.equal(runCli(['apply', '--input', staged.out, '--root', root]).status, 0)
  expectFailure(runCli(['apply', '--input', staged.out, '--root', root]), 'BASE_CONFLICT')
  assert.equal(await fs.readFile(scene, 'utf8'), 'new')

  const current = { ...value, files: [{ ...value.files[0], baseSha256: value.files[0].sha256 }] }
  const noop = await stage(directory, root, current, 'noop.json')
  const result = runCli(['apply', '--input', noop.out, '--root', root])
  assert.equal(result.status, 0, result.stderr)
  const receipt = JSON.parse(result.stdout)
  assert.equal(receipt.status, 'noop')
  assert.deepEqual(receipt.changedPaths, [])
  assert.equal(receipt.files[0].status, 'unchanged')
})

test('invalid JSON and dangerous keys at any depth are rejected without output overwrite', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const out = path.join(directory, 'staged.json')
  for (const raw of [
    '{',
    '{"schemaVersion":1,"__proto__":{"polluted":true}}',
    '{"files":[{"constructor":{"prototype":{"polluted":true}}}]}',
    '{"metadata":{"prototype":{"polluted":true}}}'
  ]) {
    await fs.writeFile(out, 'sentinel')
    const input = await writeInput(directory, raw)
    const result = runCli(['stage', '--input', input, '--root', root, '--out', out])
    const error = expectFailure(result, 'INVALID_INPUT')
    assert.match(error.message, /invalid|dangerous/iu)
    assert.equal(await fs.readFile(out, 'utf8'), 'sentinel')
  }
  const invalidUtf8 = path.join(directory, 'invalid-utf8.json')
  await fs.writeFile(invalidUtf8, Buffer.from([0x7b, 0x22, 0x78, 0x22, 0x3a, 0x22, 0xff, 0x22, 0x7d]))
  await fs.writeFile(out, 'sentinel')
  expectFailure(runCli(['stage', '--input', invalidUtf8, '--root', root, '--out', out]), 'INVALID_INPUT')
  assert.equal(await fs.readFile(out, 'utf8'), 'sentinel')
  assert.equal({}.polluted, undefined)
})

test('input JSON and existing targets are bounded before full allocation', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const out = path.join(directory, 'staged.json')
  const oversizedInput = path.join(directory, 'oversized.json')
  await fs.writeFile(out, 'sentinel')
  await fs.writeFile(oversizedInput, '')
  await fs.truncate(oversizedInput, MAX_JSON_BYTES + 1)
  expectFailure(runCli(['stage', '--input', oversizedInput, '--root', root, '--out', out]), 'INVALID_INPUT')
  assert.equal(await fs.readFile(out, 'utf8'), 'sentinel')

  await fs.truncate(scene, MAX_TARGET_BYTES + 1)
  const value = await bundleFor(root, [
    { file: 'packages/authoring/src/scene.json', baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('new'), text: 'new' }
  ])
  const input = await writeInput(directory, value, 'bounded.json')
  expectFailure(runCli(['stage', '--input', input, '--root', root, '--out', out]), 'INVALID_TARGET')
  assert.equal(await fs.readFile(out, 'utf8'), 'sentinel')
})

test('rollback never deletes an externally replaced newly created file', async (t) => {
  const { directory, root, scene } = await fixture(t)
  rootForTest = root
  const created = path.join(root, 'packages', 'authoring', 'src', 'a-created.json')
  const value = await bundleFor(root, [
    { file: 'packages/authoring/src/a-created.json', baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('created'), text: 'created' },
    await entry('packages/authoring/src/scene.json', 'scene-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  const originalLink = fs.link
  const mock = t.mock.method(fs, 'link', async (source, destination) => {
    if (path.basename(destination) === 'a-created.json') {
      await originalLink(source, destination)
      await fs.writeFile(created, 'external-replacement')
      return
    }
    if (path.basename(source) === '1.new' && path.basename(destination) === 'scene.json') throw new Error('injected publish failure')
    return originalLink(source, destination)
  })
  await assert.rejects(applyWriteBack(staged.out, root), (error) => error.code === 'ROLLBACK_FAILED')
  mock.mock.restore()
  assert.equal(await fs.readFile(created, 'utf8'), 'external-replacement')
  assert.equal(await fs.readFile(scene, 'utf8'), '{"old":true}\n')
  assert.equal((await fs.stat(journalPath(root))).isFile(), true)
})

test('anchored publication cannot follow a concurrently symlinked ancestor', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const authoring = path.join(root, 'packages', 'authoring')
  const moved = path.join(root, 'packages', 'authoring-original')
  const outside = path.join(directory, 'outside')
  await fs.mkdir(outside)
  await fs.writeFile(path.join(outside, 'sentinel'), 'outside')
  const value = await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'anchored-new')])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  const originalRename = fs.rename
  const originalLink = fs.link
  let swapped = false
  const mock = t.mock.method(fs, 'link', async (source, destination) => {
    if (!swapped && path.basename(destination) === 'scene.json') {
      swapped = true
      await originalRename(authoring, moved)
      await fs.symlink(outside, authoring, 'dir')
    }
    return originalLink(source, destination)
  })
  const receipt = await applyWriteBack(staged.out, root)
  mock.mock.restore()
  assert.equal(receipt.status, 'applied')
  assert.equal(swapped, true)
  assert.equal(await fs.readFile(path.join(moved, 'src', 'scene.json'), 'utf8'), 'anchored-new')
  assert.deepEqual(await fs.readdir(outside), ['sentinel'])
  assert.equal(await fs.readFile(path.join(outside, 'sentinel'), 'utf8'), 'outside')
})

test('a crash after the first publication is recovered by rolling back the durable journal', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const first = path.join(root, 'packages', 'authoring', 'src', 'a.json')
  const second = path.join(root, 'packages', 'authoring', 'src', 'b.json')
  await fs.writeFile(first, 'a-old')
  await fs.writeFile(second, 'b-old')
  const value = await bundleFor(root, [
    await entry('packages/authoring/src/a.json', 'a-new'),
    await entry('packages/authoring/src/b.json', 'b-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)

  const interrupted = interruptAfterFirstPublish(staged.out, root)
  assert.equal(interrupted.status, 73, interrupted.stderr)
  assert.equal(await fs.readFile(first, 'utf8'), 'a-new')
  assert.equal(await fs.readFile(second, 'utf8'), 'b-old')
  assert.equal((await fs.stat(journalPath(root))).isFile(), true)

  const recovered = await recoverWriteBack(root)
  assert.deepEqual(recovered, { recovered: true, status: 'rollback' })
  assert.equal(await fs.readFile(first, 'utf8'), 'a-old')
  assert.equal(await fs.readFile(second, 'utf8'), 'b-old')
  await assert.rejects(fs.stat(journalPath(root)), (error) => error.code === 'ENOENT')

  const applied = runCli(['apply', '--input', staged.out, '--root', root])
  assert.equal(applied.status, 0, applied.stderr)
  assert.equal(await fs.readFile(first, 'utf8'), 'a-new')
  assert.equal(await fs.readFile(second, 'utf8'), 'b-new')
})

test('a crash during rollback recovers a quarantined file without losing its backup', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const first = path.join(root, 'packages', 'authoring', 'src', 'a.json')
  const second = path.join(root, 'packages', 'authoring', 'src', 'b.json')
  await fs.writeFile(first, 'a-old')
  await fs.writeFile(second, 'b-old')
  const value = await bundleFor(root, [
    await entry('packages/authoring/src/a.json', 'a-new'),
    await entry('packages/authoring/src/b.json', 'b-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)

  const interrupted = interruptDuringRollback(staged.out, root)
  assert.equal(interrupted.status, 74, interrupted.stderr)
  await assert.rejects(fs.stat(first), (error) => error.code === 'ENOENT')
  assert.equal(await fs.readFile(second, 'utf8'), 'b-old')
  assert.equal((await fs.stat(journalPath(root))).isFile(), true)

  const recovered = await recoverWriteBack(root)
  assert.deepEqual(recovered, { recovered: true, status: 'rollback' })
  assert.equal(await fs.readFile(first, 'utf8'), 'a-old')
  assert.equal(await fs.readFile(second, 'utf8'), 'b-old')
  await assert.rejects(fs.stat(journalPath(root)), (error) => error.code === 'ENOENT')
})

test('recovery preserves external changes and leaves the journal for explicit inspection', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const first = path.join(root, 'packages', 'authoring', 'src', 'a.json')
  const second = path.join(root, 'packages', 'authoring', 'src', 'b.json')
  await fs.writeFile(first, 'a-old')
  await fs.writeFile(second, 'b-old')
  const value = await bundleFor(root, [
    await entry('packages/authoring/src/a.json', 'a-new'),
    await entry('packages/authoring/src/b.json', 'b-new')
  ])
  const staged = await stage(directory, root, value)
  assert.equal(staged.result.status, 0, staged.result.stderr)
  assert.equal(interruptAfterFirstPublish(staged.out, root).status, 73)
  await fs.writeFile(first, 'external-change')

  await assert.rejects(recoverWriteBack(root), (error) => error.code === 'ROLLBACK_FAILED')
  assert.equal(await fs.readFile(first, 'utf8'), 'external-change')
  assert.equal(await fs.readFile(second, 'utf8'), 'b-old')
  assert.equal((await fs.stat(journalPath(root))).isFile(), true)
})

test('initial product-root opening cannot follow a concurrently swapped ancestor', async (t) => {
  const { directory, root } = await fixture(t)
  const outside = path.join(directory, 'outside')
  const outsideProduct = path.join(outside, 'product')
  const moved = path.join(directory, 'moved')
  await fs.mkdir(path.join(outsideProduct, '.mmoomm-write-back'), { recursive: true })
  await fs.writeFile(path.join(outsideProduct, 'package.json'), JSON.stringify({ name: '@teknokomo/mmoomm-playcanvas', version: '0.1.0' }))
  await fs.writeFile(path.join(outsideProduct, '.mmoomm-write-back', 'journal.json'), 'outside-journal')
  const originalOpen = fs.open
  const originalRename = fs.rename
  let swapped = false
  const mock = t.mock.method(fs, 'open', async (...args) => {
    if (
      !swapped &&
      typeof args[0] === 'string' &&
      args[0].startsWith('/proc/self/fd/') &&
      path.basename(args[0]) === path.basename(directory)
    ) {
      swapped = true
      await originalRename(directory, moved)
      await fs.symlink(outside, directory, 'dir')
    }
    return originalOpen(...args)
  })
  await assert.rejects(recoverWriteBack(root), (error) => error.code === 'INVALID_INPUT')
  mock.mock.restore()
  assert.equal(swapped, true)
  assert.equal(await fs.readFile(path.join(outsideProduct, '.mmoomm-write-back', 'journal.json'), 'utf8'), 'outside-journal')
})

test('anchored I/O fails closed when the platform cannot provide procfs directory handles', async (t) => {
  const { root } = await fixture(t)
  const code = `
    Object.defineProperty(process, 'platform', { value: 'darwin' })
    const { recoverWriteBack } = await import(${JSON.stringify(pathToFileURL(repositoryPath).href)})
    try {
      await recoverWriteBack(process.argv[1])
    } catch (error) {
      process.stderr.write(JSON.stringify({ code: error.code, message: error.message }))
      process.exitCode = 1
    }
  `
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', code, root], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024,
    timeout: 30000
  })
  assert.equal(result.status, 1, result.stderr)
  const error = JSON.parse(result.stderr)
  assert.equal(error.code, 'INVALID_INPUT')
  assert.match(error.message, /Linux with procfs/u)
  await assert.rejects(fs.stat(path.join(root, '.mmoomm-write-back')), (error) => error.code === 'ENOENT')
})

test('write-back state directories with group or other access fail closed', async (t) => {
  const { root } = await fixture(t)
  const state = path.join(root, '.mmoomm-write-back')
  await fs.mkdir(state)
  await fs.chmod(state, 0o777)
  await assert.rejects(recoverWriteBack(root), (error) => error.code === 'WRITE_FAILED' && /group or other access/u.test(error.message))
  assert.equal((await fs.stat(state)).mode & 0o777, 0o777)
})

test('manifest symlinks, reserved state paths and no-op applies fail closed or write nothing', async (t) => {
  const { directory, root } = await fixture(t)
  rootForTest = root
  const outsideManifest = path.join(directory, 'package.json')
  await fs.writeFile(outsideManifest, JSON.stringify({ name: '@teknokomo/mmoomm-playcanvas', version: '0.1.0' }))
  await fs.rm(path.join(root, 'package.json'))
  await fs.symlink(outsideManifest, path.join(root, 'package.json'))
  const valid = await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'new')])
  expectFailure((await stage(directory, root, valid)).result, 'INVALID_INPUT')
  await fs.rm(path.join(root, 'package.json'))
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: '@teknokomo/mmoomm-playcanvas', version: '0.1.0' }))

  const reserved = await bundleFor(root, [
    { file: '.mmoomm-write-back/journal.json', baseSha256: MMOOMM_EMPTY_SHA256, sha256: sha256('{}'), text: '{}' }
  ])
  expectFailure((await stage(directory, root, reserved, 'reserved.json')).result, 'INVALID_BUNDLE')

  const current = {
    ...valid,
    files: [{ ...valid.files[0], text: '{"old":true}\n', sha256: sha256('{"old":true}\n') }]
  }
  const noop = await stage(directory, root, current, 'noop.json')
  assert.equal(noop.result.status, 0, noop.result.stderr)
  assert.equal(runCli(['apply', '--input', noop.out, '--root', root]).status, 0)
  await assert.rejects(fs.stat(path.join(root, '.mmoomm-write-back')), (error) => error.code === 'ENOENT')
})

test('root package exposes the separate CLI, contract export, packed files and focused test script', async () => {
  const manifest = JSON.parse(await fs.readFile(path.join(repoRoot, 'package.json'), 'utf8'))
  assert.equal(manifest.bin['mmoomm-bundle'], './tools/write-back/write-back-cli.mjs')
  assert.equal(manifest.bin['mmoomm-generator'], './tools/bundle/generator-cli.mjs')
  assert.notEqual((await fs.stat(cliPath)).mode & 0o111, 0)
  assert.equal(manifest.exports['./authoring/write-back'].import.default, './packages/contracts/dist/esm/authoring/write-back.js')
  assert.equal(manifest.exports['./authoring/write-back'].require.default, './packages/contracts/dist/cjs/authoring/write-back.js')
  assert.ok(manifest.files.includes('tools/write-back'))
  assert.equal(
    manifest.scripts['test:write-back'],
    'node tools/bundle/build-cli.mjs && node --disable-warning=ExperimentalWarning --experimental-strip-types --test tools/write-back/*.test.mjs'
  )
  assert.equal(manifest.dependencies.zod, '4.6.7')
  assert.equal(manifest.dependencies.playcanvas, '2.21.4')
  assert.equal(manifest.dependencies['@colyseus/schema'], '4.0.31')
  assert.equal(manifest.peerDependencies['@colyseus/sdk'], '0.17.43')
  assert.equal(manifest.peerDependenciesMeta['@colyseus/sdk'].optional, true)
})

test('CLI validates arguments and product identity/version', async (t) => {
  const { directory, root } = await fixture(t)
  for (const args of [[], ['unknown'], ['stage'], ['apply', '--input', 'x'], ['apply', '--input', 'x', '--root', root, '--out', 'y']]) {
    expectFailure(runCli(args), 'INVALID_INPUT')
  }
  assert.match(runCli(['--help']).stdout, /Usage: mmoomm-bundle stage/u)
  rootForTest = root
  const wrongVersion = { ...(await bundleFor(root, [await entry('packages/authoring/src/scene.json', 'new')])), productVersion: '9.9.9' }
  const staged = await stage(directory, root, wrongVersion)
  expectFailure(staged.result, 'INVALID_BUNDLE')
})
