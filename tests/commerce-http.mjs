import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { migrateLocal, runLocalWrangler } from '../scripts/d1-local.mjs'

await mkdir('.cache', { recursive: true })
const directory = await mkdtemp('.cache/commerce-http-')
const state = `${directory}/state`
let worker, exited, log = ''
try {
  await migrateLocal(state)
  await runLocalWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', state, '--command', `
    INSERT INTO categories(id,name,slug) VALUES('http-cat','Categoria de teste local','http-cat');
    INSERT INTO products(id,category_id,name,slug,price_cents,status) VALUES('http-p','http-cat','Produto exclusivo do teste HTTP','http-piece',1234,'published');
    INSERT INTO product_variants(id,product_id,sku,size,color) VALUES('http-v','http-p','HTTP-TEST','6','Azul');
    INSERT INTO inventory_movements(id,variant_id,kind,physical_delta,source,operation_ref,idempotency_key,reason) VALUES('http-stock','http-v','receipt',5,'inventory','http-test','http-stock','fixture descartável');
  `])
  const socket = createServer(); socket.listen(0, '127.0.0.1'); await once(socket, 'listening')
  const port = socket.address().port; await new Promise(resolve => socket.close(resolve))
  const origin = `http://127.0.0.1:${port}`
  const config = JSON.parse(await readFile('.output-cloudflare/server/wrangler.json', 'utf8'))
  assert.ok(!config.d1_databases && !config.r2_buckets && !config.services)
  config.main = resolve('.output-cloudflare/server', config.main)
  config.assets.directory = resolve('.output-cloudflare/server', config.assets.directory)
  config.d1_databases = [{ binding: 'DB', database_name: 'avila-kids-local', remote: false }]
  config.workers_dev = false; config.preview_urls = false
  await writeFile(`${directory}/wrangler.json`, JSON.stringify(config))
  await writeFile(`${directory}/.dev.vars`, Object.entries({ STORE_ENABLED: 'true', AUTH_ENABLED: 'true', STORE_ORIGIN: origin, WHATSAPP_PHONE: '5500000000000', BETTER_AUTH_SECRET: randomBytes(48).toString('base64url') }).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join('\n'), { mode: 0o600 })
  worker = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', `${directory}/wrangler.json`, '--local', '--persist-to', state, '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '--no-show-interactive-dev-session'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: resolve('.wrangler/logs') } })
  exited = once(worker, 'exit')
  worker.stdout.on('data', c => { log = (log + c).slice(-20000) }); worker.stderr.on('data', c => { log = (log + c).slice(-20000) })
  let ready = false
  for (let i = 0; i < 120; i++) {
    if (worker.exitCode !== null) throw new Error(log)
    try { if ((await fetch(origin + '/api/store/config')).ok) { ready = true; break } } catch { /* Own server only. */ }
    await delay(250)
  }
  assert.ok(ready, log)
  const jsonHeaders = { origin, 'content-type': 'application/json' }
  const post = (path, body, headers = {}) => fetch(origin + path, { method: 'POST', headers: { ...jsonHeaders, ...headers }, body: JSON.stringify(body) })
  const catalog = await (await fetch(origin + '/api/catalog')).json()
  assert.equal(catalog.enabled, true); assert.equal(catalog.products[0].priceCents, 1234)
  assert.doesNotMatch(JSON.stringify(catalog), /cost_cents|physical_quantity|reserved_quantity/)
  assert.match(await (await fetch(origin + '/produtos/http-piece')).text(), /Produto exclusivo do teste HTTP/)
  assert.equal((await fetch(origin + '/produtos/not-found')).status, 404)
  assert.equal((await fetch(origin + '/api/account')).status, 401)
  for (const path of ['/api/admin', '/api/admin/action', '/admin', '/admin/produtos', '/api/admin/receipt/any']) assert.equal((await fetch(origin + path)).status, 503)
  const body = { items: [{ variantId: 'http-v', quantity: 2 }], name: 'Teste HTTP', phone: '85999999999', fulfillment: 'pickup', payment: 'pix', notes: '', coupon: '', idempotencyKey: crypto.randomUUID(), totalCents: 1, customerId: 'forged' }
  assert.equal((await post('/api/store/requests', body, { origin: 'https://attacker.invalid' })).status, 403)
  const request = await post('/api/store/requests', body)
  const order = await request.json()
  assert.equal(request.status, 200, JSON.stringify(order)); assert.equal(order.status, 'draft'); assert.equal(order.totalCents, 2468)
  assert.match(order.whatsappUrl, /^https:\/\/wa.me\//)
  assert.match(order.message, /não comprova envio/)
  assert.equal((await (await post('/api/store/requests', body)).json()).id, order.id)
  assert.equal((await post('/api/store/requests', { ...body, name: 'changed' })).status, 409)
  assert.equal((await post('/api/store/requests', { ...body, notes: 'a'.repeat(20000) })).status, 413)
  const password = randomBytes(20).toString('base64url')
  const signup = await post('/api/auth/sign-up/email', { name: 'HTTP customer', email: 'http@example.invalid', password, role: 'admin' })
  const signed = await signup.json()
  assert.equal(signup.status, 200, JSON.stringify(signed))
  const cookie = signup.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
  assert.ok(cookie); assert.match(signup.headers.get('cache-control'), /no-store/)
  const accountResponse = await fetch(origin + '/api/account', { headers: { cookie } })
  const account = await accountResponse.json()
  assert.equal(accountResponse.status, 200, JSON.stringify(account)); assert.equal(account.profile.email, 'http@example.invalid')
  assert.equal(account.orders.length, 0, 'Guest order cannot be claimed by arbitrary customerId')
  const customerOrderResponse = await post('/api/store/requests', { ...body, idempotencyKey: crypto.randomUUID() }, { cookie })
  assert.equal(customerOrderResponse.status, 200, await customerOrderResponse.text())
  const linked = await (await fetch(origin + '/api/account', { headers: { cookie } })).json()
  assert.equal(linked.orders.length, 1)
  assert.equal((await post('/api/auth/update-user', { name: 'forged' }, { cookie, origin: 'https://attacker.invalid' })).status, 403)
  await post('/api/auth/sign-out', {}, { cookie })
  assert.equal((await fetch(origin + '/api/account', { headers: { cookie } })).status, 401)
  console.log('HTTP comércio aprovado: Nuxt SSR → APIs → D1 real; catálogo, 404, CSRF, corpo limitado, idempotência, WhatsApp draft, cadastro, sessão, isolamento de pedidos e admin 503. Sem navegador ou envio de mensagem.')
}
catch (error) { console.error(log); throw error }
finally {
  if (worker && worker.exitCode === null) { worker.kill('SIGINT'); const timer = setTimeout(() => worker.kill('SIGKILL'), 5000); await exited; clearTimeout(timer) }
  await rm(directory, { recursive: true, force: true })
}
