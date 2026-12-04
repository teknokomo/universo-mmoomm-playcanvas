import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const packageRoot = process.cwd()
const projectsRoot = path.join(packageRoot, 'projects')
const projectsRootReal = await realpath(projectsRoot)
const projectDirectories = ['mmoomm-authoring', 'visual-linkup-lab']

const assertSafeRelative = (file, label) => {
  if (typeof file !== 'string' || !file || path.isAbsolute(file) || file.includes('\\') || file.split('/').includes('..')) {
    throw new Error(`${label} must be a safe project-relative path`)
  }
}

const readProjectFile = async (projectRoot, file, label) => {
  assertSafeRelative(file, label)
  const filePath = path.resolve(projectRoot, file)
  const relative = path.relative(projectsRootReal, filePath)
  if (!relative || relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative)) {
    throw new Error(`${label} escapes the authoring projects root`)
  }
  const stats = await lstat(filePath)
  if (!stats.isFile() || stats.isSymbolicLink()) throw new Error(`${label} must be a regular file`)
  const realFile = await realpath(filePath)
  const realRelative = path.relative(projectsRootReal, realFile)
  if (!realRelative || realRelative.startsWith(`..${path.sep}`) || realRelative === '..' || path.isAbsolute(realRelative)) {
    throw new Error(`${label} escapes the authoring projects root through a symlink`)
  }
  return readFile(filePath)
}

for (const directory of projectDirectories) {
  const projectRoot = path.join(projectsRoot, directory)
  const manifestBytes = await readProjectFile(projectRoot, 'manifest.json', 'Project manifest')
  const manifest = JSON.parse(manifestBytes.toString('utf8'))
  if (manifest.schemaVersion !== 1 || typeof manifest.projectCodename !== 'string' || !manifest.projectCodename) {
    throw new Error(`${directory}/manifest.json has an invalid identity`)
  }
  if (!manifest.name?.en || !manifest.name?.ru || !manifest.settings || typeof manifest.settings !== 'object') {
    throw new Error(`${directory}/manifest.json has invalid localized name or settings`)
  }
  for (const collection of ['scenes', 'scripts', 'libraries']) {
    if (!Array.isArray(manifest[collection])) throw new Error(`${directory}/manifest.json must declare ${collection}`)
  }
  if (manifest.scenes.length === 0) throw new Error(`${directory}/manifest.json must declare at least one scene`)

  for (const scene of manifest.scenes) {
    if (typeof scene.codename !== 'string' || !scene.codename || !scene.name?.en || !scene.name?.ru) {
      throw new Error(`${directory}/manifest.json has an invalid scene identity`)
    }
    const bytes = await readProjectFile(projectRoot, scene.file, `Scene ${scene.file}`)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    if (sha256 !== scene.sha256) throw new Error(`Scene hash mismatch: ${directory}/${scene.file}`)
    JSON.parse(bytes.toString('utf8'))
  }
  for (const script of manifest.scripts) {
    if (typeof script.assetId !== 'string' || !script.assetId || typeof script.scriptName !== 'string' || !script.scriptName) {
      throw new Error(`${directory}/manifest.json has an invalid script identity`)
    }
    const bytes = await readProjectFile(projectRoot, script.file, `Script ${script.file}`)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    if (sha256 !== script.sha256) throw new Error(`Script hash mismatch: ${directory}/${script.file}`)
    const source = bytes.toString('utf8')
    const classMatches = source.match(/export\s+class\s+\w+\s+extends\s+Script\b/gu) ?? []
    if (classMatches.length !== 1 || !/static\s+scriptName\s*=\s*['"][^'"]+['"]/u.test(source)) {
      throw new Error(`${script.file} must export exactly one Script subclass with a static scriptName`)
    }
  }
  for (const library of manifest.libraries) {
    if (typeof library.sourcefileId !== 'string' || !library.sourcefileId) {
      throw new Error(`${directory}/manifest.json has an invalid library identity`)
    }
    const bytes = await readProjectFile(projectRoot, library.file, `Library ${library.file}`)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    if (sha256 !== library.sha256) throw new Error(`Library hash mismatch: ${directory}/${library.file}`)
  }
}

console.log('Authoring project manifests and source hashes are valid')
