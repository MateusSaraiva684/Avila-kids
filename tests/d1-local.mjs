import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { d1Config, migrateLocal } from '../scripts/d1-local.mjs'

await mkdir('.wrangler', { recursive: true })
await mkdir('.cache/d1-04b', { recursive: true })
const state = await mkdtemp('.wrangler/d1-test-')
let worker
let exited
try {
  const applied = await migrateLocal(state)
  const reapplied = await migrateLocal(state)
  await writeFile('.cache/d1-04b/migrations.log', `${applied}\n${reapplied}`)
  assert.match(reapplied, /No migrations to apply/)
  const socket = createServer()
  socket.listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise(resolve => socket.close(resolve))
  worker = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', d1Config,
    '--local', '--persist-to', state, '--ip', '127.0.0.1', '--port', String(port),
    '--inspector-port', '0', '--no-show-interactive-dev-session'], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: resolve('.wrangler/logs') },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  exited = once(worker, 'exit')
  let log = ''
  worker.stdout.on('data', chunk => { log += chunk })
  worker.stderr.on('data', chunk => { log += chunk })
  const origin = `http://127.0.0.1:${port}`
  let ready = false
  for (let i = 0; i < 120; i++) {
    if (worker.exitCode !== null) throw new Error(log)
    try {
      if ((await fetch(origin + '/health', { signal: AbortSignal.timeout(1000) })).ok) { ready = true; break }
    }
    catch { /* Aguarda apenas a instância própria. */ }
    await delay(250)
  }
  assert.ok(ready, log)
  const operatorOnly = process.argv[2] === '--operator-only'
  const ownerOnly = process.argv[2] === '--owner-only'
  const response = await fetch(origin + (ownerOnly ? '/run-owner-tests' : operatorOnly ? '/run-operator-tests' : '/run-tests'), { method: 'POST', signal: AbortSignal.timeout(60000) })
  const results = await response.json()
  await writeFile(ownerOnly ? '.cache/11/owner-tests.json' : operatorOnly ? '.cache/09/operator-tests.json' : '.cache/d1-04b/results.json', JSON.stringify(results, null, 2))
  assert.equal(response.status, 200, JSON.stringify(results))
  console.log(JSON.stringify(results, null, 2))
}
finally {
  if (worker && worker.exitCode === null) {
    worker.kill('SIGINT')
    const timer = setTimeout(() => worker.kill('SIGKILL'), 5000)
    await exited
    clearTimeout(timer)
  }
  await rm(state, { recursive: true, force: true })
}
