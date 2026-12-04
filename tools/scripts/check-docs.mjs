import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const walk = async (directory, root = directory) => {
  const entries = await fs.readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(absolute, root)))
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(path.relative(root, absolute).split(path.sep).join('/'))
  }
  return files.sort()
}

const headings = (content) =>
  content
    .split('\n')
    .filter((line) => /^#{1,6}\s+/u.test(line))
    .map((line) => line.match(/^#{1,6}/u)?.[0].length)

const links = (content) =>
  [...content.matchAll(/\[[^\]]*\]\(([^)]+)\)/gu)]
    .map((match) => match[1]?.trim())
    .filter((target) => target && !/^(?:https?:|mailto:|#)/iu.test(target))
    .map((target) => target.split('#')[0])

const exists = async (candidate) => {
  try {
    await fs.stat(candidate)
    return true
  } catch {
    return false
  }
}

export const checkProductDocs = async (root = repoRoot) => {
  const errors = []
  const locales = {}
  for (const locale of ['en', 'ru']) {
    const directory = path.join(root, 'docs', locale)
    locales[locale] = await walk(directory)
    if (!locales[locale].includes('SUMMARY.md')) errors.push(`docs/${locale}/SUMMARY.md is missing`)
  }
  const onlyEnglish = locales.en.filter((file) => !locales.ru.includes(file))
  const onlyRussian = locales.ru.filter((file) => !locales.en.includes(file))
  if (onlyEnglish.length) errors.push(`English-only docs: ${onlyEnglish.join(', ')}`)
  if (onlyRussian.length) errors.push(`Russian-only docs: ${onlyRussian.join(', ')}`)

  for (const file of locales.en.filter((entry) => locales.ru.includes(entry))) {
    const [english, russian] = await Promise.all([
      fs.readFile(path.join(root, 'docs', 'en', file), 'utf8'),
      fs.readFile(path.join(root, 'docs', 'ru', file), 'utf8')
    ])
    if (JSON.stringify(headings(english)) !== JSON.stringify(headings(russian))) {
      errors.push(`docs/en/${file} and docs/ru/${file} have different heading structures`)
    }
  }

  for (const locale of ['en', 'ru']) {
    for (const file of locales[locale]) {
      const absolute = path.join(root, 'docs', locale, file)
      const content = await fs.readFile(absolute, 'utf8')
      if (/\/(?:home|Users)\/[^\s)`]+|[A-Za-z]:\\[^\s)`]+/u.test(content)) {
        errors.push(`docs/${locale}/${file} contains an absolute developer path`)
      }
      if (/\bTBD_CONTRACT_PACKAGE\b/u.test(content)) errors.push(`docs/${locale}/${file} contains an unresolved package placeholder`)
      for (const target of links(content)) {
        const decoded = decodeURIComponent(target)
        const candidate = path.resolve(path.dirname(absolute), decoded)
        const relative = path.relative(root, candidate)
        if (relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative)) {
          errors.push(`docs/${locale}/${file} links outside the repository: ${target}`)
        } else if (!(await exists(candidate))) {
          errors.push(`docs/${locale}/${file} has a broken local link: ${target}`)
        }
      }
    }
  }
  return errors
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const errors = await checkProductDocs()
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  } else {
    console.log('Product documentation parity, links and path policy passed')
  }
}
