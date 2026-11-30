import { target } from './admin-operations.mjs'

// Acesso ao plano de controle somente no CLI autenticado. Nunca usado por um Worker público.
export function cloudflareOperator(token, requestFetch = fetch) {
  if (!token || /\s/.test(token)) throw new Error('Credencial Cloudflare inválida')
  async function request(path, body) {
    let response
    try { response = await requestFetch('https://api.cloudflare.com/client/v4' + path, { method: body === undefined ? 'GET' : 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), redirect: 'error', signal: AbortSignal.timeout(30000) }) }
    catch { throw new Error('Cloudflare indisponível; não repetir escrita sem consultar auditoria') }
    // Não exibir response/error/SQL: parâmetros podem conter hash, fator ou identificador privado.
    if (!response.ok) throw new Error(`Cloudflare recusou a operação (HTTP ${response.status})`)
    const data = await response.json()
    if (!data.success || data.result?.some?.(r => r.success === false)) throw new Error('Operação D1 recusada; conferir estado/auditoria por canal privado')
    return data.result
  }
  const base = `/accounts/${target.accountId}`
  async function queries(statements) {
    if (statements.some(s => s.sql.includes(';')) || (statements.length > 1 && statements.some(s => !/^\s*(SELECT|PRAGMA)\b/i.test(s.sql)))) throw new Error('Escritas privadas exigem uma única instrução SQL; lote REST de escrita desativado')
    const payload = statements.map(s => ({ sql: s.sql, params: s.params }))
    return request(`${base}/d1/database/${target.databaseId}/query`, payload.length === 1 ? payload[0] : { batch: payload })
  }
  function prepare(sql, params = []) {
    return { sql, params, bind: (...values) => prepare(sql, values), async all() { return (await queries([{ sql, params }]))[0] }, async run() { return this.all() }, async first(column) { const row = (await this.all()).results[0] ?? null; return column && row ? row[column] : row } }
  }
  return {
    db: { prepare, batch: queries, async exec() { throw new Error('SQL exec desativado no operador; use uma instrução preparada') } },
    async preflightOwner(tokenType = 'oauth') {
      const identity = await request(tokenType === 'oauth' ? '/user' : '/user/tokens/verify')
      if (!identity.id || (tokenType !== 'oauth' && identity.status !== 'active')) throw new Error('Operador Cloudflare não autenticado')
      const database = await request(`${base}/d1/database/${target.databaseId}`)
      if (database.uuid !== target.databaseId || database.name !== target.databaseName) throw new Error('Destino D1 incorreto')
      const settings = await request(`${base}/workers/scripts/${target.worker}/settings`)
      const binding = settings.bindings.find(b => b.name === 'DB')
      if (binding?.id !== target.databaseId && binding?.database_id !== target.databaseId) throw new Error('Binding DB incorreto')
      if (settings.bindings.find(b => b.name === 'STORE_ORIGIN')?.text !== target.origin || !settings.bindings.some(b => b.name === 'BETTER_AUTH_SECRET' && b.type === 'secret_text')) throw new Error('Origem ou secret persistente ausente. Não gerar outra chave.')
      const results = await queries([{ sql: 'SELECT name FROM d1_migrations ORDER BY id', params: [] }, { sql: 'PRAGMA quick_check', params: [] }, { sql: 'PRAGMA foreign_key_check', params: [] }])
      if (![8, 9, 10, 11].includes(results[0].results.length) || results[0].results[7]?.name !== '0008_single_owner_store.sql' || (results[0].results.length >= 9 && results[0].results[8]?.name !== '0009_cloudinary_images.sql') || (results[0].results.length >= 10 && results[0].results[9]?.name !== '0010_quick_products.sql') || (results[0].results.length === 11 && results[0].results[10]?.name !== '0011_order_experience.sql')) throw new Error('Banco requer a migração incremental 0008 antes de usar este comando.')
      if (results[1].results[0]?.quick_check !== 'ok' || results[2].results.length) throw new Error('Integridade D1 não aprovada')
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity.id)))
      return { actor: `cf-${tokenType === 'oauth' ? 'user' : 'token'}:` + [...bytes].map(n => n.toString(16).padStart(2, '0')).join(''), settings }
    },
    async preflight(action, expectedVersionId) {
      const identity = await request('/user/tokens/verify')
      if (identity.status !== 'active' || !identity.id) throw new Error('Operador Cloudflare não autenticado')
      const database = await request(`${base}/d1/database/${target.databaseId}`)
      if (database.uuid !== target.databaseId || database.name !== target.databaseName) throw new Error('Destino D1 incorreto')
      const settings = await request(`${base}/workers/scripts/${target.worker}/settings`)
      const binding = settings.bindings.find(b => b.name === 'DB')
      if (binding?.id !== target.databaseId && binding?.database_id !== target.databaseId) throw new Error('Binding DB incorreto')
      const value = name => settings.bindings.find(b => b.name === name)?.text
      if (value('STORE_ENABLED') !== 'false') throw new Error('Comércio deve permanecer desativado')
      if (value('STORE_ORIGIN') !== target.origin || !settings.bindings.some(b => b.name === 'BETTER_AUTH_SECRET' && b.type === 'secret_text') || value('AUTH_EMAIL_ENABLED') === 'true') throw new Error('Configuração privada da versão ativa incompleta')
      if (action !== 'recover-password' && (value('AUTH_ENABLED') !== 'false' || value('ADMIN_ENABLED') !== 'false')) throw new Error('Provisionamento exige ambiente público fechado')
      const deployments = await request(`${base}/workers/scripts/${target.worker}/deployments`)
      const versions = deployments.deployments?.[0]?.versions
      if (!expectedVersionId || versions?.length !== 1 || versions[0].version_id !== expectedVersionId || versions[0].percentage !== 100) throw new Error('Versão ativa diverge da aprovação privada')
      const results = await queries([{ sql: 'SELECT name FROM d1_migrations ORDER BY id', params: [] }, { sql: 'PRAGMA quick_check', params: [] }, { sql: 'PRAGMA foreign_key_check', params: [] }])
      const expected = ['0001_initial_schema.sql', '0002_stock_invariants.sql', '0003_commerce.sql', '0004_auth.sql', '0005_reservation_extension.sql', '0006_admin_bootstrap.sql', '0007_operator_identity.sql']
      if (JSON.stringify(results[0].results.map(r => r.name)) !== JSON.stringify(expected) || results[1].results[0]?.quick_check !== 'ok' || results[2].results.length) throw new Error('Migrações/integridade não aprovadas para operação privada')
      return { operatorTokenId: identity.id }
    },
  }
}
