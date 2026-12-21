import { existsSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export const addEsmExtensions = async (directory, extensions, moduleExtension) => {
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    const source = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      await addEsmExtensions(source, extensions, moduleExtension)
      continue
    }
    if (!extensions.some((extension) => entry.name.endsWith(extension))) continue
    const input = await readFile(source, 'utf8')
    const resolveSpecifier = (specifier) => {
      if (/\.(?:js|mjs|json|node)$/u.test(specifier)) return specifier
      const explicitExtension = extensions.find((extension) => specifier.endsWith(extension))
      if (explicitExtension && existsSync(absolutePath(source, specifier))) {
        return `${specifier.slice(0, -explicitExtension.length)}${moduleExtension}`
      }
      const candidates = extensions.map((extension) => ({ extension, path: `${absolutePath(source, specifier)}${extension}` }))
      for (const candidate of candidates) {
        if (existsSync(candidate.path)) return `${specifier}${moduleExtension}`
      }
      for (const extension of extensions) {
        if (existsSync(path.join(absolutePath(source, specifier), `index${extension}`))) {
          return `${specifier}/index${moduleExtension}`
        }
      }
      return `${specifier}${moduleExtension}`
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
