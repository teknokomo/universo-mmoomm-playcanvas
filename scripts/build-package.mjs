import { cp, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { execFileSync } from 'node:child_process'
import { addEsmExtensions } from './build-package-esm-extensions.mjs'

const packageRoot = process.cwd()
const distRoot = path.join(packageRoot, 'dist')

await rm(distRoot, { recursive: true, force: true })
execFileSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.esm.json'], {
  cwd: packageRoot,
  stdio: 'inherit'
})
execFileSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.cjs.json'], {
  cwd: packageRoot,
  stdio: 'inherit'
})

await writeFile(path.join(distRoot, 'esm', 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`)
await writeFile(path.join(distRoot, 'cjs', 'package.json'), `${JSON.stringify({ type: 'commonjs' }, null, 2)}\n`)

const copyCtsDeclarations = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    const source = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      await copyCtsDeclarations(source)
      continue
    }
    if (entry.name.endsWith('.d.ts')) {
      await cp(source, source.replace(/\.d\.ts$/u, '.d.cts'))
    }
  }
}

await copyCtsDeclarations(path.join(distRoot, 'cjs'))
await addEsmExtensions(path.join(distRoot, 'esm'), ['.js'], '.js')
await addEsmExtensions(path.join(distRoot, 'esm'), ['.d.ts'], '.js')
