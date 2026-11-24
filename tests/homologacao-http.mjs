import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const origin = process.env.SMOKE_ORIGIN
assert.ok(origin, 'SMOKE_ORIGIN deve ser a URL validada local ou retornada pelo deploy')
const smoke = spawn(process.execPath, ['tests/http-smoke.mjs'], { stdio: 'inherit', env: process.env })
assert.equal((await once(smoke, 'exit'))[0], 0)
const publicPaths = ['/', '/produtos', '/categorias', '/carrinho', '/favoritos', '/sobre', '/contato', '/entrar', '/cadastro', '/minha-conta', '/minha-conta/enderecos', '/minha-conta/pedidos', '/produtos/estrutura-provisoria']
let home
for (const path of [...publicPaths, '/admin', '/api/admin', '/rota-inexistente']) {
  const response = await fetch(new URL(path, origin), { headers: { accept: 'text/html' } })
  assert.match(response.headers.get('x-robots-tag') || '', /noindex, nofollow/, path)
  const html = await response.text()
  assert.doesNotMatch(html, /node_modules|\/home\/|\.output-cloudflare|at fetchHandler|design-demo-notice|banner-infantil-demo|Vestido floral rosa/, path)
  if (path === '/') { home = html; assert.match(html, /<h1[\s>][\s\S]*?<\/h1>/) }
  if (path === '/entrar' || path === '/cadastro') {
    const controls = [...html.matchAll(/<input\b[^>]*type="(?:email|password)"[^>]*>/g)]
    assert.equal(controls.length, 2)
    for (const [control] of controls) assert.match(control, /\bdisabled(?:[\s=>]|$)/)
  }
  if (path.startsWith('/minha-conta')) assert.match(response.headers.get('cache-control') || '', /no-store/)
}
const assets = new Set([...home.matchAll(/(?:src|href)="((?:\/_nuxt\/|\/images\/)[^"?#]+)"/g)].map(m => m[1]))
const nuxtFiles = await readdir('.output-cloudflare/public/_nuxt')
const font = nuxtFiles.find(f => f.endsWith('.woff2'))
assert.ok(font)
assets.add('/_nuxt/' + font)
assert.ok([...assets].some(p => p.endsWith('.js')))
assert.ok([...assets].some(p => p.endsWith('.css')))
assert.ok([...assets].some(p => /\.(webp|png|jpe?g)$/.test(p)))
for (const path of assets) {
  const response = await fetch(new URL(path, origin))
  assert.equal(response.status, 200, path)
  const expected = path.endsWith('.css') ? /text\/css/ : path.endsWith('.js') ? /javascript/ : path.endsWith('.woff2') ? /font\// : /image\//
  assert.match(response.headers.get('content-type') || '', expected, path)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(resolve('.output-cloudflare/public', `.${path}`)), path)
}
console.log(`Homologação: SSR, noindex em HTML/erros, formulários desabilitados, cache privado e ${assets.size} assets idênticos ao build aprovados em ${origin}.`)
