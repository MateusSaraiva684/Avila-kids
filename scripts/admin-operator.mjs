import { readFile, lstat, realpath } from 'node:fs/promises'
import { relative } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { digest, target, validateApproval, provisionInitialAccount, privateOperatorClient, attestAndBootstrap, recoverAdminPassword } from './lib/admin-operations.mjs'
import { cloudflareOperator } from './lib/cloudflare-operator.mjs'

// Não aceita senha, token, email ou TOTP em argv/env. Terminal do proprietário exclusivamente.
async function prompt(label, hidden = false) {
  process.stderr.write(label + ': ')
  process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8')
  return new Promise((resolve, reject) => {
    let value = ''
    const finish = () => { process.stdin.removeListener('data', read); process.stdin.setRawMode(false); process.stdin.pause(); process.stderr.write('\n') }
    function read(chunk) {
      for (const c of chunk) {
        if (c === '\u0003' || c === '\u0004') { finish(); reject(new Error('Cancelado')); return }
        if (c === '\r' || c === '\n') { finish(); resolve(value); return }
        if (c === '\u007f' || c === '\b') { if (value.length) { value = value.slice(0, -1); if (!hidden) process.stderr.write('\b \b') } }
        else if (c >= ' ' && c !== '\u007f') { value += c; if (!hidden) process.stderr.write(c) }
      }
    }
    process.stdin.on('data', read)
  })
}
async function privateFile(path) {
  if (!path || !path.startsWith('/')) throw new Error('Arquivo privado deve ter caminho absoluto fora do checkout')
  const actual = await realpath(path), stat = await lstat(path)
  const inside = relative(process.cwd(), actual)
  if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o777) !== 0o600 || (process.getuid && stat.uid !== process.getuid()) || (!inside.startsWith('../') && inside !== '..')) throw new Error('Arquivo deve pertencer ao operador, modo 0600 e estar fora do checkout')
  return readFile(actual, 'utf8')
}
async function main() {
  const [action, approvalFlag, approvalPath, backupFlag, backupPath, remoteFlag, ...extra] = process.argv.slice(2)
  if (!['provision', 'bootstrap', 'recover-password'].includes(action) || approvalFlag !== '--approval' || backupFlag !== '--backup' || remoteFlag !== '--remote' || extra.length) throw new Error('Uso: admin-operator ACTION --approval /privado/aprovacao.json --backup /privado/backup.sql --remote; nenhum valor secreto em argumentos')
  if (!process.stdin.isTTY || !process.stdout.isTTY || !process.stderr.isTTY) throw new Error('Exige terminal privado interativo sem redirecionamento; nenhuma credencial foi lida')
  const approval = JSON.parse(await privateFile(approvalPath))
  validateApproval(approval, action, approval.subject)
  const backup = await privateFile(backupPath)
  if (await digest(backup) !== approval.backupSha256 || !Number.isFinite(Date.parse(approval.backupCreatedAt)) || Date.parse(approval.backupCreatedAt) < Date.now() - 900000 || Date.parse(approval.backupCreatedAt) > Date.now()) throw new Error('Backup deve ser oficial, íntegro e recente (15 minutos)')
  const restored = new DatabaseSync(':memory:')
  try { restored.exec(backup); if (restored.prepare('PRAGMA quick_check').get().quick_check !== 'ok' || restored.prepare('PRAGMA foreign_key_check').all().length || restored.prepare('SELECT count(*) AS n FROM d1_migrations').get().n !== 7) throw new Error('Backup não validado') }
  finally { restored.close() }
  const config = JSON.parse(await readFile('wrangler.homologacao.jsonc', 'utf8'))
  if (config.name !== target.worker || config.account_id !== target.accountId || config.d1_databases?.length !== 1 || config.d1_databases[0].database_id !== target.databaseId) throw new Error('Configuração de destino divergente')
  if (await prompt(`Confirme aprovação independente e destino digitando ${target.databaseName}`) !== target.databaseName) throw new Error('Não confirmado')
  const token = await prompt('API token Cloudflare do operador (D1 Edit e Workers Read nesta conta)', true)
  const api = cloudflareOperator(token)
  const identity = await api.preflight(action, approval.expectedVersionId)
  approval.operatorRef = 'cf-token:' + (await digest(identity.operatorTokenId)).slice(0, 32)
  const userId = approval.subject
  if (action === 'provision') {
    const email = (await prompt('Identificador e-mail comprovado por canal independente', true)).trim().toLowerCase()
    const name = await prompt('Nome privado do proprietário', true)
    const password = await prompt('Senha forte escolhida pelo proprietário (16–128 caracteres)', true)
    if (password !== await prompt('Repita a senha', true)) throw new Error('Senhas divergentes')
    const result = await provisionInitialAccount(api.db, { email, name, password, approval })
    // Identificador privado necessário para aprovação separada do bootstrap, somente neste TTY.
    process.stderr.write(`ID privado do candidato (guardar fora do relatório): ${result.userId}\n`)
  }
  else if (action === 'bootstrap') {
    const candidate = await api.db.prepare('SELECT email FROM auth_user WHERE id=?').bind(userId).first()
    if (!candidate) throw new Error('Candidato ausente')
    const secret = await prompt('BETTER_AUTH_SECRET persistente do gerenciador', true)
    const password = await prompt('Senha do candidato', true)
    const client = privateOperatorClient(api.db, secret)
    const login = await client.call('/sign-in/email', { email: candidate.email, password })
    if (!login.twoFactorRedirect) {
      const enrollment = await client.call('/two-factor/enable', { password })
      process.stderr.write(`IMPORTAÇÃO TOTP — somente proprietário, nunca gravar esta tela:\n${enrollment.totpURI}\nCÓDIGOS DE RECUPERAÇÃO — guardar fora do navegador:\n${enrollment.backupCodes.join('\n')}\n`)
    }
    await client.call('/two-factor/verify-totp', { code: await prompt('TOTP atual do proprietário', true), trustDevice: false })
    if (await prompt('Confirme armazenamento privado dos códigos e titularidade: digite CONFIRMO') !== 'CONFIRMO') throw new Error('Não confirmado')
    await attestAndBootstrap(api.db, { userId, approval })
  }
  else {
    const newPassword = await prompt('Nova senha escolhida pelo proprietário (16–128 caracteres)', true)
    if (newPassword !== await prompt('Repita a nova senha', true)) throw new Error('Senhas divergentes')
    await recoverAdminPassword(api.db, { userId, newPassword, totpCode: await prompt('TOTP atual — não aceita código de recuperação', true), secret: await prompt('BETTER_AUTH_SECRET persistente', true), approval })
  }
  console.log('Operação privada concluída e auditada; nenhuma flag ou versão do Worker foi alterada. Exigir novo login com senha e MFA.')
}
try { await main() }
catch { console.error('Operação não concluída. Confira aprovação/backup/destino e auditoria em canal privado; nenhuma exceção ou credencial será impressa. Não repetir escrita cegamente.'); process.exitCode = 1 }
