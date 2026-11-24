import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const d1Config = 'wrangler.d1.local.jsonc'
export const localState = '.wrangler/avila-d1'
export async function runLocalWrangler(args) {
  const config = JSON.parse(await readFile(d1Config, 'utf8'))
  assert.equal(config.d1_databases.length, 1)
  assert.equal(config.d1_databases[0].remote, false)
  assert.ok(!config.d1_databases[0].database_id)
  assert.ok(!args.includes('--remote'))
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args, '--config', d1Config], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: resolve('.wrangler/logs'), CI: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', chunk => { log += chunk })
  child.stderr.on('data', chunk => { log += chunk })
  const [code] = await once(child, 'exit')
  if (code !== 0) throw new Error(`Wrangler local exit ${code}: ${log}`)
  return log
}

export async function migrateLocal(state = localState) {
  console.log(`D1 exclusivamente local: DB / ${state}`)
  return runLocalWrangler(['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state])
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length, 2, 'Este comando não aceita opções remotas ou config alternativa')
  console.log(await migrateLocal())
}
