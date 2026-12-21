#!/usr/bin/env node
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
const packageName = '@teknokomo/mmoomm-playcanvas'
const expectedNodeVersion = 'v22.12.0'
const hash = (value) => createHash('sha256').update(value).digest('hex')

const run = (command, args, cwd, env = process.env) => {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed (${result.status ?? result.error?.message}):\n${result.stdout}\n${result.stderr}`)
  }
  return result
}

const collectDependencyVersions = (node, name, versions = []) => {
  if (!node || typeof node !== 'object') return versions
  if (Array.isArray(node)) {
    for (const dependency of node) collectDependencyVersions(dependency, name, versions)
    return versions
  }
  if (node.name === name && typeof node.version === 'string') versions.push(node.version)
  for (const [dependencyName, dependency] of Object.entries(node.dependencies ?? {})) {
    if (dependencyName === name && typeof dependency?.version === 'string') versions.push(dependency.version)
    collectDependencyVersions(dependency, name, versions)
  }
  return versions
}

const main = async () => {
  assert.equal(process.version, expectedNodeVersion, `Run this acceptance script with Node ${expectedNodeVersion}`)
  assert.equal(process.platform, 'linux', 'Write-back acceptance requires Linux procfs anchored I/O')

  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), 'mmoomm-packed-consumer-'))
  try {
    const packDirectory = path.join(temporaryRoot, 'pack')
    const contractsPackDirectory = path.join(temporaryRoot, 'contracts-pack')
    const consumerRoot = path.join(temporaryRoot, 'consumer')
    const productRoot = path.join(temporaryRoot, 'write-back-product')
    await mkdir(packDirectory)
    await mkdir(contractsPackDirectory)
    await mkdir(consumerRoot)

    for (const packageName of [
      '@teknokomo/mmoomm-contracts',
      '@teknokomo/mmoomm-runtime',
      '@teknokomo/mmoomm-server-policy',
      '@teknokomo/mmoomm-browser-ui'
    ]) {
      run('pnpm', ['--filter', packageName, 'build'], repoRoot)
    }
    run(process.execPath, ['tools/bundle/build-cli.mjs'], repoRoot)
    run(process.execPath, ['tools/bundle/build-node-adapter.mjs'], repoRoot)
    run('pnpm', ['pack', '--pack-destination', packDirectory], repoRoot)
    run('pnpm', ['pack', '--pack-destination', contractsPackDirectory], path.join(repoRoot, 'packages', 'contracts'))
    const archiveName = (await readdir(packDirectory)).find((name) => name.endsWith('.tgz'))
    assert.ok(archiveName, 'pnpm pack must create a product tarball')
    const tarball = path.join(packDirectory, archiveName)
    const contractsArchiveName = (await readdir(contractsPackDirectory)).find((name) => name.endsWith('.tgz'))
    assert.ok(contractsArchiveName, 'pnpm pack must create a product contracts tarball')
    const contractsTarball = path.join(contractsPackDirectory, contractsArchiveName)
    await writeFile(
      path.join(consumerRoot, 'package.json'),
      `${JSON.stringify(
        {
          name: 'mmoomm-packed-consumer',
          private: true,
          packageManager: 'pnpm@12.23.0',
          type: 'module',
          dependencies: {
            '@colyseus/sdk': '0.17.43',
            '@colyseus/better-call': '1.3.4',
            '@colyseus/schema': '4.0.31',
            '@teknokomo/platformo-react-contracts':
              'git+https://github.com/teknokomo/universo-platformo-react-contracts.git#baaba7d15e6477c03837feb9f846ee93cda64f28',
            [packageName]: `file:${tarball}`,
            zod: '4.6.7'
          }
        },
        null,
        2
      )}\n`
    )
    await writeFile(
      path.join(consumerRoot, 'pnpm-workspace.yaml'),
      `overrides:\n  '@teknokomo/mmoomm-contracts': ${JSON.stringify(`file:${contractsTarball}`)}\n`
    )
    run('pnpm', ['install', '--ignore-scripts', '--no-frozen-lockfile', '--reporter=append-only'], consumerRoot)

    const installedProduct = path.join(consumerRoot, 'node_modules', '@teknokomo', 'mmoomm-playcanvas')
    const installedProductStat = await lstat(installedProduct)
    assert.equal(installedProductStat.isSymbolicLink(), true, 'pnpm must link the installed product from its isolated virtual store')
    const consumerRealRoot = await realpath(consumerRoot)
    const installedProductRealPath = await realpath(installedProduct)
    const installedProductRelativePath = path.relative(consumerRealRoot, installedProductRealPath)
    assert.ok(installedProductRelativePath.startsWith(`node_modules${path.sep}.pnpm${path.sep}`))
    assert.equal(installedProductRealPath.includes(`${repoRoot}${path.sep}node_modules${path.sep}`), false)

    const dependencyTree = JSON.parse(run('pnpm', ['list', '--depth', 'Infinity', '--json'], consumerRoot).stdout)
    const zodVersions = [...new Set(collectDependencyVersions(dependencyTree, 'zod'))].sort()
    assert.deepEqual(zodVersions, ['4.6.7'], 'the SDK optional Zod peer must resolve to the product Zod 4.6.7')

    const binDirectory = path.join(consumerRoot, 'node_modules', '.bin')
    const cliEnvironment = {
      ...process.env,
      PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`
    }
    const runBin = (name, args = []) => run(path.join(binDirectory, name), args, consumerRoot, cliEnvironment)
    for (const [name, usage] of [
      ['mmoomm-generator', 'Usage: mmoomm-generator'],
      ['mmoomm-bundle', 'Usage: mmoomm-bundle stage'],
      ['mmoomm-bundle-archive', 'Usage: mmoomm-bundle-archive pack']
    ]) {
      const help = runBin(name, ['--help'])
      assert.ok(
        help.stdout.includes(usage),
        `${name} help should describe its commands; stdout=${JSON.stringify(help.stdout)} stderr=${JSON.stringify(help.stderr)}`
      )
    }

    const planPath = path.join(consumerRoot, 'plan.json')
    runBin('mmoomm-generator', ['--plan-only', '--out', planPath])
    const plan = JSON.parse(await readFile(planPath, 'utf8'))
    assert.equal(plan.product, 'universo-mmoomm')
    assert.equal(plan.steps.length, 32)

    const bundlePath = path.join(consumerRoot, 'bundle.json')
    const archivePath = path.join(consumerRoot, 'bundle.zip')
    const roundTripPath = path.join(consumerRoot, 'round-trip.json')
    runBin('mmoomm-generator', ['--bundle-only', '--out', bundlePath])
    runBin('mmoomm-bundle-archive', ['pack', '--input', bundlePath, '--out', archivePath])
    const archiveValidation = JSON.parse(runBin('mmoomm-bundle-archive', ['validate', '--input', archivePath]).stdout)
    assert.equal(archiveValidation.kind, 'authoring-bundle')
    runBin('mmoomm-bundle-archive', ['unpack', '--input', archivePath, '--out', roundTripPath])
    assert.deepEqual(await readFile(roundTripPath), await readFile(bundlePath))

    const esmExports = [
      packageName,
      `${packageName}/contracts`,
      `${packageName}/authoring`,
      `${packageName}/authoring/generator`,
      `${packageName}/authoring/write-back`,
      `${packageName}/server-policy`,
      `${packageName}/runtime`
    ]
    const exportCheck = `
      import assert from 'node:assert/strict'
      import { createRequire } from 'node:module'
      import { createHash } from 'node:crypto'
      import { readFile } from 'node:fs/promises'
      import path from 'node:path'
      import { fileURLToPath } from 'node:url'
      const require = createRequire(import.meta.url)
      const names = ${JSON.stringify(esmExports)}
      for (const name of names) {
        const esm = await import(name)
        const cjs = require(name)
        assert.ok(Object.keys(esm).length > 0, name + ' ESM export is empty')
        assert.ok(Object.keys(cjs).length > 0, name + ' CJS export is empty')
      }
      for (const name of ['${packageName}/package.json', '${packageName}/authoring/package.json']) {
        assert.ok(import.meta.resolve(name).endsWith('/package.json'))
        assert.equal(require(name).name, name.endsWith('/authoring/package.json') ? '@teknokomo/mmoomm-authoring' : '${packageName}')
      }
      const product = await import('${packageName}')
      assert.equal(typeof product.createProductRuntimeAdapter, 'function')
      const productCjs = require('${packageName}')
      for (const [moduleSystem, adapter] of [
        ['ESM', product.createProductRuntimeAdapter()],
        ['CJS', productCjs.createProductRuntimeAdapter()]
      ]) {
        assert.equal(typeof adapter.createEconomyPolicy, 'function', moduleSystem + ' adapter should expose createEconomyPolicy')
        assert.deepEqual(adapter.createEconomyPolicy().marketNomenclatureCodes, ['ORE', 'FUEL'])
      }
      const runtime = await import('${packageName}/runtime')
      assert.equal(typeof runtime.createMmoommStandardMaterial, 'function')

      const browserUi = await import('${packageName}/browser-ui')
      assert.equal(typeof browserUi.createMmoommBrowserUi, 'function')
      assert.deepEqual(browserUi.descriptor, {
        artifactType: 'mmoomm-browser-ui',
        browserUiAbiVersion: 1,
        productId: 'universo-mmoomm',
        productVersion: '0.1.0',
        hostContractVersion: 3,
        moduleFormat: 'esm'
      })
      const hostContract = await import('@teknokomo/platformo-react-contracts/playcanvas/host')
      assert.equal(browserUi.descriptor.hostContractVersion, hostContract.PLAYCANVAS_HOST_CONTRACT_VERSION)
      const browserUiUrl = import.meta.resolve('${packageName}/browser-ui')
      const browserUiPath = fileURLToPath(browserUiUrl)
      const productRoot = path.dirname(fileURLToPath(import.meta.resolve('${packageName}')))
      const browserUiBytes = await readFile(browserUiPath)
      const browserUiSource = browserUiBytes.toString('utf8')
      const browserUiIntegrity = JSON.parse(await readFile(path.join(path.dirname(browserUiPath), 'browser-ui.integrity.json'), 'utf8'))
      assert.equal(browserUiIntegrity.artifact, 'browser-ui.mjs')
      assert.equal(browserUiIntegrity.algorithm, 'sha256')
      assert.match(browserUiIntegrity.sha256, /^[a-f0-9]{64}$/)
      assert.equal(createHash('sha256').update(browserUiBytes).digest('hex'), browserUiIntegrity.sha256)
      assert.deepEqual(browserUiIntegrity.descriptor, browserUi.descriptor)
      const expectedBrowserUiBinding = {
        artifactPath: 'packages/mmoomm-browser-ui/dist/browser-ui.mjs',
        descriptor: { ...browserUi.descriptor, artifactHash: browserUiIntegrity.sha256 }
      }
      assert.equal(path.resolve(productRoot, expectedBrowserUiBinding.artifactPath), browserUiPath)
      const browserEngineIntegrity = JSON.parse(
        await readFile(path.join(productRoot, 'packages/runtime/dist/browser/artifact-integrity.json'), 'utf8')
      )
      for (const [moduleSystem, adapter] of [
        ['ESM', product.createProductRuntimeAdapter()],
        ['CJS', productCjs.createProductRuntimeAdapter()]
      ]) {
        assert.deepEqual(adapter.manifest.browserUi, expectedBrowserUiBinding, moduleSystem + ' manifest must bind the exact browser UI artifact')
        assert.equal(Object.isFrozen(adapter.manifest.browserUi), true, moduleSystem + ' browser UI binding must be immutable')
        assert.equal(Object.isFrozen(adapter.manifest.browserUi.descriptor), true, moduleSystem + ' browser UI descriptor must be immutable')
        assert.equal(adapter.manifest.artifactHash, browserEngineIntegrity.artifactHash, moduleSystem + ' engine adapter hash must remain separate')
        assert.notEqual(adapter.manifest.browserUi.descriptor.artifactHash, adapter.manifest.artifactHash)
      }
      assert.doesNotMatch(browserUiSource, /^\\s*import\\s/m, 'browser UI artifact must have no external ESM imports')
      assert.doesNotMatch(browserUiSource, /(?:from|require)\\s*\\(?["'](?:react|react-dom)(?:\\/[^"']*)?["']/)
    `
    run(process.execPath, ['--input-type=module', '-e', exportCheck], consumerRoot)

    const adapterTypecheckPath = path.join(consumerRoot, 'adapter-consumer.mts')
    await writeFile(
      adapterTypecheckPath,
      [
        `import { createProductRuntimeAdapter } from '${packageName}'`,
        'const adapter = createProductRuntimeAdapter()',
        'const policy = adapter.createEconomyPolicy()',
        `type CanonicalEconomyPolicyFactory = typeof import('${packageName}/server-policy').createMmoommEconomyPolicy`,
        'type IsAny<Value> = 0 extends 1 & Value ? true : false',
        'type Equal<Left, Right> = (<Value>() => Value extends Left ? 1 : 2) extends (<Value>() => Value extends Right ? 1 : 2) ? true : false',
        'type Assert<Condition extends true> = Condition',
        'type _AdapterFactoryIsTyped = Assert<IsAny<typeof adapter.createEconomyPolicy> extends false ? true : false>',
        'type _PolicyReturnIsTyped = Assert<IsAny<typeof policy> extends false ? true : false>',
        'type _MarketCodesAreTyped = Assert<IsAny<typeof policy.marketNomenclatureCodes> extends false ? true : false>',
        'type _AdapterFactoryMatchesPolicyFactory = Assert<Equal<typeof adapter.createEconomyPolicy, CanonicalEconomyPolicyFactory>>',
        "const browserUiPath: 'packages/mmoomm-browser-ui/dist/browser-ui.mjs' = adapter.manifest.browserUi.artifactPath",
        'const browserUiHash: string = adapter.manifest.browserUi.descriptor.artifactHash',
        "const browserUiProduct: 'universo-mmoomm' = adapter.manifest.browserUi.descriptor.productId",
        'const marketNomenclatureCodes: readonly string[] = policy.marketNomenclatureCodes',
        'void browserUiPath',
        'void browserUiHash',
        'void browserUiProduct',
        'void marketNomenclatureCodes',
        ''
      ].join('\n')
    )
    const typeScriptCompilerPath = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc')
    run(
      process.execPath,
      [
        typeScriptCompilerPath,
        '--noEmit',
        '--strict',
        '--skipLibCheck',
        '--module',
        'NodeNext',
        '--moduleResolution',
        'NodeNext',
        '--target',
        'ES2022',
        adapterTypecheckPath
      ],
      consumerRoot
    )

    const browserUiTypecheckPath = path.join(consumerRoot, 'browser-ui-consumer.mts')
    await writeFile(
      browserUiTypecheckPath,
      [
        `import { createMmoommBrowserUi, descriptor } from '${packageName}/browser-ui'`,
        `import type { PlayCanvasWidgetController } from '@teknokomo/platformo-react-contracts/playcanvas/host'`,
        'declare const container: HTMLElement',
        'declare const controller: PlayCanvasWidgetController',
        "const handle = createMmoommBrowserUi({ container, controller, locale: 'ru' })",
        'handle.dispose()',
        'const uiAbiVersion: 1 = descriptor.browserUiAbiVersion',
        'void uiAbiVersion',
        ''
      ].join('\n')
    )
    run(
      process.execPath,
      [
        typeScriptCompilerPath,
        '--noEmit',
        '--strict',
        '--skipLibCheck',
        '--module',
        'NodeNext',
        '--moduleResolution',
        'NodeNext',
        '--target',
        'ES2022',
        browserUiTypecheckPath
      ],
      consumerRoot
    )

    const sdkAndSchemaCheck = `
      import assert from 'node:assert/strict'
      import { z } from 'zod'
      import { Client } from '@colyseus/sdk'
      import { createEndpoint, createRouter } from '@colyseus/better-call'
      import { Decoder, Encoder, MapSchema, Schema, defineTypes } from '@colyseus/schema'
      import { createMmoommSchemaClasses } from '${packageName}/contracts'

      assert.equal(z.object({ value: z.string() }).parse({ value: 'zod4' }).value, 'zod4')
      const client = new Client('ws://127.0.0.1:2567')
      assert.equal(typeof client.joinOrCreate, 'function')

      const endpoint = createEndpoint('/mmoomm', {
        method: 'POST',
        body: z.object({ payload: z.object({ shipId: z.string() }) })
      }, async ({ body }) => body)
      const router = createRouter({ submit: endpoint })
      const response = await router.handler(new Request('http://127.0.0.1/api/reference'))
      assert.equal(response.status, 200)
      assert.match(await response.text(), /"payload"/u)

      const classes = createMmoommSchemaClasses(Schema, MapSchema, defineTypes)
      const state = new classes.FixedTickSceneState()
      const ship = new classes.ShipState()
      ship.shipId = 'packed-ship'
      ship.displayName = 'Packed Consumer'
      ship.position.x = 12
      state.ships.set(ship.shipId, ship)
      const encoder = new Encoder(state)
      const decoded = new classes.FixedTickSceneState()
      const decoder = new Decoder(decoded)
      decoder.decode(encoder.encodeAll())
      assert.equal(decoded.ships.get('packed-ship').position.x, 12)
      state.serverTick = 9
      ship.position.x = 18
      decoder.decode(encoder.encode())
      assert.equal(decoded.serverTick, 9)
      assert.equal(decoded.ships.get('packed-ship').position.x, 18)
    `
    run(process.execPath, ['--input-type=module', '-e', sdkAndSchemaCheck], consumerRoot)

    await mkdir(path.join(productRoot, 'packages', 'authoring'), { recursive: true })
    await cp(path.join(installedProduct, 'package.json'), path.join(productRoot, 'package.json'))
    await cp(path.join(installedProduct, 'packages', 'authoring'), path.join(productRoot, 'packages', 'authoring'), { recursive: true })
    const scriptFile = 'packages/authoring/projects/mmoomm-authoring/scripts/remote-ships.mjs'
    const manifestFile = 'packages/authoring/projects/mmoomm-authoring/manifest.json'
    const scriptPath = path.join(productRoot, scriptFile)
    const manifestPath = path.join(productRoot, manifestFile)
    const oldScript = await readFile(scriptPath)
    const scriptText = `${oldScript.toString('utf8')}\n// clean packed consumer write-back acceptance\n`
    const oldManifest = await readFile(manifestPath)
    const manifest = JSON.parse(oldManifest.toString('utf8'))
    manifest.scripts.find((script) => script.file === 'scripts/remote-ships.mjs').sha256 = hash(scriptText)
    const manifestText = `${JSON.stringify(manifest, null, 2)}\n`
    const writeBackBundle = {
      schemaVersion: 1,
      product: 'universo-mmoomm',
      productVersion: '0.1.0',
      sourceRevision: hash('packed-consumer-write-back-v1'),
      files: [
        {
          file: scriptFile,
          baseSha256: hash(oldScript),
          sha256: hash(scriptText),
          text: scriptText
        },
        {
          file: manifestFile,
          baseSha256: hash(oldManifest),
          sha256: hash(manifestText),
          text: manifestText
        }
      ]
    }
    const inputPath = path.join(consumerRoot, 'write-back.json')
    const stagedPath = path.join(consumerRoot, 'write-back.staged.json')
    await writeFile(inputPath, `${JSON.stringify(writeBackBundle)}\n`)
    runBin('mmoomm-bundle', ['stage', '--input', inputPath, '--root', productRoot, '--out', stagedPath])
    const receipt = JSON.parse(runBin('mmoomm-bundle', ['apply', '--input', stagedPath, '--root', productRoot]).stdout)
    assert.equal(receipt.status, 'applied')
    assert.deepEqual(receipt.changedPaths, [manifestFile, scriptFile])
    assert.equal(await readFile(scriptPath, 'utf8'), scriptText)
    assert.equal(await readFile(manifestPath, 'utf8'), manifestText)

    process.stdout.write(
      `${JSON.stringify({
        node: process.version,
        tarball: archiveName,
        cleanConsumer: true,
        installedByPnpmWithoutWorkspaceLinks: true,
        publicEsmAndCjsExports: esmExports.length,
        packedBrowserUiEsmExport: true,
        packedBrowserUiTypes: true,
        packedBrowserUiSha256: true,
        packedAdapterRuntimeParity: true,
        packedAdapterTypes: true,
        cliHelp: ['mmoomm-generator', 'mmoomm-bundle', 'mmoomm-bundle-archive'],
        generatorPlanSteps: plan.steps.length,
        archiveRoundTrip: true,
        colyseusSdk: '0.17.43',
        zodPeerVersions: zodVersions,
        colyseusSchemaRuntimeRoundTrip: true,
        writeBackRegeneratedManifest: true
      })}\n`
    )
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(`packed consumer acceptance failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
  process.exitCode = 1
})
