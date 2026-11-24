import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { migrateLocal, localState } from './d1-local.mjs'

assert.equal(process.argv.length, 2, 'Este comando não aceita flags ou execução remota')
const config = JSON.parse(await readFile('.output-cloudflare/server/wrangler.json', 'utf8'))
assert.equal(config.assets.binding, 'ASSETS')
assert.ok(!config.d1_databases && !config.r2_buckets && !config.services)
const folder = '.cache/commerce'
await mkdir(folder, { recursive: true })
const varsPath = `${folder}/.dev.vars`
let secret
try { secret = JSON.parse(await readFile(`${folder}/secret.json`, 'utf8')).secret }
catch { secret = randomBytes(48).toString('base64url'); await writeFile(`${folder}/secret.json`, JSON.stringify({ secret }), { mode: 0o600 }) }
const origin = 'http://127.0.0.1:8790'
const vars = { BETTER_AUTH_SECRET: secret, STORE_ENABLED: 'true', STORE_ORIGIN: origin, AUTH_ENABLED: process.env.AVILA_LOCAL_AUTH === 'true' ? 'true' : 'false', ADMIN_ENABLED: process.env.AVILA_LOCAL_ADMIN === 'true' ? 'true' : 'false', WHATSAPP_PHONE: process.env.AVILA_LOCAL_WHATSAPP_PHONE ?? '' }
await writeFile(varsPath, Object.entries(vars).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join('\n'), { mode: 0o600 })
const localConfig = { ...config, name: 'avila-kids-commerce-local', main: resolve('.output-cloudflare/server', config.main), assets: { ...config.assets, directory: resolve('.output-cloudflare/server', config.assets.directory) }, workers_dev: false, preview_urls: false, d1_databases: [{ binding: 'DB', database_name: 'avila-kids-local', remote: false, migrations_dir: resolve('server/database/migrations') }] }
await writeFile(`${folder}/wrangler.json`, JSON.stringify(localConfig, null, 2))
console.log(await migrateLocal())
console.log(`Loja local: ${origin}; admin opt-in: ${vars.ADMIN_ENABLED}; autenticação: ${vars.AUTH_ENABLED}`)
const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', `${folder}/wrangler.json`, '--local', '--persist-to', localState, '--ip', '127.0.0.1', '--port', '8790', '--inspector-port', '0', '--no-show-interactive-dev-session'], { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: resolve('.wrangler/logs') } })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
child.on('exit', code => process.exit(code ?? 1))
