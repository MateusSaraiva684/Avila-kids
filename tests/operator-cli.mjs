import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'

// Sem arquivo real, rede, secret ou TTY: deve recusar antes de ler qualquer entrada privada.
const result = spawnSync(process.execPath, ['scripts/admin-operator.mjs', 'recover-password', '--approval', '/private/not-read.json', '--backup', '/private/not-read.sql', '--remote'], { encoding: 'utf8' })
assert.equal(result.status, 1)
assert.equal(result.stdout, '')
assert.match(result.stderr, /Operação não concluída/)
assert.doesNotMatch(result.stderr, /API token|Senha|TOTP atual|BETTER_AUTH_SECRET/)
for (const action of ['create', 'recover']) {
  const owner = spawnSync(process.execPath, ['scripts/admin-owner.mjs', action], { encoding: 'utf8' })
  assert.equal(owner.status, 1)
  assert.equal(owner.stdout, '')
  assert.match(owner.stderr, /terminal privado/)
  assert.doesNotMatch(owner.stderr, /API token|TOTP atual|Senha/)
}
await mkdir('.cache/09', { recursive: true })
await writeFile('.cache/09/operator-cli.json', JSON.stringify({ passed: true, nonInteractiveRefused: true, credentialsRequested: false, networkUsed: false }, null, 2) + '\n')
console.log('CLI privado: execução não interativa recusada antes de credenciais/arquivos/rede.')
