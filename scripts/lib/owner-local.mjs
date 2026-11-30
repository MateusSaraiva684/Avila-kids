import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'

export async function ownerLocalDatabase(state = '.wrangler/avila-d1') {
  const config = JSON.parse(await readFile('wrangler.d1.local.jsonc', 'utf8'))
  if (config.d1_databases.length !== 1 || config.d1_databases[0].remote !== false || config.d1_databases[0].database_id) throw new Error('Configuração local não aprovada; nenhuma conexão remota permitida.')
  const runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, script: 'export default {}', resourcePersistencePath: resolve(state, 'v3'), d1Databases: { DB: config.d1_databases[0].binding } }))
  return { db: await runtime.getD1Database('DB'), dispose: () => runtime.dispose() }
}
