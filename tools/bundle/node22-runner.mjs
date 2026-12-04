import { spawn } from 'node:child_process'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

export const runNode22Cli = (scriptUrl, argv = process.argv.slice(2)) => {
  const flags =
    Number(process.versions.node.split('.')[0]) === 22 ? ['--disable-warning=ExperimentalWarning', '--experimental-strip-types'] : []
  const child = spawn(process.execPath, [...flags, fileURLToPath(scriptUrl), ...argv], { stdio: 'inherit' })
  child.once('error', (error) => {
    console.error(`Cannot start MMOOMM CLI: ${error.message}`)
    process.exitCode = 1
  })
  child.once('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal)
      return
    }
    process.exitCode = code ?? 1
  })
}
