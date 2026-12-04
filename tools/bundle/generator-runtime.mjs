import { access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const packedEntry = new URL('./generate-packed.mjs', import.meta.url)
let generatorEntryUrl
try {
  await access(fileURLToPath(packedEntry))
  generatorEntryUrl = packedEntry
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
  generatorEntryUrl = new URL('./generate.mjs', import.meta.url)
}

export { generatorEntryUrl }
