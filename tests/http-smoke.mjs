import assert from 'node:assert/strict'

// Run after building and starting the local production server.
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:3000'
const publicPaths = ['/', '/produtos', '/produtos/estrutura-provisoria', '/categorias', '/carrinho', '/favoritos', '/sobre', '/contato', '/entrar', '/cadastro', '/minha-conta', '/minha-conta/enderecos', '/minha-conta/pedidos']
const adminPaths = ['/admin', '/admin/', ...['produtos', 'estoque', 'pedidos', 'vendas', 'clientes', 'promocoes', 'financeiro', 'configuracoes'].map(section => `/admin/${section}`), '/ADMIN', '/%61dmin', '/admin?preview=true', '/api/admin', '/api/admin/produtos']

for (const path of publicPaths) {
  const response = await fetch(new URL(path, origin))
  assert.equal(response.status, 200, path)
  const html = await response.text()
  assert.match(html, /lang="pt-BR"/, path)
  assert.match(html, /<h1[\s>]/, path)
}
for (const path of adminPaths) {
  for (const method of ['GET', 'POST']) {
    const response = await fetch(new URL(path, origin), { method, redirect: 'manual' })
    assert.equal(response.status, 503, `${method} ${path}`)
    assert.match(response.headers.get('cache-control') || '', /no-store/, path)
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/, path)
  }
}
assert.equal((await fetch(new URL('/rota-inexistente', origin))).status, 404)
console.log(`HTTP smoke: ${publicPaths.length} public routes, ${adminPaths.length * 2} admin requests and 404 passed.`)
