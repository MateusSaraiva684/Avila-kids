import { createStoreAuth, handleStoreAuth, requireAdminIdentity, requireIdentity } from '../../server/services/auth.ts'

export async function runAuthTests(db) {
  const passed = []
  const check = (value, message) => { if (!value) throw new Error(message) }
  async function test(name, fn) { try { await fn(); passed.push(name) } catch (e) { throw new Error(`${name}: ${e.message}`, { cause: e }) } }
  async function rejects(fn) { let rejected = false; try { await fn() } catch { rejected = true } check(rejected, 'Expected authorization rejection') }
  const origin = 'https://store.example.invalid'
  const auth = createStoreAuth(db, crypto.randomUUID() + crypto.randomUUID(), origin)
  const password = crypto.randomUUID() + '!Aa9'
  const jar = new Map()
  const headers = () => new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') })
  async function call(path, body, options = {}) {
    const h = headers()
    h.set('origin', options.origin ?? origin)
    h.set('cf-connecting-ip', options.ip ?? '192.0.2.25')
    if (body !== undefined) h.set('content-type', 'application/json')
    const response = await handleStoreAuth(auth, db, new Request(origin + '/api/auth' + path, { method: body === undefined ? 'GET' : 'POST', headers: h, body: body === undefined ? undefined : JSON.stringify(body) }))
    for (const c of response.headers.getSetCookie()) {
      const [pair] = c.split(';'); const n = pair.indexOf('='); const key = pair.slice(0, n)
      if (/max-age=0/i.test(c)) jar.delete(key)
      else jar.set(key, pair.slice(n + 1))
    }
    return { response, data: await response.json() }
  }
  let userId
  let enrollment
  await test('better_auth_real_signup_hash_session_secure_cookies_no_role_escalation', async () => {
    const { response, data } = await call('/sign-up/email', { name: 'Teste Auth', email: 'auth@example.invalid', password, role: 'admin', twoFactorEnabled: true })
    check(response.ok, `Signup ${response.status}: ${JSON.stringify(data)}`)
    userId = data.user.id
    check(!data.user.twoFactorEnabled, 'Cannot forge MFA flag')
    const account = await db.prepare('SELECT password FROM auth_account WHERE userId=?').bind(userId).first()
    check(account.password !== password && account.password.length > 80, 'Secure hash persisted')
    check(response.headers.getSetCookie().some(c => /httponly/i.test(c) && /secure/i.test(c) && /samesite=lax/i.test(c)), 'Secure cookie attributes')
    check(!!(await requireIdentity(auth, headers())), 'Actual D1 session')
    await rejects(() => requireAdminIdentity(db, auth, headers()))
    check(!(await db.prepare('SELECT * FROM admin_memberships WHERE user_id=?').bind(userId).first()), 'No admin from signup')
    await rejects(() => db.prepare('INSERT INTO admin_memberships(user_id) VALUES(?)').bind(userId).run())
  })
  await test('csrf_origin_and_invalid_password_rejected', async () => {
    const result = await call('/update-user', { name: 'Forged' }, { origin: 'https://attacker.invalid' })
    check(result.response.status === 403, 'Cross-origin mutation rejected')
    const wrong = await call('/sign-in/email', { email: 'auth@example.invalid', password: 'wrong-password-1234' })
    check(!wrong.response.ok, 'Bad password denied')
  })
  await test('totp_enrollment_real_code_encrypted_secret_and_backup_codes', async () => {
    const result = await call('/two-factor/enable', { password })
    check(result.response.ok, `Enable ${JSON.stringify(result.data)}`)
    enrollment = result.data
    check(enrollment.backupCodes.length > 0, 'Recovery codes')
    const code = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    const invalid = await call('/two-factor/verify-totp', { code: 'invalid' })
    check(!invalid.response.ok, 'Invalid TOTP denied')
    const verified = await call('/two-factor/verify-totp', { code })
    check(verified.response.ok, `Verify ${JSON.stringify(verified.data)}`)
    const row = await db.prepare('SELECT secret,backupCodes FROM auth_two_factor WHERE userId=?').bind(userId).first()
    check(!row.secret.includes(new URL(enrollment.totpURI).searchParams.get('secret')), 'Encrypted secret')
    check(!row.backupCodes.includes(enrollment.backupCodes[0]), 'Protected backup codes')
  })
  await test('bootstrap_revokes_existing_sessions_password_only_cannot_admin_then_real_mfa', async () => {
    // Fixture legada verificada; o novo fluxo de e-mail real é exercitado em admin-auth.mjs.
    await db.prepare('UPDATE auth_user SET emailVerified=1 WHERE id=?').bind(userId).run()
    await db.prepare('INSERT INTO admin_memberships(user_id) VALUES(?)').bind(userId).run()
    await rejects(() => requireIdentity(auth, headers()))
    const result = await call('/sign-in/email', { email: 'auth@example.invalid', password })
    check(result.response.ok && result.data.twoFactorRedirect, `MFA challenge ${JSON.stringify(result.data)}`)
    await rejects(() => requireAdminIdentity(db, auth, headers()))
    const code = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    const verified = await call('/two-factor/verify-totp', { code })
    check(verified.response.ok, `MFA login ${JSON.stringify(verified.data)}`)
    check(!!(await requireAdminIdentity(db, auth, headers())), 'Authorized with real MFA proof')
    const disabled = await call('/two-factor/disable', { password })
    check(disabled.response.status === 403, 'Admin cannot disable MFA')
  })
  await test('session_revocation_logout_and_tampered_cookie_denied', async () => {
    const validHeaders = headers()
    await call('/sign-out', {})
    await rejects(() => requireIdentity(auth, validHeaders))
    const invalid = new Headers({ cookie: '__Secure-better-auth.session_token=forged' })
    await rejects(() => requireIdentity(auth, invalid))
  })
  await test('backup_code_once_and_expired_session_denied', async () => {
    const signIn = await call('/sign-in/email', { email: 'auth@example.invalid', password }, { ip: '192.0.2.26' })
    check(signIn.data.twoFactorRedirect, 'Backup login requires challenge')
    const first = await call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[0] }, { ip: '192.0.2.26' })
    check(first.response.ok, `Backup code ${JSON.stringify(first.data)}`)
    check(!!(await requireAdminIdentity(db, auth, headers())), 'Backup code authorizes verified session')
    await call('/sign-out', {})
    await call('/sign-in/email', { email: 'auth@example.invalid', password }, { ip: '192.0.2.26' })
    const reused = await call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[0] }, { ip: '192.0.2.26' })
    check(!reused.response.ok, 'Recovery code cannot be reused')
    const second = await call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[1] }, { ip: '192.0.2.26' })
    check(second.response.ok, 'Fresh recovery code accepted')
    await db.prepare('UPDATE auth_session SET expiresAt=? WHERE userId=?').bind(new Date(Date.now() - 10000).toISOString(), userId).run()
    await rejects(() => requireIdentity(auth, headers()))
    await rejects(() => requireAdminIdentity(db, auth, headers()))
  })
  await test('persistent_login_rate_limit_and_recovery_fail_closed', async () => {
    let limited = false
    for (let i = 0; i < 7; i++) {
      const result = await call('/sign-in/email', { email: 'auth@example.invalid', password: 'invalid-password-1234' }, { ip: '192.0.2.77' })
      if (result.response.status === 429) { limited = true; break }
    }
    check(limited, 'Rate limit enforced by D1')
    const recovery = await call('/request-password-reset', { email: 'auth@example.invalid' })
    check(recovery.response.status === 503, 'No pretend email delivery')
  })
  return { passed: passed.length, tests: passed, library: 'better-auth 1.7.27', runtime: 'real D1/workerd, no mocked sessions or MFA' }
}
async function totp(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const char of base32.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(char).toString(2).padStart(5, '0')
  const secret = new Uint8Array(Math.floor(bits.length / 8))
  for (let i = 0; i < secret.length; i++) secret[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2)
  const counter = new Uint8Array(8)
  new DataView(counter.buffer).setBigUint64(0, BigInt(Math.floor(Date.now() / 30000)))
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter))
  const offset = digest[19] & 15
  return ((new DataView(digest.buffer).getUint32(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0')
}
