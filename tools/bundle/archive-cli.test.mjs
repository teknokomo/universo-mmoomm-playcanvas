import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createMmoommBundleArchive } from './archive.mjs'

const productRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const cliPath = path.join(productRoot, 'tools', 'bundle', 'archive-cli.mjs')
const generatorPath = path.join(productRoot, 'tools', 'bundle', 'generator-cli.mjs')

const runCli = (args) =>
  spawnSync(process.execPath, [cliPath, ...args], { cwd: productRoot, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })

const withTemporaryDirectory = async (callback) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-archive-cli-'))
  try {
    await callback(directory)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

test('archive CLI packs, validates and unpacks the exact deterministic bundle bytes', async () => {
  await withTemporaryDirectory(async (directory) => {
    const bundle = execFileSync(process.execPath, [generatorPath, '--bundle-only', '--root', productRoot], {
      cwd: productRoot,
      maxBuffer: 32 * 1024 * 1024
    })
    const input = path.join(directory, 'bundle.json')
    const archive = path.join(directory, 'bundle.zip')
    const output = path.join(directory, 'roundtrip.json')
    await writeFile(input, bundle)
    const packed = runCli(['pack', '--input', input, '--out', archive])
    assert.equal(packed.status, 0, packed.stderr)
    assert.deepEqual(await readFile(archive), createMmoommBundleArchive(bundle))
    const validated = runCli(['validate', '--input', archive])
    assert.equal(validated.status, 0, validated.stderr)
    assert.equal(JSON.parse(validated.stdout).kind, 'authoring-bundle')
    const unpacked = runCli(['unpack', '--input', archive, '--out', output])
    assert.equal(unpacked.status, 0, unpacked.stderr)
    assert.deepEqual(await readFile(output), bundle)
  })
})

test('archive CLI never overwrites an existing output and leaves no temporary files', async () => {
  await withTemporaryDirectory(async (directory) => {
    const input = path.join(directory, 'bundle.json')
    const archive = path.join(directory, 'bundle.zip')
    const bundle = execFileSync(process.execPath, [generatorPath, '--bundle-only', '--root', productRoot], {
      cwd: productRoot,
      maxBuffer: 32 * 1024 * 1024
    })
    await writeFile(input, bundle)
    const first = runCli(['pack', '--input', input, '--out', archive])
    assert.equal(first.status, 0, first.stderr)
    const before = await readFile(archive)
    const second = runCli(['pack', '--input', input, '--out', archive])
    assert.notEqual(second.status, 0)
    assert.match(second.stderr, /EEXIST/u)
    assert.deepEqual(await readFile(archive), before)
    const files = await import('node:fs/promises').then((fs) => fs.readdir(directory))
    assert.deepEqual(files.sort(), ['bundle.json', 'bundle.zip'])
  })
})

test('archive CLI fails closed on invalid JSON and corrupt archives without output', async () => {
  await withTemporaryDirectory(async (directory) => {
    const invalidJson = path.join(directory, 'invalid.json')
    const invalidArchive = path.join(directory, 'invalid.zip')
    await writeFile(invalidJson, '{not-json')
    const packed = runCli(['pack', '--input', invalidJson, '--out', invalidArchive])
    assert.notEqual(packed.status, 0)
    await assert.rejects(readFile(invalidArchive), { code: 'ENOENT' })

    const corruptArchive = path.join(directory, 'corrupt.zip')
    const output = path.join(directory, 'output.json')
    const bytes = createMmoommBundleArchive(Buffer.from('{}'))
    bytes[30 + Buffer.byteLength('bundle.json')] ^= 0xff
    await writeFile(corruptArchive, bytes)
    const unpacked = runCli(['unpack', '--input', corruptArchive, '--out', output])
    assert.notEqual(unpacked.status, 0)
    assert.match(unpacked.stderr, /CRC-32/u)
    await assert.rejects(readFile(output), { code: 'ENOENT' })
  })
})

test('archive CLI prints help for both conventional help flags', () => {
  for (const argument of ['--help', '-h']) {
    const result = runCli([argument])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Usage: mmoomm-bundle-archive pack/u)
  }
})

test('archive CLI entrypoint runs when invoked through an npm-style symlink', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const linkedCli = path.join(directory, 'mmoomm-bundle-archive')
    await symlink(cliPath, linkedCli)
    const result = spawnSync(linkedCli, ['--help'], { cwd: directory, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Usage: mmoomm-bundle-archive pack/u)
  })
})
