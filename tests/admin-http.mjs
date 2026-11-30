import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { migrateLocal, runLocalWrangler } from '../scripts/d1-local.mjs'
import { resourceSampler } from './helpers/workerd-resources.mjs'
import { totp } from './helpers/auth-runtime.mjs'

await mkdir('.cache', { recursive: true })
const directory = await mkdtemp('.cache/admin-http-')
const state = `${directory}/state`
let worker, exited, log = ''
const checked = []
try {
  await migrateLocal(state)
  const password = randomBytes(24).toString('base64url')
  const userId = crypto.randomUUID(), customerId = crypto.randomUUID()
  const hash = await hashPassword(password)
  // Fixtures descartáveis por canal de operador local; nenhum cadastro público aberto.
  const now = new Date().toISOString()
  const seed = `INSERT INTO admin_owner_commands(id,action,user_id,account_id,name,email,password_hash,operator_ref) VALUES('${crypto.randomUUID()}','create','${userId}','${crypto.randomUUID()}','Fixture local','admin-http@example.invalid','${hash}','operator:local-test'); INSERT INTO auth_user(id,name,email,emailVerified,createdAt,updatedAt) VALUES('${customerId}','Cliente local','customer-http@example.invalid',0,'${now}','${now}'); INSERT INTO auth_account(id,accountId,providerId,userId,password,createdAt,updatedAt) VALUES('${crypto.randomUUID()}','${customerId}','credential','${customerId}','${hash}','${now}','${now}');`
  await writeFile(`${directory}/fixtures.sql`, seed, { mode: 0o600 })
  await runLocalWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', state, '--file', `${directory}/fixtures.sql`])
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
  await writeFile(`${directory}/.dev.vars`, Object.entries({ STORE_ENABLED: 'false', AUTH_ENABLED: 'true', ADMIN_ENABLED: 'true', STORE_ORIGIN: origin, AUTH_EMAIL_ENABLED: 'false', BETTER_AUTH_SECRET: randomBytes(48).toString('base64url') }).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join('\n'), { mode: 0o600 })
  worker = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', `${directory}/wrangler.json`, '--local', '--persist-to', state, '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '--no-show-interactive-dev-session'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: resolve('.wrangler/logs') } })
  exited = once(worker, 'exit')
  worker.stdout.on('data', c => { log = (log + c).slice(-12000) }); worker.stderr.on('data', c => { log = (log + c).slice(-12000) })
  let ready = false
  for (let i = 0; i < 120; i++) {
    if (worker.exitCode !== null) throw new Error('Local Worker exited')
    try { if ((await fetch(origin + '/api/store/config')).ok) { ready = true; break } } catch { /* Own Worker only. */ }
    await delay(250)
  }
  assert.ok(ready, 'Local Worker not ready')
  const sampler = process.env.AVILA_PROFILE_AUTH === 'true' ? await resourceSampler(worker.pid) : undefined
  const anonymous = await fetch(origin + '/api/admin')
  assert.equal(anonymous.status, 401)
  assert.equal((await fetch(origin + '/admin')).status, 401)
  assert.equal((await fetch(origin + '/api/admin/images?productId=missing')).status, 401)
  assert.equal((await fetch(origin + '/api/admin/images/action', {method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action:'sign',productId:'missing'})})).status,401)
  assert.equal((await fetch(origin+'/api/admin/products')).status,401)
  assert.equal((await fetch(origin+'/api/admin/products/action',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action:'prepare',payload:{}})})).status,401)
  checked.push('anonymous admin page/API and image/product upload refused on server')
  function browser() {
    const jar = new Map()
    const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
    return { async request(path, body, extra = {}, method = body === undefined ? 'GET' : 'POST') {
      const perform = () => fetch(origin + path, { method, headers: { cookie: cookie(), ...(body === undefined ? {} : { 'content-type': 'application/json', origin }), ...extra }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' })
      const profilePath = /^\/api\/auth\/(?:sign-up\/email|sign-in\/email|two-factor\/)/.test(path) || path === '/admin' || path === '/api/admin'
      const response = sampler && profilePath ? await sampler.measure(path, perform) : await perform()
      for (const c of response.headers.getSetCookie()) { const [pair] = c.split(';'); const n = pair.indexOf('='); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, n)); else jar.set(pair.slice(0, n), pair.slice(n + 1)) }
      return response
    } }
  }
  const owner = browser(), customer = browser()
  const signup = await owner.request('/api/auth/sign-up/email', { name: 'Fixture HTTP local', email: 'admin-http@example.invalid', password })
  assert.equal(signup.status, 403)
  assert.equal((await owner.request('/api/auth/sign-in/email', { email: 'admin-http@example.invalid', password })).status, 200)
  assert.match(userId, /^[A-Za-z0-9_-]{1,128}$/)
  assert.equal((await customer.request('/api/auth/sign-up/email', { name: 'Cliente local', email: 'customer-http@example.invalid', password, role: 'admin', emailVerified: true })).status, 403)
  await customer.request('/api/auth/sign-in/email', { email: 'customer-http@example.invalid', password })
  assert.equal((await customer.request('/api/admin')).status, 403)
  assert.equal((await customer.request('/admin')).status, 403)
  assert.equal((await customer.request('/api/admin/action', { action: 'category', payload: { name: 'forged' } })).status, 403)
  checked.push('customer cannot reach page, API or mutate role through signup')
  assert.equal((await owner.request('/api/admin')).status, 403)
  assert.equal((await owner.request('/api/admin/images/action', { action:'sign', productId:'missing' })).status,403)
  assert.equal((await owner.request('/api/admin/products/action',{action:'prepare',payload:{}})).status,403)
  assert.equal((await owner.request('/admin/configurar-mfa')).status, 200)
  assert.equal((await owner.request('/api/account/admin-enrollment')).status, 200)
  assert.equal((await customer.request('/admin/configurar-mfa')).status, 403)
  const enable = await owner.request('/api/auth/two-factor/enable', { password })
  assert.equal(enable.status, 200)
  const enrollment = await enable.json()
  const code = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
  assert.equal((await owner.request('/api/auth/two-factor/verify-totp', { code })).status, 200)
  await owner.request('/api/auth/sign-out', {})
  assert.equal((await owner.request('/api/admin')).status, 401)
  const login = await owner.request('/api/auth/sign-in/email', { email: 'admin-http@example.invalid', password })
  assert.equal(login.status, 200); assert.equal((await login.json()).twoFactorRedirect, true)
  assert.equal((await owner.request('/api/admin')).status, 401)
  assert.notEqual((await owner.request('/api/auth/two-factor/verify-totp', { code: 'invalid' })).status, 200)
  assert.equal((await owner.request('/api/auth/two-factor/verify-totp', { code: await totp(new URL(enrollment.totpURI).searchParams.get('secret')) })).status, 200)
  assert.equal((await owner.request('/api/admin/access')).status, 200)
  assert.equal((await owner.request('/api/admin/products/action',{action:'prepare',payload:{}},{origin:'https://attacker.invalid'})).status,403)
  assert.equal((await owner.request('/api/admin/products/action',{action:'prepare',payload:{}})).status,400)
  assert.equal((await owner.request('/api/admin/images/action',{action:'sign',productId:'missing'},{origin:'https://attacker.invalid'})).status,403)
  assert.equal((await owner.request('/api/admin/images/action',{action:'sign',productId:'missing'})).status,404)
  checked.push('infrastructure owner configures MFA on protected first access; logout revokes session and fresh MFA is required')
  const page = await owner.request('/admin')
  const html = await page.text()
  assert.equal(page.status, 200)
  assert.equal((await owner.request('/api/admin', undefined, { origin: 'https://attacker.invalid' })).status, 403)
  assert.equal((await owner.request('/api/admin/recover', {})).status, 404)
  assert.equal((await owner.request('/api/admin/provision', {})).status, 404)
  assert.equal((await owner.request('/api/auth/operator/recover-password', {})).status, 503)
  checked.push('public registration closed; no HTTP operator endpoints; invalid administrative origins refused')
  assert.match(page.headers.get('cache-control') ?? '', /no-store/)
  assert.match(html, /Olá, Avila!/)
  assert.match(html, /Bem-vindo ao painel da Ávila Kids/)
  assert.doesNotMatch(html, /class="store-header|class="store-layout|class="mobile-bottom-nav/)
  assert.match(html, /admin-bottom-nav/)
  assert.equal((await owner.request('/api/admin/profile')).status, 200)
  assert.equal((await customer.request('/api/admin/profile')).status, 403)
  assert.equal((await owner.request('/api/admin/orders/not-a-real-order')).status, 404)
  assert.equal((await customer.request('/api/admin/orders/not-a-real-order')).status, 403)
  assert.match(html, /Visão geral/)
  assert.doesNotMatch(html, /node_modules|\/home\/|"stack"\s*:|Demonstração/)
  const dashboard = await owner.request('/api/admin')
  assert.equal(dashboard.status, 200)
  const data = await dashboard.json()
  for (const section of ['products', 'categories', 'stock', 'orders', 'customers', 'coupons', 'logs', 'reports']) assert.ok(section in data)
  assert.deepEqual(data.products, [])
  assert.equal(data.dashboard.metrics.revenueCents, 0)
  assert.equal(data.dashboard.metrics.orderCount, 0)
  for (const section of ['produtos', 'categorias', 'estoque', 'pedidos', 'vendas', 'clientes', 'promocoes', 'banners', 'relatorios', 'configuracoes', 'historico', 'minha-conta']) {
    const sectionResponse = await owner.request('/admin/' + section)
    assert.equal(sectionResponse.status, 200, section)
    assert.doesNotMatch(await sectionResponse.text(), /class="store-header|class="store-layout/)
  }
  const invalidPeriod = await owner.request('/api/admin?from=1&to=9000000000')
  assert.equal(invalidPeriod.status, 400)
  checked.push('real Nuxt SSR dashboard and all existing sections accessible only to authorized owner')
  const csrf = await owner.request('/api/admin/action', { action: 'category', payload: { name: 'Invalid', slug: 'invalid', status: 'active' } }, { origin: 'https://attacker.invalid' })
  assert.equal(csrf.status, 403)
  const categoryResponse = await owner.request('/api/admin/action', { action: 'category', payload: { name: 'Categoria local', slug: 'admin-http-cat', status: 'active' }, actor: 'forged' })
  assert.equal(categoryResponse.status, 200)
  const category = await categoryResponse.json()
  const invalidProduct = await owner.request('/api/admin/action', { action: 'product', payload: { categoryId: category.id, name: 'Teste', slug: 'test', priceCents: 1.5, status: 'draft' } })
  assert.equal(invalidProduct.status, 400)
  async function action(name, payload) {
    const response = await owner.request('/api/admin/action', { action: name, payload })
    assert.equal(response.status, 200, `${name} HTTP action failed`)
    return response.json()
  }
  const productPayload = { categoryId: category.id, name: 'Produto HTTP', slug: 'produto-http', priceCents: 7000, costCents: 3000, promotionalPriceCents: 6500, status: 'published', imageUrl: 'https://example.invalid/produto.jpg', imageAlt: 'Foto HTTP' }
  const product = await action('product', productPayload)
  await action('product', { ...productPayload, id: product.id, name: 'Produto HTTP editado', costCents: 3200 })
  const variant = await action('variant', { productId: product.id, sku: 'HTTP-01', size: '8', color: 'Azul', status: 'active' })
  await action('stock', { variantId: variant.id, kind: 'receipt', quantity: 2, idempotencyKey: crypto.randomUUID(), operationRef: 'fixture-http-receipt', reason: 'Teste local descartável' })
  await action('settings', { name: 'Ávila Kids teste HTTP', whatsappPhone: '', address: 'Endereço de teste', hours: 'Teste', about: 'Loja de teste', customerRegistration: false, lowStockThreshold: 3 })
  const banner = await action('banner', { title: 'Banner HTTP', imageUrl: 'https://example.invalid/banner.jpg', linkPath: '/produtos', active: true })
  const savedCustomer = await action('customer', { name: 'Cliente HTTP', email: 'new-http@example.invalid' })
  await action('customer', { id: savedCustomer.id, name: 'Cliente HTTP editado', email: 'new-http@example.invalid' })
  const sale = await action('sale', { items: [{ variantId: variant.id, quantity: 1 }], fulfillment: 'pickup', payment: 'cash', idempotencyKey: crypto.randomUUID() })
  const detailsResponse = await owner.request('/api/admin/orders/' + sale.id)
  assert.equal(detailsResponse.status, 200)
  const saleDetails = await detailsResponse.json()
  assert.equal(saleDetails.items[0].quantity, 1)
  assert.equal(saleDetails.payments.length, 1)
  const populatedDashboard = await owner.request('/admin')
  assert.equal(populatedDashboard.status, 200)
  assert.match(await populatedDashboard.text(), /Vendas concluídas por dia em reais/)
  assert.equal((await owner.request('/api/auth/update-user', { name: 'Fixture local atualizada' })).status, 200)
  assert.equal((await (await owner.request('/api/admin/profile')).json()).name, 'Fixture local atualizada')
  const updated = await (await owner.request('/api/admin')).json()
  assert.equal(updated.products.find(p => p.id === product.id).cost_cents, 3200)
  assert.equal(updated.products.find(p => p.id === product.id).name, 'Produto HTTP editado')
  assert.ok(updated.banners.some(b => b.id === banner.id))
  assert.ok(updated.customers.some(c => c.id === savedCustomer.id && c.name === 'Cliente HTTP editado'))
  assert.equal(updated.settings.lowStockThreshold, 3)
  checked.push('HTTP product create/edit, cost/image, variant, stock, banner, settings and customer persist after MFA')
  assert.ok(updated.logs.some(row => row.operation === 'category.save' && row.actor_ref === userId))
  assert.deepEqual(await (await owner.request('/api/catalog')).json(), { enabled: false, products: [] })
  assert.deepEqual(await (await owner.request('/api/store/config')).json(), { ordering: false, auth: true, registration: false })
  assert.equal((await owner.request('/api/store/requests', {})).status, 503)
  assert.equal((await owner.request('/api/auth/request-password-reset', { email: 'admin-http@example.invalid' })).status, 503)
  checked.push('authorized mutation validates data/audits actor, CSRF refused, commerce and unconfigured mail stay closed')
  const addressResponse = await owner.request('/api/account/addresses', { recipient: 'Fixture local', street: 'Rua teste', number: '1', district: 'Centro', city: 'Fortaleza', region: 'CE', postalCode: '60000000' })
  assert.equal(addressResponse.status, 200)
  const address = await addressResponse.json()
  assert.equal((await customer.request(`/api/account/addresses/${address.id}`, {}, {}, 'DELETE')).status, 403)
  assert.equal((await owner.request(`/api/account/addresses/${address.id}`, {}, {}, 'DELETE')).status, 200)
  const ownData = await (await customer.request('/api/account')).json()
  assert.equal(ownData.profile.email, 'customer-http@example.invalid')
  checked.push('customer cannot mutate another account address; private reads remain scoped')
  await runLocalWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', state, '--command', `DELETE FROM admin_memberships WHERE user_id='${userId}';`])
  assert.equal((await owner.request('/api/admin')).status, 403)
  await runLocalWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', state, '--command', `UPDATE auth_session SET expiresAt='2000-01-01T00:00:00.000Z' WHERE userId='${userId}';`])
  assert.equal((await owner.request('/api/admin')).status, 401)
  checked.push('role revocation and expired session refused immediately')
  const evidence = { passed: checked.length, tests: checked, runtime: 'built Nuxt in workerd with local disposable D1', browser: false, remoteMutations: false, realEmailsSent: false }
  await writeFile('.cache/07/admin-http-result.json', JSON.stringify(evidence, null, 2))
  if (sampler) evidence.resourceSampling = await sampler.save(process.env.AVILA_PROFILE_OUTPUT ?? '.cache/admin-resources.json')
  console.log(JSON.stringify(evidence, null, 2))
}
catch (error) { console.error(log); throw error }
finally {
  if (worker && worker.exitCode === null) { worker.kill('SIGINT'); const timer = setTimeout(() => worker.kill('SIGKILL'), 5000); await exited; clearTimeout(timer) }
  await rm(directory, { recursive: true, force: true })
}
