import { hashPassword, verifyPassword, symmetricDecrypt } from 'better-auth/crypto'
import { createOTP } from '@better-auth/utils/otp'
import { base32 } from '@better-auth/utils/base32'

const refuse = () => { throw new Error('Operação recusada. Confira o proprietário, destino e estado da conta.') }
function passwordCheck(password) { if (typeof password !== 'string' || password.length < 16 || password.length > 128) throw new Error('Use uma senha de 16 a 128 caracteres.') }
function actorCheck(actor) { if (!/^cf-(user|token):[a-f0-9]{16,64}$/.test(actor ?? '') && !['operator:local-test', 'operator:local'].includes(actor)) refuse() }
export async function createSingleOwner(db, { name, email, password, actor }) {
  actorCheck(actor); passwordCheck(password)
  if (!name?.trim() || name.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '') || email !== email.trim().toLowerCase() || email.length > 254) refuse()
  if ((await db.prepare('SELECT (SELECT count(*) FROM admin_memberships)+(SELECT count(*) FROM admin_owner)+(SELECT count(*) FROM admin_bootstrap_claims) AS n').first()).n) throw new Error('Administrador inicial já existe. Não criar outra conta; use a recuperação privada.')
  const prior = await db.prepare("SELECT u.id,a.password FROM auth_user u JOIN auth_account a ON a.userId=u.id AND a.providerId='credential' WHERE u.email=?").bind(email).first()
  if (prior && !await verifyPassword({ hash: prior.password, password })) throw new Error('Já existe uma conta com este identificador. A senha precisa corresponder para retomá-la.')
  // Uma conta anteriormente provisionada é retomada, nunca substituída por uma segunda.
  const pending = await db.prepare("SELECT entity_id FROM audit_logs WHERE id='admin:operator-provision'").first()
  if (pending && pending.entity_id !== prior?.id) throw new Error('Há um provisionamento anterior. Use o mesmo identificador e senha para retomá-lo.')
  const userId = prior?.id ?? crypto.randomUUID()
  await db.prepare(`INSERT INTO admin_owner_commands(id,action,user_id,account_id,name,email,password_hash,operator_ref) VALUES(?,?,?,?,?,?,?,?)`)
    .bind(crypto.randomUUID(), prior ? 'adopt' : 'create', userId, crypto.randomUUID(), name.trim(), email, prior?.password ?? await hashPassword(password), actor).run()
  const confirmed = await db.prepare(`SELECT o.user_id FROM admin_owner o JOIN admin_memberships m ON m.user_id=o.user_id
    JOIN auth_user u ON u.id=o.user_id JOIN audit_logs a ON a.id='admin:owner:create' AND a.entity_id=u.id
    WHERE o.singleton=1 AND u.id=?`).bind(userId).first()
  if (!confirmed) throw new Error('Operação recusada. Resultado incerto; confira a auditoria antes de repetir.')
  return { created: !prior, resumed: !!prior, mfaRequired: true }
}
export async function recoverSingleOwner(db, { email, newPassword, code, secret, actor }) {
  actorCheck(actor); passwordCheck(newPassword)
  if (!/^\d{6}$/.test(code ?? '') || !secret || secret.length < 32) refuse()
  const row = await db.prepare(`SELECT u.id,a.password,f.id AS factorId,f.secret,f.lockedUntil FROM auth_user u JOIN admin_memberships m ON m.user_id=u.id
    JOIN auth_account a ON a.userId=u.id AND a.providerId='credential' JOIN auth_two_factor f ON f.userId=u.id
    WHERE u.email=? AND u.twoFactorEnabled=1 AND f.verified=1 AND (EXISTS(SELECT 1 FROM admin_owner WHERE user_id=u.id) OR EXISTS(SELECT 1 FROM admin_bootstrap_claims WHERE user_id=u.id))`).bind(email).first()
  if (!row || (row.lockedUntil && Date.parse(row.lockedUntil) > Date.now())) refuse()
  let raw
  try { raw = await symmetricDecrypt({ key: secret, data: row.secret }) } catch { refuse() }
  if (!await createOTP(raw.startsWith('base32:') ? base32.decode(raw.slice(7).toUpperCase()) : raw, { digits: 6, period: 30 }).verify(code, { window: 0 })) {
    await db.prepare(`UPDATE auth_two_factor SET failedVerificationCount=coalesce(failedVerificationCount,0)+1,lockedUntil=CASE WHEN coalesce(failedVerificationCount,0)>=4 THEN ? ELSE lockedUntil END WHERE id=?`).bind(new Date(Date.now() + 900000).toISOString(), row.factorId).run()
    await db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,'admin.owner.recovery_denied','auth_user',?,?)").bind(crypto.randomUUID(), row.id, actor).run()
    refuse()
  }
  const result = await db.prepare(`INSERT INTO admin_owner_commands(id,action,user_id,password_hash,operator_ref) SELECT ?,'recover',?,?,?
    WHERE EXISTS(SELECT 1 FROM auth_account WHERE userId=? AND providerId='credential' AND password=?)
    AND EXISTS(SELECT 1 FROM auth_two_factor WHERE id=? AND secret=? AND verified=1) RETURNING id`)
    .bind(crypto.randomUUID(), row.id, await hashPassword(newPassword), actor, row.id, row.password, row.factorId, row.secret).all()
  if (result.results.length !== 1) refuse()
  return { recovered: true, mfaPreserved: true, sessionsRevoked: true }
}
