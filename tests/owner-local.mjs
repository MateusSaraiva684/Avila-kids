import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { hashPassword } from 'better-auth/crypto'
import { migrateLocal, runLocalWrangler } from '../scripts/d1-local.mjs'
import { ownerLocalDatabase } from '../scripts/lib/owner-local.mjs'
import { createSingleOwner } from '../scripts/lib/single-owner.mjs'

const state = await mkdtemp('.cache/11/owner-local-')
let runtime
try {
  await migrateLocal(state)
  runtime = await ownerLocalDatabase(state)
  const db = runtime.db, password = crypto.randomUUID() + 'Aa9!', id = crypto.randomUUID(), now = new Date().toISOString()
  assert.equal((await db.prepare('SELECT count(*) AS n FROM d1_migrations').first()).n, 11)
  await db.batch([
    db.prepare('INSERT INTO auth_user(id,name,email,createdAt,updatedAt) VALUES(?,?,?,?,?)').bind(id, 'Local resume fixture', 'resume11@example.invalid', now, now),
    db.prepare("INSERT INTO auth_account(id,accountId,providerId,userId,password,createdAt,updatedAt) VALUES(?,?,'credential',?,?,?,?)").bind(crypto.randomUUID(), id, id, await hashPassword(password), now, now),
    db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES('admin:operator-provision','admin.operator.provision','auth_user',?,'operator:local-test')").bind(id),
  ])
  await assert.rejects(() => createSingleOwner(db, { name: 'Local owner', email: 'resume11@example.invalid', password: 'wrong-password-12345', actor: 'operator:local' }))
  assert.equal((await db.prepare('SELECT count(*) AS n FROM admin_memberships').first()).n, 0)
  const result = await createSingleOwner(db, { name: 'Local owner', email: 'resume11@example.invalid', password, actor: 'operator:local' })
  assert.equal(result.resumed, true)
  assert.equal((await db.prepare('SELECT count(*) AS n FROM auth_user').first()).n, 1)
  const output = await runLocalWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', state, '--command', 'SELECT count(*) AS owner_count FROM admin_owner', '--json'])
  assert.match(output, /"owner_count":\s*1/)
  console.log('Emulador compartilhado com Wrangler confirmado; conta anterior retomada com senha correta, sem duplicação. Nenhum acesso remoto.')
}
finally { await runtime?.dispose(); await rm(state, { recursive: true, force: true }) }
