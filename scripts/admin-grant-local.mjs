import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { localState, runLocalWrangler } from './d1-local.mjs'
const target = JSON.parse(await readFile('wrangler.homologacao.jsonc', 'utf8'))
assert.equal(target.name, 'avila-kids-homologacao')
assert.equal(target.account_id, '877afdf90675948785f376de59d90ad9')
assert.equal(target.d1_databases?.[0]?.database_id, '0ec0119b-55c5-4f60-87d4-75b07d5c1607')
const userId = process.argv[2]
assert.equal(process.argv.length, 3, 'Uso: npm run admin:grant:local -- USER_ID (sem senha)')
assert.match(userId, /^[a-zA-Z0-9_-]{1,128}$/, 'ID de usuário inválido')
// A entrada validada não pode conter delimitadores SQL. Apenas banco emulado local.
console.log(await runLocalWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', localState, '--command', `INSERT INTO admin_bootstrap_claims(singleton,user_id,actor_ref) VALUES(1,'${userId}','owner:local-bootstrap')`]))
console.log('Bootstrap local de uso único registrado; exige e-mail e TOTP verificados. Sessões revogadas. Faça novo login com MFA. A interface administrativa continua em 503.')
