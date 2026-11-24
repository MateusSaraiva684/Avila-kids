import { provisionInitialAccount, privateOperatorClient, attestAndBootstrap, recoverAdminPassword, digest, target } from '../../scripts/lib/admin-operations.mjs'
import { createStoreAuth, handleStoreAuth, requireAdminIdentity, requireIdentity } from '../../server/services/auth.ts'
import { authClient, totp } from '../helpers/auth-runtime.mjs'

export async function runOperatorTests(db) {
  const passed = []
  const check = (value, message) => { if (!value) throw new Error(message) }
  async function test(name, run) { try { await run(); passed.push(name) } catch (error) { throw new Error('Operator test failed: ' + name + ' (' + String(error.message).replace(/[a-f0-9]{32,}/gi, '[redacted]') + ')', { cause: error }) } }
  async function rejects(run) { let refused = false; try { await run() } catch { refused = true } check(refused, 'Expected refusal') }
  const approval = (action, subject) => ({ action, subject, accountId: target.accountId, databaseId: target.databaseId, worker: target.worker, expectedVersionId: crypto.randomUUID(), method: 'independent-mailbox-and-cloudflare-control-v1', ownerApproved: true, infrastructureConfirmed: true, operatorRef: 'operator:local-disposable-test', approvalId: crypto.randomUUID(), evidenceSha256: 'a'.repeat(64), ownerApprovalSha256: 'b'.repeat(64), issuedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 600000).toISOString() })
  const password = crypto.randomUUID() + 'Aa!9', nextPassword = crypto.randomUUID() + 'Aa!9'
  const email = 'operator09@example.invalid', secret = crypto.randomUUID() + crypto.randomUUID()
  let userId, enrollment, recoveryApproval, customerId
  const auth = createStoreAuth(db, secret, target.origin, { closedRegistration: true })
  const owner = authClient(auth, db, handleStoreAuth, target.origin, '192.0.2.129')
  const count = async () => (await db.prepare('SELECT count(*) AS n FROM auth_user').first()).n
  await test('private_provision_requires_independent_approval_target_expiry_and_strong_password', async () => {
    const subject = await digest(email), valid = approval('provision', subject)
    for (const invalid of [undefined, { ...valid, ownerApproved: false }, { ...valid, infrastructureConfirmed: false }, { ...valid, databaseId: 'another-project' }, { ...valid, subject: 'another-candidate' }, { ...valid, expiresAt: '2000-01-01T00:00:00Z' }]) await rejects(() => provisionInitialAccount(db, { email, name: 'Local only', password, approval: invalid }))
    await rejects(() => provisionInitialAccount(db, { email, name: 'Local only', password: 'weak', approval: valid }))
    check(await count() === 0, 'Denied operations cannot create users')
    userId = (await provisionInitialAccount(db, { email, name: 'Local owner fixture', password, approval: valid })).userId
    check((await db.prepare('SELECT emailVerified FROM auth_user WHERE id=?').bind(userId).first()).emailVerified === 0, 'No forged email verification')
  })
  await test('private_provision_singleton_hash_compatible_with_real_better_auth_and_signup_closed', async () => {
    const otherApproval = approval('provision', await digest('another09@example.invalid'))
    await rejects(() => provisionInitialAccount(db, { email: 'another09@example.invalid', name: 'Local', password, approval: otherApproval }))
    check(await count() === 1, 'No extra initial account after rollback')
    check((await owner.call('/sign-up/email', { email: 'public09@example.invalid', name: 'Public', password })).response.status === 403, 'Public signup refused')
    check(!(await owner.call('/sign-in/email', { email, password: 'incorrect-password' })).response.ok, 'Wrong password denied')
    check((await owner.call('/sign-in/email', { email, password })).response.ok, 'Library hash compatible')
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
  })
  await test('private_mfa_enrollment_uses_better_auth_actual_totp_and_no_flag_only_bootstrap', async () => {
    const client = privateOperatorClient(db, secret)
    await client.call('/sign-in/email', { email, password })
    enrollment = await client.call('/two-factor/enable', { password })
    await rejects(() => attestAndBootstrap(db, { userId, approval: approval('bootstrap', userId) }))
    await rejects(() => client.call('/two-factor/verify-totp', { code: 'invalid', trustDevice: false }))
    await client.call('/two-factor/verify-totp', { code: await totp(new URL(enrollment.totpURI).searchParams.get('secret')), trustDevice: false })
  })
  await test('independent_attestation_bootstrap_once_audited_revokes_sessions_email_stays_unverified', async () => {
    await rejects(() => attestAndBootstrap(db, { userId, approval: { ...approval('bootstrap', userId), ownerApproved: false } }))
    await attestAndBootstrap(db, { userId, approval: approval('bootstrap', userId) })
    await rejects(() => attestAndBootstrap(db, { userId, approval: approval('bootstrap', userId) }))
    await rejects(() => db.prepare('DELETE FROM admin_owner_attestations').run())
    check((await db.prepare('SELECT emailVerified FROM auth_user WHERE id=?').bind(userId).first()).emailVerified === 0, 'Email not falsely marked')
    check((await db.prepare('SELECT count(*) AS n FROM auth_session WHERE userId=?').bind(userId).first()).n === 0, 'Old sessions revoked')
    check((await db.prepare("SELECT count(*) AS n FROM audit_logs WHERE operation IN ('admin.owner.attested','admin.operator.provision')").first()).n === 2, 'Attestation/provision audited')
  })
  await test('fresh_password_totp_session_required_no_trusted_device_or_header_escalation', async () => {
    check((await owner.call('/sign-in/email', { email, password })).data.twoFactorRedirect, 'Fresh TOTP challenge')
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
    check((await owner.call('/two-factor/verify-totp', { code: await totp(new URL(enrollment.totpURI).searchParams.get('secret')), trustDevice: true })).response.status === 400, 'Trusted devices refused')
    check((await owner.call('/two-factor/verify-totp', { code: await totp(new URL(enrollment.totpURI).searchParams.get('secret')) })).response.ok, 'Actual TOTP accepted')
    await requireAdminIdentity(db, auth, owner.headers())
    await rejects(() => requireAdminIdentity(db, auth, new Headers({ 'x-user-id': userId, 'x-role': 'admin', cookie: 'session=forged' })))
  })
  await test('operator_recovery_without_approval_wrong_mfa_or_customer_is_denied', async () => {
    const legacy = createStoreAuth(db, secret, target.origin)
    const customer = authClient(legacy, db, handleStoreAuth, target.origin, '192.0.2.130')
    customerId = (await customer.call('/sign-up/email', { email: 'customer09@example.invalid', name: 'Local customer', password })).data.user.id
    await rejects(async () => recoverAdminPassword(db, { userId, newPassword: nextPassword, totpCode: '123456', secret, approval: undefined }))
    await rejects(async () => recoverAdminPassword(db, { userId: customerId, newPassword: nextPassword, totpCode: '123456', secret, approval: approval('recover-password', customerId) }))
    const actual = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    const wrong = String((Number(actual) + 1) % 1000000).padStart(6, '0')
    await rejects(async () => recoverAdminPassword(db, { userId, newPassword: nextPassword, totpCode: wrong, secret, approval: approval('recover-password', userId) }))
    await requireAdminIdentity(db, auth, owner.headers())
  })
  await test('operator_password_recovery_preserves_totp_and_backups_revokes_sessions_and_approval_is_one_use', async () => {
    const before = await db.prepare('SELECT secret,backupCodes FROM auth_two_factor WHERE userId=?').bind(userId).first()
    recoveryApproval = approval('recover-password', userId)
    await recoverAdminPassword(db, { userId, newPassword: nextPassword, totpCode: await totp(new URL(enrollment.totpURI).searchParams.get('secret')), secret, approval: recoveryApproval })
    const after = await db.prepare('SELECT secret,backupCodes FROM auth_two_factor WHERE userId=?').bind(userId).first()
    check(JSON.stringify(before) === JSON.stringify(after), 'Factor/backups preserved byte-for-byte')
    await rejects(() => requireIdentity(auth, owner.headers()))
    await rejects(async () => recoverAdminPassword(db, { userId, newPassword: password, totpCode: await totp(new URL(enrollment.totpURI).searchParams.get('secret')), secret, approval: recoveryApproval }))
    check(!(await owner.call('/sign-in/email', { email, password })).response.ok, 'Old password refused')
    check((await owner.call('/sign-in/email', { email, password: nextPassword })).data.twoFactorRedirect, 'New password still requires MFA')
    check((await owner.call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[0] })).response.ok, 'Preserved backup code works once')
    await requireAdminIdentity(db, auth, owner.headers())
    const regenerated = await owner.call('/two-factor/generate-backup-codes', { password: nextPassword })
    check(regenerated.response.ok && regenerated.data.backupCodes.length > 0, 'Fresh recovery codes generated')
    await owner.call('/sign-out', {})
    const freshChallenge = await owner.call('/sign-in/email', { email, password: nextPassword }, { ip: '192.0.2.135' })
    check(freshChallenge.response.ok && freshChallenge.data.twoFactorRedirect, 'Fresh challenge before backup-code refusal tests')
    check(!(await owner.call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[0] })).response.ok, 'Backup code cannot be reused')
    check(!(await owner.call('/two-factor/verify-backup-code', { code: enrollment.backupCodes[1] }, { ip: '192.0.2.133' })).response.ok, 'Regeneration revokes unused old code')
    const newCodeResult = await owner.call('/two-factor/verify-backup-code', { code: regenerated.data.backupCodes[0] }, { ip: '192.0.2.134' })
    check(newCodeResult.response.ok, 'New recovery code works HTTP ' + newCodeResult.response.status + ' code=' + String(newCodeResult.data.code ?? 'none'))
  })
  await test('no_public_operator_endpoints_no_automatic_mfa_recovery_and_integrity_clean', async () => {
    for (const path of ['/admin:recover:operator', '/admin/recover', '/operator/provision', '/operator/bootstrap', '/two-factor/reset']) check((await owner.call(path, {})).response.status === 503, 'No operational HTTP endpoint')
    check((await db.prepare('PRAGMA quick_check').first()).quick_check === 'ok', 'Integrity')
    check((await db.prepare('PRAGMA foreign_key_check').all()).results.length === 0, 'Foreign keys')
    check((await db.prepare('SELECT count(*) AS n FROM admin_operator_commands').first()).n === 0, 'No transient credential envelope persisted')
  })
  await test('operator_totp_failures_lock_without_disabling_mfa_or_resetting_backups', async () => {
    const current = await totp(new URL(enrollment.totpURI).searchParams.get('secret'))
    const wrong = String((Number(current) + 1) % 1000000).padStart(6, '0')
    const before = await db.prepare('SELECT secret,backupCodes FROM auth_two_factor WHERE userId=?').bind(userId).first()
    for (let i = 0; i < 6; i++) await rejects(async () => recoverAdminPassword(db, { userId, newPassword: password, totpCode: wrong, secret, approval: approval('recover-password', userId) }))
    const after = await db.prepare('SELECT secret,backupCodes,lockedUntil FROM auth_two_factor WHERE userId=?').bind(userId).first()
    check(Date.parse(after.lockedUntil) > Date.now(), 'Failed attempts locked')
    check(after.secret === before.secret && after.backupCodes === before.backupCodes, 'MFA unchanged')
    await rejects(async () => recoverAdminPassword(db, { userId, newPassword: password, totpCode: await totp(new URL(enrollment.totpURI).searchParams.get('secret')), secret, approval: approval('recover-password', userId) }))
    check((await db.prepare('SELECT twoFactorEnabled FROM auth_user WHERE id=?').bind(userId).first()).twoFactorEnabled === 1, 'No automated factor reset')
  })
  return { passed: passed.length, tests: passed, runtime: 'local disposable D1/workerd; actual Better Auth crypto/TOTP', remoteOperations: false }
}
