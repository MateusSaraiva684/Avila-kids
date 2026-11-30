import { createSingleOwner, recoverSingleOwner } from '../../scripts/lib/single-owner.mjs'
import { createStoreAuth, handleStoreAuth, requireAdminIdentity, requireIdentity } from '../../server/services/auth.ts'
import { authClient, totp } from '../helpers/auth-runtime.mjs'
import { saveCategory, saveProduct, saveVariant, adjustStock, saveAdminCustomer, physicalSale, reports } from '../../server/services/admin.ts'
import { adminDashboard } from '../../server/services/admin-dashboard.ts'
import { saveBanner, saveSettings, shopSettings } from '../../server/services/store-content.ts'
import { catalog } from '../../server/repositories/catalog.ts'

export async function runSingleOwnerTests(db) {
  const passed = []
  function check(v, label) { if (!v) throw new Error(label) }
  async function test(name, run) { try { await run(); passed.push(name) } catch (error) { throw new Error(name + ': ' + error.message, { cause: error }) } }
  async function rejects(run) { let denied = false; try { await run() } catch { denied = true } check(denied, 'Expected denial') }
  const actor = 'operator:local-test', email = 'owner11@example.invalid', password = crypto.randomUUID() + 'Aa9!'
  const secret = crypto.randomUUID() + crypto.randomUUID(), origin = 'https://avila-kids-homologacao.mateussaraiva684.workers.dev'
  const auth = createStoreAuth(db, secret, origin, { closedRegistration: true })
  const owner = authClient(auth, db, handleStoreAuth, origin, '192.0.2.161')
  let userId, enrollment, categoryId, productId, variantId
  const code = () => totp(new URL(enrollment.totpURI).searchParams.get('secret'))
  await test('infrastructure_owner_single_atomic_creation_and_concurrent_duplicate_refused', async () => {
    const results = await Promise.allSettled([createSingleOwner(db, { name: 'Local owner', email, password, actor }), createSingleOwner(db, { name: 'Local owner', email, password, actor })])
    check(results.filter(x => x.status === 'fulfilled').length === 1, 'Exactly one creation')
    const row = await db.prepare('SELECT u.id,u.emailVerified,u.twoFactorEnabled FROM auth_user u JOIN admin_owner o ON o.user_id=u.id JOIN admin_memberships m ON m.user_id=u.id').first()
    userId = row.id; check(row.emailVerified === 0 && row.twoFactorEnabled === 0, 'No forged email/MFA')
    check((await db.prepare('SELECT count(*) AS n FROM auth_user').first()).n === 1, 'No extra user')
    check((await db.prepare('SELECT count(*) AS n FROM admin_owner_commands').first()).n === 0, 'Transient command cleared')
    await rejects(() => createSingleOwner(db, { name: 'Second', email: 'second11@example.invalid', password, actor }))
  })
  await test('password_only_cannot_operate_admin_real_totp_enrollment_unlocks_current_session', async () => {
    check((await owner.call('/sign-in/email', { email, password })).response.ok, 'Real library hash works')
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
    enrollment = (await owner.call('/two-factor/enable', { password })).data
    check(enrollment.totpURI && enrollment.backupCodes.length, 'Enrollment returned')
    check(!(await owner.call('/two-factor/verify-totp', { code: 'invalid' })).response.ok, 'Wrong MFA refused')
    check((await owner.call('/two-factor/verify-totp', { code: await code() })).response.ok, 'Correct MFA')
    await requireAdminIdentity(db, auth, owner.headers())
    check((await owner.call('/two-factor/disable', { password })).response.status === 403, 'Owner cannot disable MFA')
  })
  await test('customer_and_forged_roles_not_admin_csrf_trusted_devices_denied', async () => {
    const legacy = createStoreAuth(db, secret, origin)
    const customer = authClient(legacy, db, handleStoreAuth, origin, '192.0.2.162')
    check((await customer.call('/sign-up/email', { name: 'Local customer', email: 'customer11@example.invalid', password, role: 'admin' })).response.ok, 'Customer fixture')
    await rejects(() => requireAdminIdentity(db, auth, customer.headers()))
    check((await owner.call('/two-factor/verify-totp', { code: await code(), trustDevice: true })).response.status === 400, 'No trusted devices')
    check((await owner.call('/change-password', { currentPassword: password, newPassword: password }, { origin: 'https://attacker.invalid' })).response.status === 403, 'CSRF')
    await rejects(() => createSingleOwner(db, { name: 'Forged', email: 'x@example.invalid', password, actor: 'client:forged' }))
  })
  await test('real_product_category_variant_cost_promotion_image_edit_stock_and_public_projection', async () => {
    categoryId = (await saveCategory(db, userId, { name: 'Categoria local', slug: 'categoria-local', status: 'active' })).id
    productId = (await saveProduct(db, userId, { name: 'Produto local', slug: 'produto-local', categoryId, description: 'Teste descartável', priceCents: 9000, costCents: 3000, promotionalPriceCents: 8000, status: 'published', imageUrl: 'https://images.example.invalid/local.webp' })).id
    variantId = (await saveVariant(db, userId, { productId, sku: 'LOCAL-11', size: '4', color: 'Azul', status: 'active' })).id
    await adjustStock(db, userId, { variantId, kind: 'receipt', quantity: 3, idempotencyKey: crypto.randomUUID(), operationRef: 'test-only', reason: 'Fixture local' })
    let list = await catalog(db, { slug: 'produto-local' })
    check(list[0].priceCents === 8000 && list[0].variants[0].available && list[0].imageUrl, 'Public catalogue integrated')
    check(!JSON.stringify(list).includes('cost_cents'), 'Costs private')
    await saveProduct(db, userId, { id: productId, categoryId, name: 'Editado local', slug: 'produto-local', priceCents: 10000, costCents: 4000, status: 'published', imageUrl: null })
    list = await catalog(db, { slug: 'produto-local' })
    check(list[0].name === 'Editado local' && list[0].priceCents === 10000 && !list[0].imageUrl, 'Editing/removing photo persisted')
  })
  await test('shop_configuration_banners_customers_are_persisted_and_invalid_urls_refused', async () => {
    await saveSettings(db, userId, { name: 'Loja local', whatsappPhone: '5585999999999', address: 'Endereço de teste', hours: 'Horário de teste', about: 'Somente banco descartável', customerRegistration: true, lowStockThreshold: 5 })
    check((await shopSettings(db)).customerRegistration, 'Registration setting')
    const banner = await saveBanner(db, userId, { title: 'Banner local', description: 'Teste', linkPath: '/produtos', imageUrl: '/images/local.webp', active: true })
    check((await db.prepare('SELECT active FROM store_banners WHERE id=?').bind(banner.id).first()).active === 1, 'Banner persisted')
    await rejects(() => saveBanner(db, userId, { title: 'Bad', linkPath: '//attacker.invalid', active: true }))
    await rejects(() => saveProduct(db, userId, { id: productId, categoryId, name: 'Bad image', slug: 'produto-local', priceCents: 100, status: 'draft', imageUrl: 'javascript:alert(1)' }))
    const customer = await saveAdminCustomer(db, userId, { name: 'Cliente local', phone: '85999999999' })
    await saveAdminCustomer(db, userId, { id: customer.id, name: 'Cliente editado', phone: '85988888888' })
    check((await db.prepare('SELECT name FROM customers WHERE id=?').bind(customer.id).first()).name === 'Cliente editado', 'Customer edit')
  })
  await test('dashboard_aggregates_real_sales_and_orders_by_period_without_truncating_global_counts', async () => {
    const now = Math.floor(Date.now() / 1000), from = now - 86400, to = now + 86400
    const before = await adminDashboard(db, from, to, 5)
    check(before.metrics.revenueCents === 0 && before.metrics.orderCount === 0, 'Empty periods have zero revenue/orders')
    await physicalSale(db, userId, { items: [{ variantId, quantity: 1 }], fulfillment: 'pickup', payment: 'cash', idempotencyKey: crypto.randomUUID() })
    const after = await adminDashboard(db, from, to, 5), daily = await reports(db, from, to)
    check(after.metrics.revenueCents === 10000 && after.metrics.orderCount === 1, 'Real completed sale counted')
    check(after.metrics.previousRevenueCents === 0 && after.metrics.previousOrderCount === 0, 'Previous period independently calculated')
    check(after.metrics.productCount === 1 && after.metrics.lowStockCount === 1, 'Global live catalogue and stock totals')
    check(after.alerts[0].available === 2 && after.alerts[0].size === '4' && after.alerts[0].color === 'Azul', 'Stock details reflect ledger after sale')
    check(after.recentOrders.length === 1 && daily.daily.reduce((sum, row) => sum + row.totalCents, 0) === after.metrics.revenueCents, 'Chart and recent orders agree with sales')
    const empty = await adminDashboard(db, from - 864000, from - 86400, 5)
    check(empty.metrics.revenueCents === 0 && empty.recentOrders.length === 0, 'Period selection filters complete datasets')
    await rejects(() => adminDashboard(db, from, from + 367 * 86400, 5))
  })
  await test('simple_recovery_requires_infrastructure_and_totp_preserves_factor_revokes_sessions', async () => {
    const old = await db.prepare('SELECT secret,backupCodes FROM auth_two_factor WHERE userId=?').bind(userId).first()
    const nextPassword = crypto.randomUUID() + 'Aa9!'
    await rejects(() => recoverSingleOwner(db, { email, newPassword: nextPassword, code: 'invalid', secret, actor }))
    await recoverSingleOwner(db, { email, newPassword: nextPassword, code: await code(), secret, actor })
    const after = await db.prepare('SELECT secret,backupCodes FROM auth_two_factor WHERE userId=?').bind(userId).first()
    check(JSON.stringify(old) === JSON.stringify(after), 'Factor/backups unchanged')
    await rejects(() => requireIdentity(auth, owner.headers()))
    check((await owner.call('/sign-in/email', { email, password: nextPassword }, { ip: '192.0.2.163' })).data.twoFactorRedirect, 'Fresh MFA required')
    check((await owner.call('/two-factor/verify-totp', { code: await code() }, { ip: '192.0.2.163' })).response.ok, 'MFA accepted')
    await requireAdminIdentity(db, auth, owner.headers())
    await owner.call('/sign-out', {})
    await rejects(() => requireAdminIdentity(db, auth, owner.headers()))
  })
  await test('final_integrity_singleton_audit_and_no_private_commands_over_http', async () => {
    check((await db.prepare('PRAGMA quick_check').first()).quick_check === 'ok', 'Integrity')
    check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length, 'FK')
    check((await db.prepare('SELECT count(*) AS n FROM admin_owner_commands').first()).n === 0, 'No hash envelope persisted')
    check((await owner.call('/admin/create', {})).response.status === 503, 'No public installer')
    await rejects(() => db.prepare('DELETE FROM admin_owner').run())
  })
  return { passed: passed.length, tests: passed, localOnly: true }
}
