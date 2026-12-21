import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Include dirty source changes so separate local builds have distinguishable identities.
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version
let revision = 'local'
try { revision = execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim() } catch { /* Source archives have no Git metadata. */ }
const fingerprint = createHash('sha256').update(readFileSync(new URL('./src/App.tsx', import.meta.url))).update(new Date().toISOString()).digest('hex').slice(0, 6)
// https://vite.dev/config/
export default defineConfig({
  define: { __TV7_BUILD__: JSON.stringify(`${version} · ${revision}-${fingerprint}`) },
  plugins: [react()],
})
