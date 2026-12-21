import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { mergeWorkspaceDependencyEdges } from './sbomWorkspaceDependencies.mjs'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const packagesRoot = join(repositoryRoot, 'packages')
const outputPath = join(repositoryRoot, 'sbom.cdx.json')
const temporaryDirectory = mkdtempSync(join(tmpdir(), 'mmoomm-sbom-'))

const runPnpmSbom = (args) => {
  execFileSync('pnpm', ['sbom', '--sbom-format', 'cyclonedx', ...args], {
    cwd: repositoryRoot,
    stdio: 'ignore'
  })
}

try {
  runPnpmSbom(['--out', outputPath])
  const rootSbom = JSON.parse(readFileSync(outputPath, 'utf8'))
  const workspacePackages = readdirSync(packagesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const manifestPath = join(packagesRoot, entry.name, 'package.json')
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
        return typeof manifest.name === 'string' ? manifest.name : null
      } catch {
        return null
      }
    })
    .filter((name) => name !== null)
    .sort()

  const workspaceSboms = workspacePackages.map((name, index) => {
    const workspacePath = join(temporaryDirectory, `${index}.cdx.json`)
    runPnpmSbom(['--filter', name, '--out', workspacePath])
    return JSON.parse(readFileSync(workspacePath, 'utf8'))
  })

  mergeWorkspaceDependencyEdges(rootSbom, workspaceSboms)
  writeFileSync(outputPath, `${JSON.stringify(rootSbom, null, 2)}\n`)
  process.stdout.write(`Generated CycloneDX SBOM with dependency edges for ${workspaceSboms.length} workspace packages.\n`)
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true })
}
