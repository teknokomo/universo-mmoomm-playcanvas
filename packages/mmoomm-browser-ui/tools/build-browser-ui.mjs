import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { build } from 'esbuild'
import { PLAYCANVAS_HOST_CONTRACT_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(packageRoot, 'src', 'index.ts')
const outputPath = path.join(packageRoot, 'dist', 'browser-ui.mjs')
const integrityPath = path.join(packageRoot, 'dist', 'browser-ui.integrity.json')
const findPcuiPackageRoot = async () => {
  let current = path.dirname(fileURLToPath(import.meta.resolve('@playcanvas/pcui')))
  for (;;) {
    const manifestPath = path.join(current, 'package.json')
    try {
      const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
      if (manifest.name === '@playcanvas/pcui') {
        if (manifest.version !== '6.1.4') throw new Error('Expected @playcanvas/pcui@6.1.4.')
        return current
      }
    } catch (error) {
      if (error instanceof SyntaxError) throw error
    }
    const parent = path.dirname(current)
    if (parent === current) throw new Error('Unable to locate the installed @playcanvas/pcui package.')
    current = parent
  }
}

const readPcuiStyles = async () => {
  const pcuiRoot = await findPcuiPackageRoot()
  const moduleText = await readFile(path.join(pcuiRoot, 'styles', 'dist', 'index.mjs'), 'utf8')
  const styleCall = moduleText.match(/insertStyle\(("(?:\\.|[^"\\])*")\);/)
  if (!styleCall) throw new Error('Unable to read the PCUI 6.1.4 stylesheet payload.')
  return JSON.parse(styleCall[1])
}

execFileSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.build.json'], { cwd: packageRoot, stdio: 'inherit' })

const pcuiStyles = await readPcuiStyles()
const browserUiStyles = await readFile(path.join(packageRoot, 'src', 'browser-ui.css'), 'utf8')
const result = await build({
  entryPoints: [sourcePath],
  outfile: outputPath,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  metafile: true,
  define: {
    __MMOOMM_PCUI_CSS__: JSON.stringify(pcuiStyles),
    __MMOOMM_BROWSER_UI_CSS__: JSON.stringify(browserUiStyles)
  }
})

const output = Object.values(result.metafile.outputs).find(
  (entry) => entry.entryPoint && path.resolve(packageRoot, entry.entryPoint) === sourcePath
)
if (!output) throw new Error('The browser UI build did not emit its configured entry point.')
if (output.imports.some((entry) => entry.external)) {
  throw new Error('The browser UI artifact must not require external runtime imports.')
}
if (Object.keys(result.metafile.inputs).some((input) => /(?:^|\/)(?:react|react-dom)(?:\/|$)/.test(input))) {
  throw new Error('The browser UI artifact must not bundle React or ReactDOM.')
}

const artifact = await readFile(outputPath)
const sha256 = createHash('sha256').update(artifact).digest('hex')
const packageManifest = JSON.parse(await readFile(path.join(packageRoot, 'package.json'), 'utf8'))
const descriptor = {
  artifactType: 'mmoomm-browser-ui',
  browserUiAbiVersion: 1,
  productId: 'universo-mmoomm',
  productVersion: packageManifest.version,
  hostContractVersion: PLAYCANVAS_HOST_CONTRACT_VERSION,
  moduleFormat: 'esm'
}
const bundledModule = await import(`${pathToFileURL(outputPath).href}?descriptor-check=${sha256}`)
if (JSON.stringify(bundledModule.descriptor) !== JSON.stringify(descriptor)) {
  throw new Error('The browser UI descriptor in the bundle does not match its release identity.')
}

await mkdir(path.dirname(integrityPath), { recursive: true })
await writeFile(integrityPath, JSON.stringify({ artifact: 'browser-ui.mjs', algorithm: 'sha256', sha256, descriptor }, null, 2) + '\n')

process.stdout.write(JSON.stringify({ artifact: path.relative(packageRoot, outputPath), bytes: artifact.byteLength, sha256 }) + '\n')
