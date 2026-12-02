import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { execFileSync } from 'node:child_process'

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

const addEsmExtensions = async (directory, extensions) => {
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    const source = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      await addEsmExtensions(source, extensions)
      continue
    }
    if (!extensions.some((extension) => entry.name.endsWith(extension))) continue
    const input = await readFile(source, 'utf8')
    const resolveSpecifier = (specifier) => {
      if (/\.(?:js|mjs|json|node)$/u.test(specifier)) return specifier
      const candidates = extensions.map((extension) => ({ extension, path: `${absolutePath(source, specifier)}${extension}` }))
      for (const candidate of candidates) {
        if (existsSync(candidate.path)) return `${specifier}${candidate.extension}`
      }
      for (const extension of extensions) {
        if (existsSync(path.join(absolutePath(source, specifier), `index${extension}`))) {
          return `${specifier}/index${extension}`
        }
      }
      return `${specifier}.js`
    }
    const output = input
      .replace(/(from\s*['"])(\.{1,2}\/[^'"]+)(['"])/gu, (_match, prefix, specifier, suffix) => {
        return `${prefix}${resolveSpecifier(specifier)}${suffix}`
      })
      .replace(/(import\s*\(\s*['"])(\.{1,2}\/[^'"]+)(['"])/gu, (_match, prefix, specifier, suffix) => {
        return `${prefix}${resolveSpecifier(specifier)}${suffix}`
      })
    if (output !== input) await writeFile(source, output)
  }
}

const absolutePath = (source, specifier) => path.resolve(path.dirname(source), specifier)

await copyCtsDeclarations(path.join(distRoot, 'cjs'))
await addEsmExtensions(path.join(distRoot, 'esm'), ['.js'])
await addEsmExtensions(path.join(distRoot, 'esm'), ['.d.ts'])
