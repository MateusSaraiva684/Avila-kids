// Somente CLI/testes; nunca importado pelo servidor Nuxt ou por rotas públicas.
import { betterAuth } from 'better-auth'
import { twoFactor } from 'better-auth/plugins/two-factor'
import { hashPassword, symmetricDecrypt } from 'better-auth/crypto'
import { createOTP } from '@better-auth/utils/otp'
import { base32 } from '@better-auth/utils/base32'

export const target = Object.freeze({ accountId: '877afdf90675948785f376de59d90ad9', databaseId: '0ec0119b-55c5-4f60-87d4-75b07d5c1607', databaseName: 'avila-kids-db', worker: 'avila-kids-homologacao', origin: 'https://avila-kids-homologacao.mateussaraiva684.workers.dev' })
const fail = () => { throw new Error('Operação privada recusada; confira autorização, candidato e estado da conta') }
export async function digest(value) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(n => n.toString(16).padStart(2, '0')).join('') }
export function validateApproval(approval, action, subject, now = Date.now()) {
  if (!approval || approval.action !== action || approval.subject !== subject || approval.accountId !== target.accountId || approval.databaseId !== target.databaseId || approval.worker !== target.worker || approval.method !== 'independent-mailbox-and-cloudflare-control-v1' || approval.ownerApproved !== true || approval.infrastructureConfirmed !== true) fail()
  for (const key of ['evidenceSha256', 'ownerApprovalSha256']) if (!/^[a-f0-9]{64}$/.test(approval[key] ?? '')) fail()
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(approval.operatorRef ?? '') || !/^[a-zA-Z0-9_-]{16,128}$/.test(approval.approvalId ?? '')) fail()
  if (!/^[a-f0-9-]{36}$/.test(approval.expectedVersionId ?? '')) fail()
  const issued = Date.parse(approval.issuedAt), expires = Date.parse(approval.expiresAt)
  if (!Number.isFinite(issued) || !Number.isFinite(expires) || issued > now || issued < now - 900000 || expires <= now || expires > issued + 900000) fail()
  return approval
}
function strongPassword(password) { if (typeof password !== 'string' || password.length < 16 || password.length > 128) fail() }
async function noAdmin(db) { if ((await db.prepare('SELECT (SELECT count(*) FROM admin_memberships)+(SELECT count(*) FROM admin_bootstrap_claims) AS n').first()).n !== 0) fail() }
export async function provisionInitialAccount(db, { email, name, password, approval }) {
  if (typeof email !== 'string' || email !== email.trim().toLowerCase() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof name !== 'string' || !name.trim() || name.length > 200) fail()
  validateApproval(approval, 'provision', await digest(email)); strongPassword(password); await noAdmin(db)
  const id = crypto.randomUUID()
  const hash = await hashPassword(password) // Mesma exportação e parâmetros usados pelo Better Auth 1.7.27.
  await db.prepare(`INSERT INTO admin_operator_commands(id,action,user_id,account_id,name,email,password_hash,operator_ref,proof_sha256)
    VALUES(?,'provision',?,?,?,?,?,?,?)`).bind(approval.approvalId, id, crypto.randomUUID(), name, email, hash, approval.operatorRef, await digest(approval.evidenceSha256 + ':' + approval.ownerApprovalSha256)).run()
  return { userId: id }
}

/** Cliente privado in-memory do plugin existente. Sem servidor HTTP, mail, logs ou senha em URL. */
export function privateOperatorClient(db, secret) {
  if (typeof secret !== 'string' || secret.length < 32) fail()
  const auth = betterAuth({ secret, baseURL: target.origin, basePath: '/api/auth', database: db,
    trustedOrigins: [target.origin], user: { modelName: 'auth_user' }, session: { modelName: 'auth_session', expiresIn: 3600, cookieCache: { enabled: false } }, account: { modelName: 'auth_account' }, verification: { modelName: 'auth_verification' },
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12, maxPasswordLength: 128 },
    plugins: [twoFactor({ issuer: 'Ávila Kids', twoFactorTable: 'auth_two_factor', skipVerificationOnEnable: false, accountLockout: { enabled: true, maxFailedAttempts: 5, durationSeconds: 900 } })], telemetry: { enabled: false }, logger: { disabled: true },
  })
  const cookies = new Map()
  return { async call(path, body) {
    if (!['/sign-in/email', '/sign-out', '/two-factor/enable', '/two-factor/verify-totp'].includes(path)) fail()
    const response = await auth.handler(new Request(target.origin + '/api/auth' + path, { method: 'POST', headers: { origin: target.origin, 'content-type': 'application/json', cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') }, body: JSON.stringify(body) }))
    for (const cookie of response.headers.getSetCookie()) { const [pair] = cookie.split(';'); const i = pair.indexOf('='); if (/max-age=0/i.test(cookie)) cookies.delete(pair.slice(0, i)); else cookies.set(pair.slice(0, i), pair.slice(i + 1)) }
    if (!response.ok) fail()
    return response.json()
  } }
}

export async function attestAndBootstrap(db, { userId, approval }) {
  validateApproval(approval, 'bootstrap', userId); await noAdmin(db)
  await db.prepare(`INSERT INTO admin_owner_attestations(singleton,user_id,approval_id,operator_ref,evidence_sha256,owner_approval_sha256,method) VALUES(1,?,?,?,?,?,?)`).bind(userId, approval.approvalId, approval.operatorRef, approval.evidenceSha256, approval.ownerApprovalSha256, approval.method).run()
  return { promoted: true, previousSessionsRevoked: true }
}

/** Cenário A apenas. Não aceita backup code ou redefinição do segundo fator. */
export async function recoverAdminPassword(db, { userId, newPassword, totpCode, secret, approval }) {
  validateApproval(approval, 'recover-password', userId); strongPassword(newPassword)
  if (!/^\d{6}$/.test(totpCode ?? '') || typeof secret !== 'string' || secret.length < 32) fail()
  const row = await db.prepare(`SELECT a.password,f.id AS factorId,f.secret,f.failedVerificationCount,f.lockedUntil FROM admin_memberships m
    JOIN admin_bootstrap_claims b ON b.user_id=m.user_id JOIN auth_user u ON u.id=m.user_id
    JOIN auth_account a ON a.userId=u.id AND a.providerId='credential' JOIN auth_two_factor f ON f.userId=u.id
    WHERE u.id=? AND u.twoFactorEnabled=1 AND f.verified=1
    AND (u.emailVerified=1 OR EXISTS(SELECT 1 FROM admin_owner_attestations x WHERE x.user_id=u.id))`).bind(userId).first()
  if (!row || (row.lockedUntil && Date.parse(row.lockedUntil) > Date.now())) fail()
  let raw
  try { raw = await symmetricDecrypt({ key: secret, data: row.secret }) } catch { fail() }
  const key = raw.startsWith('base32:') ? base32.decode(raw.slice(7).toUpperCase()) : raw
  if (!await createOTP(key, { digits: 6, period: 30 }).verify(totpCode, { window: 0 })) {
    await db.prepare(`UPDATE auth_two_factor SET failedVerificationCount=coalesce(failedVerificationCount,0)+1,
        lockedUntil=CASE WHEN coalesce(failedVerificationCount,0)>=4 THEN ? ELSE lockedUntil END WHERE id=?`).bind(new Date(Date.now() + 900000).toISOString(), row.factorId).run()
    await db.prepare(`INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,'admin.operator.recovery_denied','auth_user',?,?)`).bind(crypto.randomUUID(), userId, approval.operatorRef).run()
    fail()
  }
  const nextHash = await hashPassword(newPassword)
  const result = await db.prepare(`INSERT INTO admin_operator_commands(id,action,user_id,password_hash,operator_ref,proof_sha256)
    SELECT ?,'recover-password',?,?,?,? WHERE EXISTS(SELECT 1 FROM auth_account WHERE userId=? AND providerId='credential' AND password=?)
    AND EXISTS(SELECT 1 FROM auth_two_factor WHERE id=? AND secret=? AND verified=1 AND (lockedUntil IS NULL OR lockedUntil<=?)) RETURNING id`)
    .bind(approval.approvalId, userId, nextHash, approval.operatorRef, await digest(approval.evidenceSha256 + ':' + approval.ownerApprovalSha256), userId, row.password, row.factorId, row.secret, new Date().toISOString()).all()
  if (result.results.length !== 1) fail()
  // A trigger de mudança da senha revoga sessões/desafios/provas MFA atomicamente. Fator e backups preservados.
  return { recovered: true, mfaPreserved: true, previousSessionsRevoked: true }
}
