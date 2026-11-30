import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, lstat, chmod } from 'node:fs/promises'
import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { target } from './lib/admin-operations.mjs'
import { cloudflareOperator } from './lib/cloudflare-operator.mjs'
import { createSingleOwner, recoverSingleOwner } from './lib/single-owner.mjs'
import { privatePrompt as ask, requirePrivateTerminal } from './lib/private-terminal.mjs'

process.umask(0o077)

// Nunca imprimir stdout/stderr dos comandos de credenciais/export; apenas metadados seguros.
async function wrangler(args) {
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_WRITE_LOGS: 'false', WRANGLER_SEND_METRICS: 'false', CI: 'true' } })
  let stdout = ''
  child.stdout.on('data', chunk => { stdout += chunk })
  child.stderr.resume()
  const [code] = await once(child, 'exit')
  if (code !== 0) throw new Error('Wrangler recusou a operação. Confira seu login/permissões em terminal privado; não repetir uma escrita sem conferir o estado.')
  return stdout
}
async function backup(local = false) {
  const folder = local ? resolve('.cache/admin-local-backups') : resolve(homedir(), '.local/share/avila-kids/backups')
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const info = await lstat(folder)
  if (!info.isDirectory() || info.isSymbolicLink() || info.uid !== process.getuid()) throw new Error('Diretório de backup privado inválido.')
  await chmod(folder, 0o700)
  const path = resolve(folder, `pre-admin-${Date.now()}-${crypto.randomUUID()}.sql`)
  await wrangler(local ? ['d1', 'export', 'DB', '--local', '--persist-to', '.wrangler/avila-d1', '--config', 'wrangler.d1.local.jsonc', '--output', path] : ['d1', 'export', target.databaseName, '--remote', '--config', 'wrangler.admin-candidate.jsonc', '--output', path])
  await chmod(path, 0o600)
  const sql = await readFile(path, 'utf8')
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(sql)
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok' || db.prepare('PRAGMA foreign_key_check').all().length || db.prepare('SELECT count(*) AS n FROM d1_migrations').get().n !== 8) throw new Error('Backup não validado; nenhuma conta ou senha alterada.')
  }
  finally { db.close() }
  console.log(local ? 'Backup do emulador local validado (0600, ignorado pelo Git).' : 'Backup oficial novo validado, fora do repositório, com permissão 0600.')
}
async function authSecret(local = false) {
  if (local) {
    const data = JSON.parse(await readFile('.cache/commerce/secret.json', 'utf8'))
    if (typeof data.secret !== 'string' || data.secret.length < 32) throw new Error('Inicie dev:commerce para preparar o emulador local.')
    return data.secret
  }
  const path = resolve(homedir(), '.local/share/avila-kids-private/better-auth.secret')
  try {
    const info = await lstat(path)
    if (!info.isFile() || info.isSymbolicLink() || (info.mode & 0o777) !== 0o600 || info.uid !== process.getuid()) throw new Error('Arquivo privado inválido')
    const key = (await readFile(path, 'utf8')).trim()
    if (key.length >= 32) return key
  }
  catch { /* O proprietário pode usar a mesma chave persistente do cofre. */ }
  return ask('Mesma BETTER_AUTH_SECRET do Worker (não gerar outra)', true)
}
let localRuntime
async function main() {
  requirePrivateTerminal()
  const action = process.argv[2]
  const local = process.argv[3] === '--local'
  if (!['create', 'recover'].includes(action) || (process.argv.length !== 3 && !(local && process.argv.length === 4))) throw new Error('Uso: npm run admin:create ou npm run admin:recover; --local opcional. Nunca inserir credenciais em argumentos.')
  const config = JSON.parse(await readFile('wrangler.admin-candidate.jsonc', 'utf8'))
  if (config.name !== target.worker || config.account_id !== target.accountId || config.d1_databases?.length !== 1 || config.d1_databases[0].database_id !== target.databaseId) throw new Error('Destino configurado incorretamente.')
  // Captura apenas em memória a autenticação oficial já autorizada do Wrangler.
  let api, actor
  if (local) {
    await wrangler(['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', '.wrangler/avila-d1', '--config', 'wrangler.d1.local.jsonc'])
    const { ownerLocalDatabase } = await import('./lib/owner-local.mjs')
    localRuntime = await ownerLocalDatabase()
    api = { db: localRuntime.db }; actor = 'operator:local'
  }
  else {
    const auth = JSON.parse(await wrangler(['auth', 'token', '--json']))
    if (!['oauth', 'api_token'].includes(auth.type) || !auth.token) throw new Error('Execute wrangler login no seu terminal privado; autenticação ausente ou incompatível.')
    api = cloudflareOperator(auth.token)
    actor = (await api.preflightOwner(auth.type)).actor
  }
  if (action === 'create' && (await api.db.prepare('SELECT (SELECT count(*) FROM admin_memberships)+(SELECT count(*) FROM admin_owner)+(SELECT count(*) FROM admin_bootstrap_claims) AS n').first()).n) throw new Error('Administrador já existe. Use npm run admin:recover se necessário.')
  console.log(local ? 'Destino confirmado: somente emulador D1 local em .wrangler/avila-d1.' : `Destino confirmado: ${target.worker} / ${target.databaseName} (${target.databaseId}).`)
  const name = action === 'create' ? await ask('Nome') : ''
  const email = (await ask('E-mail')).trim().toLowerCase()
  const password = await ask(action === 'create' ? 'Senha (16–128 caracteres)' : 'Nova senha (16–128 caracteres)', true)
  if (password !== await ask('Confirme a senha', true)) throw new Error('Senhas divergentes; nenhuma alteração executada.')
  if (password.length < 16 || password.length > 128) throw new Error('Use uma senha de 16 a 128 caracteres.')
  if (await ask(`Confirmar ${action === 'create' ? 'criação' : 'recuperação'} no banco acima? Digite SIM`) !== 'SIM') throw new Error('Cancelado.')
  await backup(local)
  if (action === 'create') {
    await createSingleOwner(api.db, { name, email, password, actor })
    console.log(`Administrador preparado. Acesse ${local ? 'http://127.0.0.1:8790' : target.origin}/entrar?destino=admin. No primeiro acesso, configure e confirme o autenticador para liberar o painel.`)
  }
  else {
    const secret = await authSecret(local)
    const code = await ask('TOTP atual do proprietário', true)
    await recoverSingleOwner(api.db, { email, newPassword: password, code, secret, actor })
    console.log('Senha redefinida; MFA preservado e sessões revogadas. Entre novamente com senha e autenticador.')
  }
}
try { await main() }
catch (error) {
  // Mensagens locais conhecidas não contêm dados privados; nunca imprimir stack/retorno de API.
  const message = String(error.message)
  console.error(/^(Use |Uso:|Execute wrangler|Administrador |Destino |Banco requer|Origem |Integridade |Senhas |Cancelado|Wrangler recusou|Backup não|Operação recusada|Já existe|Há um provisionamento|Diretório|Versão)/.test(message) ? message : 'Operação não concluída. Confira o estado remoto antes de repetir; nenhum detalhe privado será impresso.')
  process.exitCode = 1
}
finally { await localRuntime?.dispose() }
