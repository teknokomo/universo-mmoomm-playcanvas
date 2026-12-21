import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { addEsmExtensions } from './build-package-esm-extensions.mjs'

test('writes resolvable ESM specifiers for explicit and extensionless declaration imports', async (t) => {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-package-types-'))
  t.after(() => rm(temporaryRoot, { recursive: true, force: true }))

  const declarationsDirectory = path.join(temporaryRoot, 'esm')
  await mkdir(declarationsDirectory)
  await mkdir(path.join(declarationsDirectory, 'nested'))
  await writeFile(
    path.join(declarationsDirectory, 'index.d.ts'),
    "import type { ExplicitType } from './explicit.d.ts'\nimport type { ImplicitType } from './implicit'\n"
  )
  await writeFile(path.join(declarationsDirectory, 'explicit.d.ts'), 'export type ExplicitType = string\n')
  await writeFile(path.join(declarationsDirectory, 'implicit.d.ts'), 'export type ImplicitType = number\n')
  await writeFile(path.join(declarationsDirectory, 'nested', 'index.d.ts'), "export type { ExplicitType } from '../explicit.d.ts'\n")

  await addEsmExtensions(declarationsDirectory, ['.d.ts'], '.js')

  assert.equal(
    await readFile(path.join(declarationsDirectory, 'index.d.ts'), 'utf8'),
    "import type { ExplicitType } from './explicit.js'\nimport type { ImplicitType } from './implicit.js'\n"
  )
  assert.equal(
    await readFile(path.join(declarationsDirectory, 'nested', 'index.d.ts'), 'utf8'),
    "export type { ExplicitType } from '../explicit.js'\n"
  )
})
