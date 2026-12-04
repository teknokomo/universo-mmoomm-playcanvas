import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { BROWSER_ADAPTER_ABI_VERSION, PLAYCANVAS_HOST_CONTRACT_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(packageRoot, 'src', 'browser.ts')
const bridgePath = path.join(packageRoot, 'src', 'browser', 'dependencies.ts')
const outputPath = path.join(packageRoot, 'dist', 'browser', 'adapter.js')
const integrityPath = path.join(packageRoot, 'dist', 'browser', 'artifact-integrity.json')
const virtualNamespace = 'mmoomm-browser-runtime'

execFileSync('pnpm', ['exec', 'tsc', '--noEmit', '-p', 'tsconfig.browser.json'], {
  cwd: packageRoot,
  stdio: 'inherit'
})

const browserDependencyPlugin = {
  name: 'mmoomm-browser-host-dependencies',
  setup(buildApi) {
    buildApi.onResolve({ filter: /^playcanvas$/ }, () => ({ path: 'playcanvas', namespace: virtualNamespace }))
    buildApi.onLoad({ filter: /^playcanvas$/, namespace: virtualNamespace }, () => ({
      loader: 'js',
      resolveDir: packageRoot,
      contents: `
        import { getBrowserEngineNamespace } from ${JSON.stringify(bridgePath)}
        const engineValue = (name) => {
          const value = getBrowserEngineNamespace()[name]
          if (typeof value !== 'function') throw new TypeError('The host PlayCanvas namespace is missing ' + name)
          return value
        }
        const constructor = (name) => new Proxy(function () {}, {
          construct(_target, args) { return Reflect.construct(engineValue(name), args) }
        })
        export const Color = constructor('Color')
        export const Entity = constructor('Entity')
        export const StandardMaterial = constructor('StandardMaterial')
        export const SphereGeometry = constructor('SphereGeometry')
        export const MeshInstance = constructor('MeshInstance')
        export const Vec3 = constructor('Vec3')
        export let BLEND_ADDITIVE = 1
        export let BLEND_NORMAL = 2
        export const setHostEngineNamespace = (engine) => {
          BLEND_ADDITIVE = engine.BLEND_ADDITIVE
          BLEND_NORMAL = engine.BLEND_NORMAL
        }
        export const Mesh = new Proxy({}, {
          get(_target, property) {
            const mesh = getBrowserEngineNamespace().Mesh
            const value = mesh?.[property]
            return typeof value === 'function' ? value.bind(mesh) : value
          }
        })
      `
    }))

    buildApi.onResolve({ filter: /^@colyseus\/sdk$/ }, () => ({ path: 'colyseus-sdk', namespace: virtualNamespace }))
    buildApi.onLoad({ filter: /^colyseus-sdk$/, namespace: virtualNamespace }, () => ({
      loader: 'js',
      resolveDir: packageRoot,
      contents: `
        import { getBrowserColyseusCapabilities } from ${JSON.stringify(bridgePath)}
        const createHostClient = (endpoint, options) => {
          const capabilities = getBrowserColyseusCapabilities()
          if (typeof capabilities.Client === 'function') return Reflect.construct(capabilities.Client, [endpoint, options])
          if (typeof capabilities.createClient === 'function') return capabilities.createClient(endpoint, options)
          throw new Error('The host did not provide a Colyseus Client capability')
        }
        export class Client {
          constructor(endpoint, options) { return createHostClient(endpoint, options) }
        }
      `
    }))

    buildApi.onResolve({ filter: /^@teknokomo\/platformo-react-contracts\/playcanvas\/host$/ }, () => ({
      path: 'playcanvas-host-contract',
      namespace: virtualNamespace
    }))
    buildApi.onLoad({ filter: /^playcanvas-host-contract$/, namespace: virtualNamespace }, () => ({
      loader: 'js',
      contents: [
        `export const BROWSER_ADAPTER_ABI_VERSION = ${JSON.stringify(BROWSER_ADAPTER_ABI_VERSION)}`,
        `export const PLAYCANVAS_HOST_CONTRACT_VERSION = ${JSON.stringify(PLAYCANVAS_HOST_CONTRACT_VERSION)}`
      ].join('\n')
    }))
  }
}

const result = await build({
  entryPoints: [sourcePath],
  outfile: outputPath,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  write: false,
  metafile: true,
  plugins: [browserDependencyPlugin]
})

const bundledOutput = result.outputFiles.find((file) => path.resolve(file.path) === outputPath)
if (!bundledOutput) throw new Error('Browser adapter bundle output was not produced')
const externalImports = result.metafile.outputs[path.relative(packageRoot, outputPath).split(path.sep).join('/')].imports.filter(
  (entry) => entry.external
)
if (externalImports.length > 0) {
  throw new Error(
    `Browser adapter must be self-contained; external imports remain: ${externalImports.map((entry) => entry.path).join(', ')}`
  )
}

const artifactHash = createHash('sha256').update(bundledOutput.text, 'utf8').digest('hex')
await mkdir(path.dirname(outputPath), { recursive: true })
await writeFile(outputPath, bundledOutput.text, 'utf8')
await writeFile(integrityPath, `${JSON.stringify({ artifactHash }, null, 2)}\n`, 'utf8')
