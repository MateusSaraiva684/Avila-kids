import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { startCloudflare } from '../scripts/preview-cloudflare.mjs'

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  return (await Promise.all(entries.map(e => e.isDirectory() ? files(`${dir}/${e.name}`) : `${dir}/${e.name}`))).flat()
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const demoFiles = await files('app/assets/design-demo')
const demoHashes = new Set(await Promise.all(demoFiles.map(async file => hash(await readFile(file)))))
const outputFiles = await files('.output-cloudflare')
for (const file of outputFiles) {
  const bytes = await readFile(file)
  assert.ok(!demoHashes.has(hash(bytes)), `Imagem demo incluída: ${file}`)
  if (/\.(m?js|json|html)$/.test(file)) {
    assert.doesNotMatch(bytes.toString(), /Vestido floral rosa|Conjunto aconchego|banner-infantil-demo/, file)
  }
}
console.log(`Isolamento: ${demoFiles.length} imagens demo ausentes de ${outputFiles.length} artefatos.`)

// Porta atribuída pelo SO; nenhum processo preexistente é encerrado.
const socket = createServer()
socket.listen(0, '127.0.0.1')
await once(socket, 'listening')
const port = socket.address().port
await new Promise(resolve => socket.close(resolve))
const origin = `http://127.0.0.1:${port}`
const worker = await startCloudflare(port, ['ignore', 'pipe', 'pipe'], true)
const exited = once(worker, 'exit')
let log = ''
for (const stream of [worker.stdout, worker.stderr]) {
  stream.on('data', chunk => { log = (log + chunk).slice(-16000) })
}
try {
  let ready = false
  for (let i = 0; i < 120; i++) {
    if (worker.exitCode !== null) throw new Error('Wrangler encerrou antes dos testes')
    try {
      const response = await fetch(origin, { signal: AbortSignal.timeout(2000) })
      if (response.status === 200) { ready = true; break }
    }
    catch { /* Aguarda somente o servidor desta execução. */ }
    await delay(250)
  }
  assert.ok(ready, 'Workers local não ficou disponível')
  console.log(`Wrangler/workerd local: ${origin}`)
  const smoke = spawn(process.execPath, ['tests/http-smoke.mjs'], {
    stdio: 'inherit', env: { ...process.env, SMOKE_ORIGIN: origin },
  })
  const [code] = await once(smoke, 'exit')
  assert.equal(code, 0, 'Smoke HTTP existente')

  const html = await (await fetch(origin)).text()
  assert.match(html, /<h1[\s>][\s\S]*?<\/h1>/)
  assert.doesNotMatch(html, /design-demo-notice|Vestido floral rosa|banner-infantil-demo/)
  const assets = new Set([...html.matchAll(/(?:src|href)="((?:\/_nuxt\/|\/images\/)[^"?#]+)"/g)].map(m => m[1]))
  assert.ok([...assets].some(p => p.endsWith('.css')), 'CSS SSR presente')
  assert.ok([...assets].some(p => p.endsWith('.js')), 'JavaScript de hidratação presente')
  assert.ok([...assets].some(p => /\.(webp|png|jpe?g)$/.test(p)), 'Marca original presente')
  const font = outputFiles.find(file => file.endsWith('.woff2') && file.includes('/public/'))
  assert.ok(font, 'Fonte local emitida')
  assets.add(font.split('/public/')[1].replace(/^/, '/'))
  for (const path of assets) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200, path)
    const contentType = response.headers.get('content-type') || ''
    assert.doesNotMatch(contentType, /text\/html/, path)
    const expected = path.endsWith('.css') ? /text\/css/ : path.endsWith('.js') ? /javascript/ : path.endsWith('.woff2') ? /font\// : /image\//
    assert.match(contentType, expected, path)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(resolve('.output-cloudflare/public', `.${path}`)), path)
  }
  for (const path of ['/admin', '/api/admin', '/api/admin/produtos', '/rota-inexistente']) {
    for (const accept of ['text/html', 'application/json']) {
      const response = await fetch(origin + path, { headers: { accept } })
      assert.equal(response.status, path === '/rota-inexistente' ? 404 : 503)
      assert.doesNotMatch(await response.text(), /node_modules|\/home\/|\.output-cloudflare|at fetchHandler|"stack"\s*:\s*"[^"\s]/)
    }
  }
  for (const path of ['/minha-conta', '/minha-conta/pedidos']) {
    assert.match((await fetch(origin + path)).headers.get('cache-control') || '', /no-store/)
  }
  console.log(`Workers: SSR, ${assets.size} assets com MIME/bytes, erros sem detalhes internos, cache privado e demo desativada com flag true aprovados.`)
}
catch (error) {
  console.error(log)
  throw error
}
finally {
  if (worker.exitCode === null) {
    worker.kill('SIGINT')
    const timer = setTimeout(() => worker.kill('SIGKILL'), 5000)
    await exited
    clearTimeout(timer)
  }
}
