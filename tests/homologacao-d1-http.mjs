import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const origin = process.env.SMOKE_ORIGIN
assert.ok(origin, 'SMOKE_ORIGIN precisa apontar para homologação ou loopback')
const target = new URL(origin)
assert.ok((target.protocol === 'https:' && target.hostname === 'avila-kids-homologacao.mateussaraiva684.workers.dev') || (target.protocol === 'http:' && target.hostname === '127.0.0.1'), 'Destino não autorizado para este teste')
const smoke = spawn(process.execPath, ['tests/http-smoke.mjs'], { stdio: 'inherit', env: process.env })
assert.equal((await once(smoke, 'exit'))[0], 0, 'Smoke HTTP original')
const evidence = { origin, routes: [], assets: [], api: [] }
const noInternalDetails = /node_modules|\/home\/|\.output-cloudflare|at fetchHandler|"stack"\s*:|design-demo-notice|Vestido floral rosa|banner-infantil-demo/
let home
for (const path of ['/', '/produtos', '/categorias', '/carrinho', '/entrar', '/cadastro', '/minha-conta', '/admin', '/api/admin', '/rota-inexistente']) {
  const response = await fetch(new URL(path, origin), { headers: { accept: 'text/html' } })
  const html = await response.text()
  assert.doesNotMatch(html, noInternalDetails, path)
  assert.match(response.headers.get('x-robots-tag') ?? '', /noindex, nofollow/, path)
  if (path === '/') { home = html; assert.match(html, /<h1[\s>][\s\S]*?<\/h1>/) }
  if (path === '/entrar' || path === '/cadastro') {
    // O contrato é ausência de coleta: permite campo ausente ou desabilitado.
    for (const [input] of html.matchAll(/<input\b[^>]*type="(?:email|password)"[^>]*>/g)) assert.match(input, /\bdisabled(?:[\s=>]|$)/)
  }
  if (path === '/carrinho') assert.doesNotMatch(html, /Confirmar solicitação|wa\.me\//)
  evidence.routes.push({ path, status: response.status, noindex: true })
}
const config = await fetch(new URL('/api/store/config?AUTH_ENABLED=true&STORE_ENABLED=true', origin), { headers: { AUTH_ENABLED: 'true', STORE_ENABLED: 'true' } })
assert.match(config.headers.get('cache-control') ?? '', /no-store/)
assert.deepEqual(await config.json(), { ordering: false, auth: false })
const catalog = await (await fetch(new URL('/api/catalog', origin))).json()
assert.deepEqual(catalog, { enabled: false, products: [] })
assert.deepEqual(await (await fetch(new URL('/api/catalog/categories', origin))).json(), [])
for (const path of ['/api/auth/sign-up/email', '/api/auth/sign-in/email', '/api/store/requests', '/api/admin/action']) {
  const response = await fetch(new URL(path, origin), { method: 'POST', headers: { origin: target.origin, 'content-type': 'application/json' }, body: '{}' })
  const body = await response.text()
  assert.equal(response.status, 503, path)
  assert.doesNotMatch(body, noInternalDetails)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/, path)
  evidence.api.push({ path, method: 'POST', status: response.status, emptyBodyOnly: true })
}
const assets = new Set([...home.matchAll(/(?:src|href)="((?:\/_nuxt\/|\/images\/)[^"?#]+)"/g)].map(m => m[1]))
const font = (await readdir('.output-cloudflare/public/_nuxt')).find(f => f.endsWith('.woff2'))
assert.ok(font); assets.add('/_nuxt/' + font)
assert.ok([...assets].some(p => p.endsWith('.js')))
assert.ok([...assets].some(p => p.endsWith('.css')))
assert.ok([...assets].some(p => /\.(webp|png|jpe?g)$/.test(p)))
for (const path of assets) {
  const response = await fetch(new URL(path, origin))
  assert.equal(response.status, 200, path)
  const expected = path.endsWith('.css') ? /text\/css/ : path.endsWith('.js') ? /javascript/ : path.endsWith('.woff2') ? /font\// : /image\//
  assert.match(response.headers.get('content-type') ?? '', expected, path)
  const bytes = Buffer.from(await response.arrayBuffer())
  assert.deepEqual(bytes, await readFile(resolve('.output-cloudflare/public', `.${path}`)), path)
  evidence.assets.push({ path, status: response.status, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
}
if (process.env.HOMOLOGACAO_EVIDENCE_PATH) await writeFile(process.env.HOMOLOGACAO_EVIDENCE_PATH, JSON.stringify(evidence, null, 2) + '\n')
console.log(`Homologação D1: SSR/assets, noindex, APIs fechadas, flags ignorando cliente, catálogo indisponível e administração 503 aprovados em ${origin}.`)
