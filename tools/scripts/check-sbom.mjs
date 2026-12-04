import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { assertSbomContentMatches } from './sbomCanonical.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const current = JSON.parse(await readFile(path.join(repoRoot, 'sbom.cdx.json'), 'utf8'))
const committed = JSON.parse(
  execFileSync('git', ['show', 'HEAD:sbom.cdx.json'], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024
  })
)
const comparison = assertSbomContentMatches(current, committed)
console.log(`SBOM canonical content matches HEAD (SHA-256 ${comparison.currentDigest})`)
