import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { checkProductDocs } from './check-docs.mjs'

const createDocs = async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-docs-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const locale of ['en', 'ru']) {
    const directory = path.join(root, 'docs', locale, 'guides')
    await mkdir(directory, { recursive: true })
    await writeFile(path.join(root, 'docs', locale, 'SUMMARY.md'), `# Summary\n\n- [Setup](guides/setup.md)\n`)
    await writeFile(path.join(directory, 'setup.md'), `# Setup\n\n## Ownership\n\n[Summary](../SUMMARY.md)\n`)
  }
  return root
}

test('accepts matched EN/RU docs with valid local links', async (t) => {
  const root = await createDocs(t)
  assert.deepEqual(await checkProductDocs(root), [])
})

test('rejects locale drift, heading mismatch, broken links and absolute paths', async (t) => {
  const root = await createDocs(t)
  await writeFile(path.join(root, 'docs', 'en', 'guides', 'extra.md'), '# Extra\n')
  await writeFile(path.join(root, 'docs', 'ru', 'guides', 'setup.md'), '# Setup\n\n[Missing](missing.md)\n\n/home/example/private\n')
  const errors = await checkProductDocs(root)
  assert.equal(
    errors.some((entry) => entry.includes('English-only docs')),
    true
  )
  assert.equal(
    errors.some((entry) => entry.includes('different heading structures')),
    true
  )
  assert.equal(
    errors.some((entry) => entry.includes('broken local link')),
    true
  )
  assert.equal(
    errors.some((entry) => entry.includes('absolute developer path')),
    true
  )
})
