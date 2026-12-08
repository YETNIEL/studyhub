/**
 * `npm run dev` - starts the API (port 3001) and Vite (port 3000) together.
 * Ctrl+C stops both.
 */
import { spawn } from 'node:child_process'

const isWindows = process.platform === 'win32'
const bin = (name) => `${isWindows ? '' : './'}node_modules/.bin/${name}${isWindows ? '.cmd' : ''}`

const api = spawn(process.execPath, ['--watch', 'server/index.js'], { stdio: 'inherit' })
const web = spawn(bin('vite'), [], { stdio: 'inherit' })

console.log('[dev] API on http://localhost:3001, app on http://localhost:3000')

function shutdown(signal) {
  api.kill(signal)
  web.kill(signal)
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
api.on('exit', (code) => code && shutdown('SIGTERM'))
