import { createStoreAuth, handleStoreAuth, requireAdminIdentity, requireIdentity } from '../../server/services/auth.ts'
import { bootstrapFirstAdmin } from '../../server/services/admin-bootstrap.ts'
import { authClient, localMailTransport, totp } from '../helpers/auth-runtime.mjs'

export async function runAdministrativeAuthTests(db) {
  const passed = []
  const check = (condition, message) => { if (!condition) throw new Error(message) }
  const eq = (a, b) => check(JSON.stringify(a) === JSON.stringify(b), `Unexpected security result: ${JSON.stringify(a)} / ${JSON.stringify(b)}`)
  async function test(name, run) { try { await run(); passed.push(name) } catch (e) { throw new Error(`${name}: ${e.message}`, { cause: e }) } }
  async function rejects(fn) { let rejected = false; try { await fn() } catch { rejected = true } check(rejected, 'Expected operation to be refused') }
  function ok(result) { check(result.response.ok, `Auth operation returned HTTP ${result.response.status}, code=${String(result.data?.code ?? 'none')}`); return result.data }
  const secret = crypto.randomUUID() + crypto.randomUUID()
  const origin = 'https://admin-test.example.invalid'
  const mail = localMailTransport()
  const auth = createStoreAuth(db, secret, origin, { mail: mail.transport })
  const owner = authClient(auth, db, handleStoreAuth, origin, '192.0.2.100')
  const client = authClient(auth, db, handleStoreAuth, origin, '192.0.2.101')
  const password = crypto.randomUUID() + 'Aa!9'
  let ownerId, clientId, enrollment
  const tokenFor = (kind, email) => {
    const message = mail.messages.filter(m => m.kind === kind && m.to === email).at(-1)
    check(!!message, 'Expected in-memory local email')
    const url = new URL(message.url)
    check(url.origin === origin && !url.search, 'Token restricted to origin and URL fragment')
    return new URLSearchParams(url.hash.slice(1)).get('token')
  }
  await test('signup_unverified_email_and_payload_cannot_create_admin_or_mfa', async () => {
    ownerId = ok(await owner.call('/sign-up/email', { name: 'Operador local', email: 'owner07@example.invalid', password, role: 'admin', emailVerified: true, twoFactorEnabled: true })).user.id
    clientId = ok(await client.call('/sign-up/email', { name: 'Cliente local', email: 'client07@example.invalid', password, role: 'admin' })).user.id
    const row = await db.prepare('SELECT emailVerified,twoFactorEnabled FROM auth_user WHERE id=?').bind(ownerId).first()
    eq(row.emailVerified, 0); eq(row.twoFactorEnabled, 0)
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
    await rejects(() => requireAdminIdentity(db, auth, new Headers()))
    await rejects(() => bootstrapFirstAdmin(db, ownerId, 'operator:local-test'))
    eq((await db.prepare('SELECT count(*) AS n FROM admin_bootstrap_claims').first()).n, 0)
  })
  await test('totp_real_enrollment_still_cannot_bootstrap_unverified_email', async () => {
    enrollment = ok(await owner.call('/two-factor/enable', { password }))
    const failed = await owner.call('/two-factor/verify-totp', { code: 'invalid' })
    check(!failed.response.ok, 'Invalid TOTP denied')
    const code = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    ok(await owner.call('/two-factor/verify-totp', { code }))
    await rejects(() => bootstrapFirstAdmin(db, ownerId, 'operator:local-test'))
    eq((await db.prepare('SELECT count(*) AS n FROM admin_memberships').first()).n, 0)
  })
  await test('email_verified_by_better_auth_and_bootstrap_once_atomic_revokes_sessions', async () => {
    const token = tokenFor('verify', 'owner07@example.invalid')
    const wrongOrigin = await owner.call('/verify-email', { token }, { origin: 'https://attacker.invalid' })
    eq(wrongOrigin.response.status, 403)
    ok(await owner.call('/verify-email', { token }))
    eq((await db.prepare('SELECT emailVerified FROM auth_user WHERE id=?').bind(ownerId).first()).emailVerified, 1)
    const before = owner.headers()
    const outcomes = await Promise.allSettled([bootstrapFirstAdmin(db, ownerId, 'operator:local-test'), bootstrapFirstAdmin(db, ownerId, 'operator:local-test')])
    eq(outcomes.filter(r => r.status === 'fulfilled').length, 1)
    await rejects(() => requireIdentity(auth, before))
    eq((await db.prepare('SELECT count(*) AS n FROM auth_session WHERE userId=?').bind(ownerId).first()).n, 0)
    eq((await db.prepare('SELECT count(*) AS n FROM admin_bootstrap_claims').first()).n, 1)
    await rejects(() => db.prepare('DELETE FROM admin_bootstrap_claims').run())
    await rejects(() => db.prepare('UPDATE admin_bootstrap_claims SET actor_ref=?').bind('attacker').run())
  })
  await test('promoted_owner_requires_new_password_and_mfa_customer_role_is_denied', async () => {
    const login = ok(await owner.call('/sign-in/email', { email: 'owner07@example.invalid', password }))
    check(login.twoFactorRedirect, 'Fresh MFA challenge required')
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
    const code = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    ok(await owner.call('/two-factor/verify-totp', { code }, { ip: '192.0.2.102' }))
    check(!!(await requireAdminIdentity(db, auth, owner.headers())), 'Full MFA grants admin identity')
    const roleMutation = await client.call('/update-user', { name: 'Cliente local', role: 'admin', emailVerified: true, twoFactorEnabled: true })
    check([200, 400].includes(roleMutation.response.status), 'Forbidden fields ignored or rejected')
    await rejects(() => requireAdminIdentity(db, auth, client.headers()))
    await rejects(() => bootstrapFirstAdmin(db, clientId, 'operator:local-test'))
    const disable = await owner.call('/two-factor/disable', { password })
    eq(disable.response.status, 403)
  })
  await test('password_recovery_invalid_expired_used_and_concurrent_tokens_sessions_revoked', async () => {
    const person = authClient(auth, db, handleStoreAuth, origin, '192.0.2.104')
    const email = 'reset07@example.invalid'
    const id = ok(await person.call('/sign-up/email', { name: 'Recuperação local', email, password })).user.id
    const oldHeaders = person.headers()
    const known = await person.call('/request-password-reset', { email })
    const unknown = await person.call('/request-password-reset', { email: 'missing07@example.invalid' })
    eq(known.response.status, 200); eq(known.data, unknown.data)
    const expiryToken = tokenFor('reset', email)
    const stored = await db.prepare('SELECT expiresAt FROM auth_verification WHERE identifier=?').bind(`reset-password:${expiryToken}`).first()
    check(new Date(stored.expiresAt).getTime() <= Date.now() + 901000, 'Expiry is 15 minutes')
    const nextPassword = crypto.randomUUID() + 'Aa!9'
    eq((await person.call('/reset-password', { token: 'invalid-token', newPassword: nextPassword })).response.status, 400)
    await db.prepare('UPDATE auth_verification SET expiresAt=? WHERE identifier=?').bind(new Date(Date.now() - 10000).toISOString(), `reset-password:${expiryToken}`).run()
    eq((await person.call('/reset-password', { token: expiryToken, newPassword: nextPassword })).response.status, 400)
    ok(await person.call('/request-password-reset', { email }))
    const token = tokenFor('reset', email)
    eq((await person.call(`/reset-password?token=${encodeURIComponent(token)}`, { newPassword: nextPassword }, { ip: '192.0.2.118' })).response.status, 400)
    eq((await person.call('/reset-password', { token, newPassword: 'short' }, { ip: '192.0.2.117' })).response.status, 400)
    ok(await person.call('/reset-password', { token, newPassword: nextPassword }))
    await rejects(() => requireIdentity(auth, oldHeaders))
    eq((await person.call('/reset-password', { token, newPassword: password }, { ip: '192.0.2.116' })).response.status, 400)
    check(!(await person.call('/sign-in/email', { email, password })).response.ok, 'Old password refused')
    ok(await person.call('/sign-in/email', { email, password: nextPassword }))
    ok(await person.call('/request-password-reset', { email }, { ip: '192.0.2.107' }))
    const concurrentToken = tokenFor('reset', email)
    const outcomes = await Promise.all([person.call('/reset-password', { token: concurrentToken, newPassword: crypto.randomUUID() + 'Aa!9' }, { ip: '192.0.2.105' }), person.call('/reset-password', { token: concurrentToken, newPassword: crypto.randomUUID() + 'Aa!9' }, { ip: '192.0.2.106' })])
    eq(outcomes.filter(r => r.response.ok).length, 1)
    eq(outcomes.find(r => !r.response.ok).response.status, 400)
    eq((await db.prepare('SELECT count(*) AS n FROM auth_session WHERE userId=?').bind(id).first()).n, 0)
    eq((await db.prepare("SELECT count(*) AS n FROM audit_logs WHERE entity_id=? AND operation='auth.password.reset'").bind(id).first()).n, 2)
  })
  await test('reset_owner_does_not_remove_mfa_and_invalidates_pending_challenge', async () => {
    await owner.call('/sign-out', {})
    ok(await owner.call('/sign-in/email', { email: 'owner07@example.invalid', password }, { ip: '192.0.2.108' }))
    ok(await owner.call('/request-password-reset', { email: 'owner07@example.invalid' }, { ip: '192.0.2.108' }))
    const token = tokenFor('reset', 'owner07@example.invalid')
    const nextPassword = crypto.randomUUID() + 'Aa!9'
    ok(await owner.call('/reset-password', { token, newPassword: nextPassword }, { ip: '192.0.2.108' }))
    const code = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    check(!(await owner.call('/two-factor/verify-totp', { code }, { ip: '192.0.2.108' })).response.ok, 'Pre-reset challenge invalidated')
    const login = ok(await owner.call('/sign-in/email', { email: 'owner07@example.invalid', password: nextPassword }, { ip: '192.0.2.108' }))
    check(login.twoFactorRedirect, 'MFA remains mandatory after reset')
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
    ok(await owner.call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[0] }, { ip: '192.0.2.108' }))
    check(!!(await requireAdminIdentity(db, auth, owner.headers())), 'Recovery code grants only a valid MFA session')
    await owner.call('/sign-out', {})
    ok(await owner.call('/sign-in/email', { email: 'owner07@example.invalid', password: nextPassword }, { ip: '192.0.2.109' }))
    check(!(await owner.call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[0] }, { ip: '192.0.2.109' })).response.ok, 'Backup code cannot be reused')
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
  })
  await test('recovery_cross_origin_redirects_rate_limit_and_delivery_failure_do_not_enumerate', async () => {
    const evil = await client.call('/request-password-reset', { email: 'client07@example.invalid', redirectTo: 'https://attacker.invalid/reset' })
    eq(evil.response.status, 403)
    const csrf = await client.call('/request-password-reset', { email: 'client07@example.invalid' }, { origin: 'https://attacker.invalid' })
    eq(csrf.response.status, 403)
    const failing = createStoreAuth(db, secret, origin, { mail: { async send() { throw new Error('private-transport-error-not-for-response') } } })
    const failingClient = authClient(failing, db, handleStoreAuth, origin, '192.0.2.111')
    const known = await failingClient.call('/request-password-reset', { email: 'client07@example.invalid' })
    const unknown = await failingClient.call('/request-password-reset', { email: 'unknown-delivery07@example.invalid' })
    eq(known.response.status, 200); eq(known.data, unknown.data)
    check(!JSON.stringify(known.data).includes('private-transport'), 'No provider error disclosure')
    let limited = false
    for (let i = 0; i < 6; i++) {
      const result = await client.call('/request-password-reset', { email: 'rate07@example.invalid' }, { ip: '192.0.2.112' })
      if (result.response.status === 429) { limited = true; break }
    }
    check(limited, 'Recovery rate limit')
  })
  await test('workers_background_delivery_does_not_change_recovery_response_timing', async () => {
    const pending = []
    let deliver
    const delivered = new Promise(resolve => { deliver = resolve })
    const backgroundAuth = createStoreAuth(db, secret, origin, { mail: { async send() { await delivered } }, waitUntil: operation => pending.push(operation) })
    const backgroundClient = authClient(backgroundAuth, db, handleStoreAuth, origin, '192.0.2.115')
    const response = await backgroundClient.call('/request-password-reset', { email: 'client07@example.invalid' })
    eq(response.response.status, 200)
    check(pending.length === 1, 'Mail is tied to Workers waitUntil')
    deliver(); await Promise.all(pending)
  })
  return { passed: passed.length, tests: passed, email: 'in-memory test transport only; no real messages sent', bootstrap: 'local disposable D1 only' }
}
