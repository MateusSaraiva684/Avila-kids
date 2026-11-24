import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const workerConfig = '.output-cloudflare/server/wrangler.json'

export async function startCloudflare(port, stdio = 'inherit', enableDemoFlag = false) {
  const config = JSON.parse(await readFile(workerConfig, 'utf8'))
  assert.equal(config.assets?.binding, 'ASSETS')
  assert.equal(config.assets?.run_worker_first, true)
  // Esta prévia não admite bindings de serviços externos.
  for (const key of ['d1_databases', 'r2_buckets', 'kv_namespaces', 'services', 'queues', 'durable_objects']) {
    assert.ok(!config[key], `Binding não permitido nesta fase: ${key}`)
  }
  const env = {
    ...process.env,
    WRANGLER_SEND_METRICS: 'false',
    WRANGLER_LOG_PATH: resolve('.wrangler/logs'),
  }
  return spawn(process.execPath, [
    'node_modules/wrangler/bin/wrangler.js', 'dev',
    '--config', workerConfig, '--local', '--ip', '127.0.0.1',
    '--port', String(port), '--inspector-port', '0', '--no-show-interactive-dev-session',
    '--var', `NUXT_PUBLIC_ENABLE_DESIGN_DEMO:${enableDemoFlag}`,
  ], { stdio, env })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  assert.ok(args.length === 0 || (args.length === 2 && args[0] === '--port'), 'Use --port <porta>')
  const port = Number(args[1] ?? 8787)
  assert.ok(Number.isInteger(port) && port > 0 && port < 65536, 'Porta inválida')
  const child = await startCloudflare(port)
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
  child.on('error', (error) => { throw error })
  child.on('exit', code => process.exit(code ?? 1))
}
