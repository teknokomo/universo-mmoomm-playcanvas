import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import stableStringify from 'json-stable-stringify'

const asRecord = (value) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null)

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const MAX_AUTHORING_FILE_BYTES = 5 * 1024 * 1024
const MAX_AUTHORING_FILE_BASE64_LENGTH = 4 * Math.ceil(MAX_AUTHORING_FILE_BYTES / 3)
const MMOOMM_AUTHORING_METAHUB_NAMESPACE = 'metahub.universommoomm'

const canonicalJson = (value) => {
  const serialized = stableStringify(value)
  if (serialized === undefined) throw new Error('MMOOMM archive snapshot contains a non-JSON value')
  return serialized
}

const PLAYCANVAS_DEFAULT_CAMERA_LAYERS = [0, 1, 2, 3, 4]

export const normalizeMmoommSuiteArchiveScenePayload = (value, expectedScene) => {
  const source = asRecord(value)
  if (!source) throw new Error('MMOOMM archive scene payload must be an object')

  const normalized = structuredClone(source)
  if (!Array.isArray(normalized.entities)) return normalized

  const expectedEntityIds = expectedScene?.entityIds
  if (
    Array.isArray(expectedEntityIds) &&
    expectedEntityIds.length === normalized.entities.length &&
    expectedEntityIds.every((id) => typeof id === 'string' && id.length > 0) &&
    new Set(expectedEntityIds).size === expectedEntityIds.length
  ) {
    const entitiesById = new Map()
    let hasUniqueEntityIds = true
    for (const entityValue of normalized.entities) {
      const entity = asRecord(entityValue)
      if (!entity || typeof entity.id !== 'string' || !entity.id || entitiesById.has(entity.id)) {
        hasUniqueEntityIds = false
        break
      }
      entitiesById.set(entity.id, entity)
    }
    if (hasUniqueEntityIds && expectedEntityIds.every((id) => entitiesById.has(id))) {
      normalized.entities = expectedEntityIds.map((id) => entitiesById.get(id))
    }
  }

  const expectedChildrenByEntityId = asRecord(expectedScene?.childrenByEntityId) ?? {}

  for (const entityValue of normalized.entities) {
    const entity = asRecord(entityValue)
    if (!entity) continue

    const expectedChildren = expectedChildrenByEntityId[entity.id]
    if (
      Array.isArray(entity.children) &&
      entity.children.every((child) => typeof child === 'string') &&
      Array.isArray(expectedChildren) &&
      expectedChildren.every((child) => typeof child === 'string') &&
      entity.children.length === expectedChildren.length &&
      new Set(entity.children).size === entity.children.length &&
      entity.children.every((child) => expectedChildren.includes(child))
    ) {
      // The persisted Editor snapshot may reorder the same child set. Restore the
      // trusted source order so the exported scene preserves authored hierarchy.
      entity.children = [...expectedChildren]
    }

    const camera = asRecord(asRecord(entity.components)?.camera)
    if (!camera) continue

    // Editor v2.30.4 materializes these defaults when absent. Fill them only
    // when the trusted source omitted them; retain and verify explicit values.
    if (!Object.hasOwn(camera, 'frustumCulling')) camera.frustumCulling = false
    if (!Object.hasOwn(camera, 'layers')) camera.layers = [...PLAYCANVAS_DEFAULT_CAMERA_LAYERS]
  }

  return normalized
}

const localizedText = (value) => {
  if (typeof value === 'string') return value
  const record = asRecord(value)
  const locales = asRecord(record?.locales)
  for (const locale of ['en', 'ru']) {
    const entry = asRecord(locales?.[locale])
    if (typeof entry?.content === 'string') return entry.content
  }
  return null
}

const isPortableProjectPath = (value) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !value.startsWith('/') &&
  !value.includes(':') &&
  !value.includes('\\') &&
  !value.includes('\0') &&
  !value.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')

const portableFileBytes = (fileRef, expectedPath, label, projectId) => {
  const file = asRecord(fileRef)
  if (!file || typeof file.snapshotContentBase64 !== 'string' || !file.snapshotContentBase64) {
    throw new Error(`${label} must contain portable authoring bytes`)
  }
  const usesTrustedSourcePath = file.path === expectedPath
  const usesPlatformProjectPath =
    typeof projectId === 'string' &&
    projectId.length > 0 &&
    file.root === 'playcanvas-projects' &&
    typeof file.path === 'string' &&
    file.path.startsWith(`playcanvas-projects/${projectId}/`)
  if (
    file.provider !== 'local' ||
    !isPortableProjectPath(file.path) ||
    !isPortableProjectPath(expectedPath) ||
    (!usesTrustedSourcePath && !usesPlatformProjectPath) ||
    file.status === 'missing'
  ) {
    throw new Error(`${label} must use its expected portable local project file`)
  }
  if (file.snapshotContentBase64.length > MAX_AUTHORING_FILE_BASE64_LENGTH) {
    throw new Error(`${label} does not match its bounded portable file size`)
  }
  const bytes = Buffer.from(file.snapshotContentBase64, 'base64')
  if (bytes.toString('base64') !== file.snapshotContentBase64) throw new Error(`${label} does not contain canonical base64 data`)
  if (bytes.byteLength > MAX_AUTHORING_FILE_BYTES || file.size !== bytes.byteLength) {
    throw new Error(`${label} does not match its bounded portable file size`)
  }
  const actualHash = sha256(bytes)
  if (file.hash !== actualHash) throw new Error(`${label} checksum metadata does not match its archived bytes`)
  return { file, bytes, actualHash }
}

const fileBytes = (fileRef, expectedPath, expectedHash, label, projectId) => {
  const portable = portableFileBytes(fileRef, expectedPath, label, projectId)
  if (portable.actualHash !== expectedHash) throw new Error(`${label} does not match the trusted authoring source hash`)
  return portable.file
}

const assertNoDuplicateJsonObjectKeys = (text) => {
  let offset = 0

  const skipWhitespace = () => {
    while (offset < text.length && /\s/u.test(text[offset])) offset += 1
  }

  const parseStringToken = () => {
    const start = offset
    offset += 1
    while (offset < text.length) {
      const char = text[offset]
      if (char === '"') {
        offset += 1
        return JSON.parse(text.slice(start, offset))
      }
      if (char === '\\') offset += 1
      offset += 1
    }
    throw new Error('unterminated JSON string')
  }

  const parsePrimitive = () => {
    while (offset < text.length && !/[\s,\]}]/u.test(text[offset])) offset += 1
  }

  const parseValue = () => {
    skipWhitespace()
    const char = text[offset]
    if (char === '{') {
      parseObject()
      return
    }
    if (char === '[') {
      parseArray()
      return
    }
    if (char === '"') {
      parseStringToken()
      return
    }
    parsePrimitive()
  }

  const parseObject = () => {
    const keys = new Set()
    offset += 1
    skipWhitespace()
    if (text[offset] === '}') {
      offset += 1
      return
    }
    while (offset < text.length) {
      skipWhitespace()
      const key = parseStringToken()
      if (keys.has(key)) throw new Error(`duplicate JSON object key: ${key}`)
      keys.add(key)
      skipWhitespace()
      offset += 1
      parseValue()
      skipWhitespace()
      if (text[offset] === '}') {
        offset += 1
        return
      }
      offset += 1
    }
  }

  const parseArray = () => {
    offset += 1
    skipWhitespace()
    if (text[offset] === ']') {
      offset += 1
      return
    }
    while (offset < text.length) {
      parseValue()
      skipWhitespace()
      if (text[offset] === ']') {
        offset += 1
        return
      }
      offset += 1
    }
  }

  parseValue()
}

const verifyRuntimePolicy = (snapshot) => {
  if (snapshot.runtimePolicy === undefined || snapshot.runtimePolicy === null) return false
  const runtimePolicy = asRecord(snapshot.runtimePolicy)
  if (!runtimePolicy || canonicalJson(runtimePolicy) !== canonicalJson({ workspaceMode: 'optional' })) {
    throw new Error('MMOOMM archive runtime policy does not match the trusted product definition')
  }
  return true
}

const verifyModules = (snapshot, inventory) => {
  const modules = snapshot.modules
  if (!Array.isArray(modules) || modules.length !== inventory.modules.length) {
    throw new Error('MMOOMM archive module inventory does not match the trusted product sources')
  }

  const byCodename = new Map()
  const moduleIds = new Set()
  for (const module of modules) {
    const record = asRecord(module)
    const codename = localizedText(record?.codename)
    if (!record || !codename || typeof record.id !== 'string' || !record.id || byCodename.has(codename) || moduleIds.has(record.id)) {
      throw new Error('MMOOMM archive module identity is invalid')
    }
    moduleIds.add(record.id)
    byCodename.set(codename, record)
  }

  for (const expected of inventory.modules) {
    const module = byCodename.get(expected.codename)
    if (!module || typeof module.sourceCode !== 'string' || sha256(module.sourceCode) !== expected.sha256) {
      throw new Error(`MMOOMM archive module source does not match its trusted revision: ${expected.codename}`)
    }
    const manifest = asRecord(module.manifest)
    const sourceStorage = asRecord(module.sourceStorage)
    const actualCapabilities = manifest?.capabilities
    const actualMethods = manifest?.methods
    const expectedCapabilities = Array.isArray(expected.capabilities) ? [...expected.capabilities].sort() : []
    const expectedMethods = Array.isArray(expected.methods) ? expected.methods : []
    const normalizedCapabilities = Array.isArray(actualCapabilities)
      ? actualCapabilities.every((capability) => typeof capability === 'string')
        ? [...actualCapabilities].sort()
        : null
      : null
    if (
      module.moduleRole !== expected.moduleRole ||
      module.attachedToKind !== expected.attachedToKind ||
      module.sourceKind !== expected.sourceKind ||
      module.sdkApiVersion !== expected.sdkApiVersion ||
      module.isActive !== true ||
      !manifest ||
      manifest.moduleRole !== expected.moduleRole ||
      manifest.sourceKind !== expected.sourceKind ||
      manifest.sdkApiVersion !== expected.sdkApiVersion ||
      !Array.isArray(actualMethods) ||
      canonicalJson(actualMethods) !== canonicalJson(expectedMethods) ||
      !normalizedCapabilities ||
      new Set(normalizedCapabilities).size !== normalizedCapabilities.length ||
      canonicalJson(normalizedCapabilities) !== canonicalJson(expectedCapabilities) ||
      typeof module.checksum !== 'string' ||
      manifest.checksum !== module.checksum
    ) {
      throw new Error(`MMOOMM archive module metadata does not match its trusted product definition: ${expected.codename}`)
    }
    if (expected.attachedToObjectCodename) {
      const entities = asRecord(snapshot.entities)
      const attachedEntity = typeof module.attachedToId === 'string' ? asRecord(entities?.[module.attachedToId]) : null
      if (
        !attachedEntity ||
        attachedEntity.kind !== 'object' ||
        localizedText(attachedEntity.codename) !== expected.attachedToObjectCodename
      ) {
        throw new Error(`MMOOMM archive module attachment does not match its trusted product definition: ${expected.codename}`)
      }
    } else if (module.attachedToId !== null) {
      throw new Error(`MMOOMM archive module attachment is not portable: ${expected.codename}`)
    }
    if (
      !sourceStorage ||
      sourceStorage.mode !== 'inline' ||
      sourceStorage.path !== null ||
      sourceStorage.status !== 'inline' ||
      (sourceStorage.content !== undefined && sourceStorage.content !== module.sourceCode) ||
      sourceStorage.checksum !== expected.sha256
    ) {
      throw new Error(`MMOOMM archive module source storage is inconsistent: ${expected.codename}`)
    }
    delete sourceStorage.content
    delete module.clientBundle
    delete module.serverBundle
  }
}

const verifyProjects = (snapshot, inventory) => {
  const section = asRecord(snapshot.playcanvasProjects)
  if (!section || !Array.isArray(section.projects) || section.projects.length !== inventory.projects.length) {
    throw new Error('MMOOMM archive is missing its exact PlayCanvas authoring project inventory')
  }
  for (const name of ['scenes', 'assets', 'scriptAssets', 'sceneScriptBindings']) {
    if (!Array.isArray(section[name])) throw new Error(`MMOOMM archive PlayCanvas ${name} inventory is invalid`)
  }
  const sourceFiles = section.sourceFiles ?? []
  if (!Array.isArray(sourceFiles)) throw new Error('MMOOMM archive PlayCanvas source-file inventory is invalid')

  const projectsById = new Map()
  const projectsByCodename = new Map()
  for (const project of section.projects) {
    const record = asRecord(project)
    const codename = localizedText(record?.codename)
    if (!record || !codename || typeof record.id !== 'string' || projectsByCodename.has(codename) || projectsById.has(record.id)) {
      throw new Error('MMOOMM archive PlayCanvas project identity is invalid')
    }
    const normalizedProject = { ...record, codename }
    projectsById.set(record.id, normalizedProject)
    projectsByCodename.set(codename, normalizedProject)
  }

  const expectedScenes = new Map()
  const expectedScripts = new Map()
  const expectedSourceFiles = new Map()
  const expectedBindings = []
  let expectedAssetCount = 0

  for (const expected of inventory.projects) {
    const project = projectsByCodename.get(expected.codename)
    if (!project) throw new Error(`MMOOMM PlayCanvas project is absent: ${expected.codename}`)
    if (canonicalJson(project.settings ?? {}) !== canonicalJson(expected.settings ?? {})) {
      throw new Error(`MMOOMM PlayCanvas project settings do not match the trusted source: ${expected.codename}`)
    }
    for (const scene of expected.scenes) {
      const key = `${expected.codename}\0${scene.codename}`
      expectedScenes.set(key, scene)
      for (const binding of scene.bindings)
        expectedBindings.push({ ...binding, projectCodename: expected.codename, sceneCodename: scene.codename })
    }
    for (const script of expected.scripts) {
      expectedScripts.set(`${expected.codename}\0${script.scriptName}`, script)
      expectedAssetCount += 1
    }
    for (const sourceFile of expected.sourcefiles) {
      expectedSourceFiles.set(`${expected.codename}\0${sourceFile.sourcefileId}`, sourceFile)
    }
  }

  const sceneIds = new Map()
  const seenSceneIds = new Set()
  const seenScenes = new Set()
  for (const sceneValue of section.scenes) {
    const scene = asRecord(sceneValue)
    const project = scene ? projectsById.get(scene.projectId) : null
    const codename = localizedText(scene?.codename)
    const key = project && codename ? `${project.codename}\0${codename}` : ''
    const expected = expectedScenes.get(key)
    if (!scene || !project || !expected || seenScenes.has(key) || typeof scene.id !== 'string' || seenSceneIds.has(scene.id)) {
      throw new Error('MMOOMM PlayCanvas scene inventory contains an unknown or duplicate scene')
    }
    const payload = asRecord(scene.payload)
    if (!payload || !Array.isArray(payload.entities)) {
      throw new Error(`MMOOMM PlayCanvas scene payload is invalid: ${codename}`)
    }
    const payloadWithoutScriptBindings = {
      ...payload,
      entities: payload.entities.map((entityValue) => {
        const entity = asRecord(entityValue)
        if (!entity) throw new Error(`MMOOMM PlayCanvas scene entity is invalid: ${codename}`)
        const components = asRecord(entity.components) ?? {}
        const nonScriptComponents = Object.fromEntries(Object.entries(components).filter(([name]) => name !== 'script'))
        return { ...entity, components: nonScriptComponents }
      })
    }
    if (
      sha256(canonicalJson(normalizeMmoommSuiteArchiveScenePayload(payloadWithoutScriptBindings, expected))) !== expected.payloadSha256 ||
      sha256(canonicalJson(normalizeMmoommSuiteArchiveScenePayload(payload, expected))) !== expected.authoringPayloadSha256
    ) {
      throw new Error(`MMOOMM PlayCanvas scene payload does not match the trusted source: ${codename}`)
    }
    if (scene.payloadFile) {
      const { bytes } = portableFileBytes(scene.payloadFile, expected.file, `PlayCanvas scene ${codename}`, project.id)
      let filePayload
      try {
        const sourceText = bytes.toString('utf8')
        filePayload = JSON.parse(sourceText)
        assertNoDuplicateJsonObjectKeys(sourceText)
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('duplicate JSON object key:')) {
          throw new Error(`MMOOMM PlayCanvas scene file contains duplicate object keys: ${codename}`)
        }
        throw new Error(`MMOOMM PlayCanvas scene file is not valid JSON: ${codename}`)
      }
      const trustedPayload = normalizeMmoommSuiteArchiveScenePayload(filePayload, expected)
      if (sha256(canonicalJson(trustedPayload)) !== expected.authoringPayloadSha256) {
        throw new Error(`MMOOMM PlayCanvas scene file does not match the trusted source: ${codename}`)
      }
      const trustedPayloadBytes = Buffer.from(canonicalJson(trustedPayload), 'utf8')
      scene.payload = trustedPayload
      scene.checksum = sha256(trustedPayloadBytes)
      scene.payloadFile.snapshotContentBase64 = trustedPayloadBytes.toString('base64')
      scene.payloadFile.hash = scene.checksum
      scene.payloadFile.size = trustedPayloadBytes.length
    } else {
      scene.payload = normalizeMmoommSuiteArchiveScenePayload(payload, expected)
    }
    sceneIds.set(key, scene.id)
    seenSceneIds.add(scene.id)
    seenScenes.add(key)
  }
  if (seenScenes.size !== expectedScenes.size) throw new Error('MMOOMM PlayCanvas scenes are incomplete')

  const assetsById = new Map()
  const seenAssetIds = new Set()
  const seenStableAssetIds = new Set()
  const seenAssets = new Set()
  const scriptAssetsByAssetId = new Map()
  for (const scriptValue of section.scriptAssets) {
    const script = asRecord(scriptValue)
    if (!script || typeof script.assetId !== 'string' || !script.assetId || scriptAssetsByAssetId.has(script.assetId)) {
      throw new Error('MMOOMM PlayCanvas script asset references are invalid or duplicated')
    }
    scriptAssetsByAssetId.set(script.assetId, script)
  }
  for (const assetValue of section.assets) {
    const asset = asRecord(assetValue)
    const project = asset ? projectsById.get(asset.projectId) : null
    const script = asset ? scriptAssetsByAssetId.get(asset.id) : null
    const key = project && script ? `${project.codename}\0${script.scriptName}` : ''
    const expected = expectedScripts.get(key)
    const stableAssetKey = project && typeof asset?.stableAssetId === 'string' ? `${project.codename}\0${asset.stableAssetId}` : ''
    if (
      !asset ||
      !project ||
      !expected ||
      seenAssets.has(key) ||
      typeof asset.id !== 'string' ||
      seenAssetIds.has(asset.id) ||
      typeof asset.stableAssetId !== 'string' ||
      !asset.stableAssetId ||
      seenStableAssetIds.has(stableAssetKey) ||
      asset.type !== 'script' ||
      asset.publish === false
    ) {
      throw new Error('MMOOMM PlayCanvas asset inventory contains an unknown or unpublished asset')
    }
    fileBytes(asset.file, expected.file, expected.sha256, `PlayCanvas script ${expected.scriptName}`, project.id)
    assetsById.set(asset.id, asset)
    seenAssetIds.add(asset.id)
    seenStableAssetIds.add(stableAssetKey)
    seenAssets.add(key)
  }
  if (seenAssets.size !== expectedAssetCount) throw new Error('MMOOMM PlayCanvas script assets are incomplete')

  const scriptsById = new Map()
  const seenScriptIds = new Set()
  const seenScripts = new Set()
  for (const scriptValue of section.scriptAssets) {
    const script = asRecord(scriptValue)
    const asset = script ? assetsById.get(script.assetId) : null
    const project = asset ? projectsById.get(asset.projectId) : null
    const key = project && typeof script?.scriptName === 'string' ? `${project.codename}\0${script.scriptName}` : ''
    const expected = expectedScripts.get(key)
    if (
      !script ||
      !asset ||
      !expected ||
      typeof script.id !== 'string' ||
      seenScriptIds.has(script.id) ||
      seenScripts.has(key) ||
      script.scriptName !== expected.scriptName ||
      script.scriptKind !== 'esm' ||
      script.parseStatus !== 'ready'
    ) {
      throw new Error('MMOOMM PlayCanvas script metadata does not match the trusted authoring sources')
    }
    scriptsById.set(script.id, script)
    seenScriptIds.add(script.id)
    seenScripts.add(key)
  }
  if (seenScripts.size !== expectedScripts.size) throw new Error('MMOOMM PlayCanvas script metadata is incomplete')

  const seenSourceFiles = new Set()
  const seenSourceFileIds = new Set()
  for (const sourceFileValue of sourceFiles) {
    const sourceFile = asRecord(sourceFileValue)
    const project = sourceFile ? projectsById.get(sourceFile.projectId) : null
    const key = project && typeof sourceFile?.stableSourceFileId === 'string' ? `${project.codename}\0${sourceFile.stableSourceFileId}` : ''
    const expected = expectedSourceFiles.get(key)
    if (
      !sourceFile ||
      !project ||
      !expected ||
      typeof sourceFile.id !== 'string' ||
      seenSourceFileIds.has(sourceFile.id) ||
      seenSourceFiles.has(key) ||
      sourceFile.publish === false ||
      sourceFile.scriptKind !== 'esm' ||
      sourceFile.parseStatus !== 'ready'
    ) {
      throw new Error('MMOOMM PlayCanvas source-file inventory does not match the trusted product sources')
    }
    fileBytes(sourceFile.file, expected.file, expected.sha256, `PlayCanvas source file ${expected.sourcefileId}`, project.id)
    seenSourceFiles.add(key)
    seenSourceFileIds.add(sourceFile.id)
  }
  for (const [key, expected] of expectedSourceFiles) {
    if (seenSourceFiles.has(key)) continue
    const moduleSource = snapshot.modules.find((moduleValue) => {
      const module = asRecord(moduleValue)
      return (
        localizedText(module?.codename) === expected.sourcefileId &&
        typeof module.sourceCode === 'string' &&
        sha256(module.sourceCode) === expected.sha256
      )
    })
    if (!moduleSource) throw new Error('MMOOMM PlayCanvas source files are incomplete')
  }

  const seenBindings = new Set()
  for (const bindingValue of section.sceneScriptBindings) {
    const binding = asRecord(bindingValue)
    const scene = binding ? [...sceneIds.entries()].find(([, sceneId]) => sceneId === binding.sceneId) : null
    const sceneKey = scene?.[0]
    const expected = sceneKey
      ? expectedBindings.find(
          (candidate) =>
            `${candidate.projectCodename}\0${candidate.sceneCodename}` === sceneKey &&
            candidate.sceneEntityStableId === binding.sceneEntityStableId &&
            candidate.scriptName === binding.scriptName &&
            candidate.sortOrder === binding.sortOrder
        )
      : undefined
    const script = binding ? scriptsById.get(binding.scriptAssetId) : null
    const asset = script ? assetsById.get(script.assetId) : null
    const bindingKey = expected
      ? `${expected.projectCodename}\0${expected.sceneCodename}\0${expected.sceneEntityStableId}\0${expected.scriptName}\0${expected.sortOrder}`
      : ''
    if (
      !binding ||
      !expected ||
      !script ||
      !asset ||
      seenBindings.has(bindingKey) ||
      binding.enabled !== expected.enabled ||
      canonicalJson(binding.attributeValues ?? {}) !== canonicalJson(expected.attributeValues)
    ) {
      throw new Error('MMOOMM PlayCanvas script bindings do not match the trusted scene source')
    }
    const expectedScript = expectedScripts.get(`${projectsById.get(asset.projectId)?.codename}\0${script.scriptName}`)
    if (!expectedScript || expectedScript.scriptName !== binding.scriptName) {
      throw new Error('MMOOMM PlayCanvas script binding references an unexpected script asset')
    }
    seenBindings.add(bindingKey)
  }
  if (seenBindings.size !== expectedBindings.length) throw new Error('MMOOMM PlayCanvas script bindings are incomplete')

  for (const [codename, project] of projectsByCodename) {
    const expected = inventory.projects.find((candidate) => candidate.codename === codename)
    const scene = expected?.scenes.length === 1 ? expected.scenes[0] : null
    const sceneId = scene ? sceneIds.get(`${codename}\0${scene.codename}`) : undefined
    if (!sceneId || project.defaultSceneId !== sceneId) {
      throw new Error(`MMOOMM PlayCanvas default scene does not match the trusted project: ${codename}`)
    }
  }

  section.generatedArtifacts = []
  delete section.runtimeManifests
  delete snapshot.playcanvasRuntimeManifests
}

export const prepareMmoommSuiteArchiveMetahubSnapshot = (input, inventory) => {
  const inputSnapshot = asRecord(input)
  if (!inputSnapshot) return undefined

  const snapshot = structuredClone(inputSnapshot)
  const trustedNames = new Set(inventory.modules.map(({ codename }) => codename))
  const hasProductModules =
    Array.isArray(snapshot.modules) && snapshot.modules.some((entry) => trustedNames.has(localizedText(asRecord(entry)?.codename)))
  const trustedProjectNames = new Set(inventory.projects.map(({ codename }) => codename))
  const projectSection = asRecord(snapshot.playcanvasProjects)
  const hasProductProjects =
    Array.isArray(projectSection?.projects) &&
    projectSection.projects.some((entry) => trustedProjectNames.has(localizedText(asRecord(entry)?.codename)))
  const sourceGraph = asRecord(snapshot.sourceGraph)
  const isProductSource = sourceGraph?.namespace === MMOOMM_AUTHORING_METAHUB_NAMESPACE
  if (!isProductSource) {
    if (hasProductModules || hasProductProjects) {
      throw new Error('MMOOMM authoring content is attached to an unexpected metahub source')
    }
    return undefined
  }

  verifyModules(snapshot, inventory)
  verifyProjects(snapshot, inventory)
  const hasTrustedRuntimePolicy = verifyRuntimePolicy(snapshot)
  const trustedContentPaths = snapshot.modules.map((_, index) => ['modules', index, 'sourceCode'])
  for (const [index, asset] of projectSection.assets.entries()) {
    if (typeof asRecord(asRecord(asset)?.file)?.snapshotContentBase64 === 'string') {
      trustedContentPaths.push(['playcanvasProjects', 'assets', index, 'file', 'snapshotContentBase64'])
    }
  }
  for (const [index, scene] of projectSection.scenes.entries()) {
    if (typeof asRecord(asRecord(scene)?.payloadFile)?.snapshotContentBase64 === 'string') {
      trustedContentPaths.push(['playcanvasProjects', 'scenes', index, 'payloadFile', 'snapshotContentBase64'])
    }
  }
  for (const [index, sourceFile] of (projectSection.sourceFiles ?? []).entries()) {
    if (typeof asRecord(asRecord(sourceFile)?.file)?.snapshotContentBase64 === 'string') {
      trustedContentPaths.push(['playcanvasProjects', 'sourceFiles', index, 'file', 'snapshotContentBase64'])
    }
  }
  return {
    snapshot,
    trustedRootSections: [
      'modules',
      'playcanvasProjects',
      'playcanvasRuntimeManifests',
      ...(hasTrustedRuntimePolicy ? ['runtimePolicy'] : [])
    ],
    trustedContentPaths
  }
}
