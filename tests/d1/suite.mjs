import { recordStockMovement, reserveAndFulfillOrder, transitionOrder } from '../../server/services/inventory.ts'
import { orderTransitionStatement } from '../../server/repositories/inventory.ts'

// Fixtures criadas apenas na chamada local /run-tests; nunca seeds do catálogo.
export async function runD1Tests(db) {
  const passed = []
  const check = (condition, message) => { if (!condition) throw new Error(message) }
  const eq = (actual, expected, message) => check(JSON.stringify(actual) === JSON.stringify(expected), `${message}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`)
  const sql = (query, ...values) => db.prepare(query).bind(...values)
  const run = (query, ...values) => sql(query, ...values).run()
  const first = (query, ...values) => sql(query, ...values).first()
  async function rejects(operation, pattern) {
    let rejected = false
    try { await operation() }
    catch (error) { rejected = true; if (pattern) check(pattern.test(String(error)), `Unexpected rejection: ${error}`) }
    check(rejected, 'Expected D1 operation to fail')
  }
  async function test(name, operation) {
    try { await operation(); passed.push(name) }
    catch (error) { throw new Error(`${name}: ${error.message}`, { cause: error }) }
  }
  async function variant(id, quantity = 0) {
    await run('INSERT INTO product_variants(id,product_id,sku,size,color) VALUES(?,?,?, ?,?)', id, 'product', id.toUpperCase(), id, 'azul')
    if (quantity) await receipt(id, quantity)
  }
  const receipt = (id, quantity, key = `receipt:${id}`) => recordStockMovement(db, {
    variantId: id, kind: 'receipt', quantity, operationRef: 'local-fixture', idempotencyKey: key, reason: 'test-only',
  })
  const balance = id => first('SELECT physical_quantity AS physical,reserved_quantity AS reserved,available_quantity AS available FROM inventory_balances WHERE variant_id=?', id)
  async function order(id, items, channel = 'online', expirySeconds = 3600) {
    const subtotal = items.reduce((sum, i) => sum + i.quantity * (i.price ?? 1000) - (i.discount ?? 0), 0)
    await db.batch([
      sql(`INSERT INTO orders(id,idempotency_key,channel,fulfillment_method,subtotal_cents,total_cents,reservation_expires_at)
        VALUES(?,?,?,'pickup',?,?,unixepoch()+?)`, id, id, channel, subtotal, subtotal, expirySeconds),
      ...items.map((i, n) => sql(`INSERT INTO order_items(id,order_id,variant_id,sku_snapshot,name_snapshot,size_snapshot,color_snapshot,quantity,unit_price_cents,discount_cents)
        VALUES(?,?,?,?,'Produto fictício de teste','teste','azul',?,?,?)`, `${id}-item-${n}`, id, i.variant, i.variant.toUpperCase(), i.quantity, i.price ?? 1000, i.discount ?? 0)),
    ])
  }

  await test('migrations_empty_database_reapplication_and_strict_tables', async () => {
    eq((await first('SELECT count(*) AS n FROM d1_migrations')).n, 11, 'Migration ledger')
    const tables = (await sql("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'").all()).results
    eq(tables.length, 42, 'Domain tables')
    const strict = (await sql('PRAGMA table_list').all()).results
    check(tables.every(t => strict.some(s => s.name === t.name && s.strict === 1)), 'All domain tables STRICT')
    eq((await first('PRAGMA foreign_keys')).foreign_keys, 1, 'Foreign keys enabled')
    await run("INSERT INTO categories(id,name,slug) VALUES('category','Categoria fictícia','categoria-teste')")
    await run("INSERT INTO products(id,category_id,name,slug,price_cents,status) VALUES('product','category','Produto fictício','produto-teste',1000,'published')")
  })
  await test('catalog_creation_variants_sku_uniqueness_and_normalization', async () => {
    await variant('catalog')
    eq(await balance('catalog'), { physical: 0, reserved: 0, available: 0 }, 'Initial balance')
    await rejects(() => run("INSERT INTO product_variants(id,product_id,sku,size,color) VALUES('duplicate','product','CATALOG','outro','rosa')"), /UNIQUE/)
    await rejects(() => run("INSERT INTO product_variants(id,product_id,sku,size,color) VALUES('lower','product','sku-lower','outro','rosa')"), /CHECK/)
    await rejects(() => run("INSERT INTO product_variants(id,product_id,sku,size,color) VALUES('pair','product','PAIR','catalog','AZUL')"), /UNIQUE/)
  })
  await test('foreign_keys_and_image_belongs_to_same_product', async () => {
    await rejects(() => run("INSERT INTO products(id,category_id,name,slug,price_cents) VALUES('orphan','missing','Teste','orphan',1)"), /FOREIGN KEY/)
    await run("INSERT INTO products(id,category_id,name,slug,price_cents) VALUES('other-product','category','Outro','outro',500)")
    const image = product => run(`INSERT INTO product_images(id,product_id,variant_id,object_key,mime_type,byte_size,width,height,alt_text)
      VALUES('image',?,'catalog','future/test.webp','image/webp',100,10,10,'Imagem fictícia')`, product)
    await rejects(() => image('other-product'), /FOREIGN KEY/)
    await image('product')
    await rejects(() => run("DELETE FROM categories WHERE id='category'"), /FOREIGN KEY/)
  })
  await test('integer_money_discount_limits_and_explicit_states', async () => {
    for (const value of [-1, 1.5, 2000000001]) await rejects(() => run("UPDATE products SET price_cents=? WHERE id='product'", value), /CHECK|cannot store REAL/)
    await rejects(() => run("UPDATE products SET promotional_price_cents=1001 WHERE id='product'"), /CHECK/)
    await rejects(() => run("UPDATE products SET status='invalid' WHERE id='product'"), /CHECK/)
    await rejects(() => run("INSERT INTO orders(id,idempotency_key,channel,fulfillment_method,subtotal_cents,total_cents) VALUES('bad-total','bad-total','online','pickup',1000,999)"), /CHECK/)
    await rejects(() => run("INSERT INTO orders(id,idempotency_key,channel,status,fulfillment_method,subtotal_cents,total_cents) VALUES('bad-state','bad-state','online','confirmed','pickup',0,0)"), /order_must_start_draft/)
  })
  await test('stock_ledger_idempotency_and_conflicting_payload', async () => {
    await variant('idem')
    await receipt('idem', 5, 'same-key')
    await receipt('idem', 5, 'same-key')
    eq(await balance('idem'), { physical: 5, reserved: 0, available: 5 }, 'Repeated movement')
    eq((await first("SELECT count(*) AS n FROM inventory_movements WHERE idempotency_key='same-key'")).n, 1, 'Single ledger entry')
    await rejects(() => receipt('idem', 6, 'same-key'), /idempotency_payload_mismatch/)
    eq((await balance('idem')).physical, 5, 'Mismatch unchanged')
  })
  await test('invalid_stock_and_direct_balance_mutation_rejected', async () => {
    await variant('invalid-stock', 2)
    await rejects(() => run("UPDATE inventory_balances SET physical_quantity=-1 WHERE variant_id='invalid-stock'"))
    await rejects(() => run("UPDATE inventory_balances SET reserved_quantity=3 WHERE variant_id='invalid-stock'"))
    await rejects(() => run("UPDATE inventory_balances SET physical_quantity=10 WHERE variant_id='invalid-stock'"), /balance_requires_ledger/)
    await rejects(() => recordStockMovement(db, { variantId: 'invalid-stock', kind: 'adjustment', quantity: -3, operationRef: 'test', idempotencyKey: 'invalid-negative', reason: 'test' }), /insufficient_stock/)
    await rejects(() => receipt('invalid-stock', 1.5), /Invalid stock/)
    await rejects(() => run("UPDATE inventory_movements SET physical_delta=8 WHERE variant_id='invalid-stock'"), /movement_immutable/)
    await rejects(() => run("DELETE FROM inventory_movements WHERE variant_id='invalid-stock'"), /movement_immutable/)
    eq(await balance('invalid-stock'), { physical: 2, reserved: 0, available: 2 }, 'Invalid mutations rolled back')
  })
  await test('multiple_order_items_reservations_and_repeated_confirmation', async () => {
    await variant('multi-a', 5); await variant('multi-b', 3)
    await order('multi', [{ variant: 'multi-a', quantity: 2 }, { variant: 'multi-b', quantity: 1, price: 700, discount: 50 }])
    eq((await first("SELECT subtotal_cents FROM orders WHERE id='multi'")).subtotal_cents, 2650, 'Historical subtotal')
    await transitionOrder(db, 'multi', 'confirmed')
    await transitionOrder(db, 'multi', 'confirmed')
    eq(await balance('multi-a'), { physical: 5, reserved: 2, available: 3 }, 'First item')
    eq(await balance('multi-b'), { physical: 3, reserved: 1, available: 2 }, 'Second item')
    eq((await first("SELECT count(*) AS n FROM stock_reservations WHERE order_item_id LIKE 'multi-item-%'")).n, 2, 'No repeated reservations')
    await rejects(() => run("UPDATE order_items SET unit_price_cents=1 WHERE order_id='multi'"), /order_items_frozen/)
    await rejects(() => run("INSERT INTO order_items(id,order_id,variant_id,sku_snapshot,name_snapshot,size_snapshot,color_snapshot,quantity,unit_price_cents) VALUES('extra','multi','catalog','X','X','X','X',1,1)"), /order_items_frozen/)
  })
  await test('historical_prices_survive_catalog_changes', async () => {
    await run("UPDATE products SET price_cents=2500,promotional_price_cents=2000 WHERE id='product'")
    await run("UPDATE product_variants SET price_cents=3000 WHERE id='multi-a'")
    eq((await first("SELECT unit_price_cents FROM order_items WHERE id='multi-item-0'")).unit_price_cents, 1000, 'Snapshot price')
    eq((await first("SELECT total_cents FROM orders WHERE id='multi'")).total_cents, 2650, 'Frozen order total')
  })
  await test('reservation_above_available_and_reduction_below_reserved_rejected', async () => {
    await order('excess', [{ variant: 'multi-a', quantity: 4 }])
    await rejects(() => transitionOrder(db, 'excess', 'confirmed'), /insufficient_stock/)
    eq((await first("SELECT status FROM orders WHERE id='excess'")).status, 'draft', 'No false confirmation')
    await rejects(() => recordStockMovement(db, { variantId: 'multi-a', kind: 'adjustment', quantity: -4, operationRef: 'test', idempotencyKey: 'below-reserved', reason: 'test' }), /insufficient_stock/)
  })
  await test('cancellation_twice_releases_only_once', async () => {
    await transitionOrder(db, 'multi', 'cancelled'); await transitionOrder(db, 'multi', 'cancelled')
    eq(await balance('multi-a'), { physical: 5, reserved: 0, available: 5 }, 'Cancellation balance')
    eq((await first("SELECT count(*) AS n FROM inventory_movements WHERE operation_ref='multi' AND kind='release'")).n, 2, 'One release per item')
    await rejects(() => transitionOrder(db, 'multi', 'confirmed'), /invalid_order_transition/)
  })
  await test('last_unit_concurrent_real_d1_calls_one_winner', async () => {
    await variant('last', 1)
    await order('last-online', [{ variant: 'last', quantity: 1 }], 'online')
    await order('last-physical', [{ variant: 'last', quantity: 1 }], 'physical')
    const results = await Promise.allSettled([
      reserveAndFulfillOrder(db, 'last-online'), reserveAndFulfillOrder(db, 'last-physical'),
    ])
    eq(results.filter(r => r.status === 'fulfilled').length, 1, 'Exactly one sale succeeds')
    eq(results.filter(r => r.status === 'rejected').length, 1, 'Second sale fails')
    eq(await balance('last'), { physical: 0, reserved: 0, available: 0 }, 'Last unit sold once')
    const states = (await sql("SELECT status FROM orders WHERE id IN ('last-online','last-physical') ORDER BY status").all()).results.map(x => x.status)
    eq(states, ['draft', 'fulfilled'], 'Losing order not confirmed')
    eq((await first("SELECT count(*) AS n FROM inventory_movements WHERE variant_id='last' AND kind='sale_reserved'")).n, 1, 'One physical debit')
  })
  await test('mid_statement_failure_rolls_back_all_items_and_history', async () => {
    await variant('partial-a', 2); await variant('partial-z')
    await order('partial', [{ variant: 'partial-a', quantity: 1 }, { variant: 'partial-z', quantity: 1 }])
    await rejects(() => transitionOrder(db, 'partial', 'confirmed'), /insufficient_stock/)
    eq(await balance('partial-a'), { physical: 2, reserved: 0, available: 2 }, 'Earlier item undone')
    eq((await first("SELECT status FROM orders WHERE id='partial'")).status, 'draft', 'Order transition undone')
    eq((await first("SELECT count(*) AS n FROM inventory_movements WHERE operation_ref='partial'")).n, 0, 'Ledger undone')
    eq((await first("SELECT count(*) AS n FROM stock_reservations WHERE order_item_id LIKE 'partial-item-%'")).n, 0, 'Reservations undone')
    eq((await first("SELECT count(*) AS n FROM order_status_history WHERE order_id='partial'")).n, 1, 'No confirmed history')
  })
  await test('d1_batch_failure_after_confirmation_rolls_back_order_stock_and_ledger', async () => {
    await variant('batch', 3); await order('batch-order', [{ variant: 'batch', quantity: 2 }])
    await rejects(() => db.batch([
      orderTransitionStatement(db, 'batch-order', 'confirmed'),
      sql("INSERT INTO expenses(id,category,description,amount_cents,status,incurred_at) VALUES('bad-expense','test','test',-1,'pending',unixepoch())"),
    ]), /CHECK/)
    eq(await balance('batch'), { physical: 3, reserved: 0, available: 3 }, 'Batch rollback')
    eq((await first("SELECT status FROM orders WHERE id='batch-order'")).status, 'draft', 'Confirmed order undone')
    eq((await first("SELECT count(*) AS n FROM inventory_movements WHERE operation_ref='batch-order'")).n, 0, 'No batch movement')
  })
  await test('physical_and_online_use_same_ledger_and_terminal_cannot_cancel', async () => {
    await variant('channels', 3)
    for (const channel of ['online', 'physical']) {
      const id = `channel-${channel}`
      await order(id, [{ variant: 'channels', quantity: 1 }], channel)
      await reserveAndFulfillOrder(db, id)
      await transitionOrder(db, id, 'fulfilled')
      await rejects(() => transitionOrder(db, id, 'cancelled'), /invalid_order_transition/)
      eq((await first('SELECT source FROM inventory_movements WHERE operation_ref=? AND kind=\'sale_reserved\'', id)).source, channel, 'Source preserved')
    }
    eq(await balance('channels'), { physical: 1, reserved: 0, available: 1 }, 'Shared stock')
    await rejects(() => transitionOrder(db, 'missing-order', 'confirmed'), /Order not found/)
  })
  await test('reservation_cannot_be_consumed_independently_of_order', async () => {
    await variant('guard', 1); await order('guard-order', [{ variant: 'guard', quantity: 1 }])
    await transitionOrder(db, 'guard-order', 'confirmed')
    await rejects(() => run("UPDATE stock_reservations SET status='consumed' WHERE order_item_id='guard-order-item-0'"), /invalid_reservation_transition/)
    await rejects(() => run("UPDATE stock_reservations SET quantity=2 WHERE order_item_id='guard-order-item-0'"), /reservation_identity_immutable/)
    await rejects(() => run("DELETE FROM stock_reservations WHERE order_item_id='guard-order-item-0'"), /reservation_immutable/)
    await transitionOrder(db, 'guard-order', 'cancelled')
  })
  await test('expiry_uses_database_clock_and_cannot_release_twice', async () => {
    await variant('expiry', 1); await order('expiry-order', [{ variant: 'expiry', quantity: 1 }], 'online', 2)
    await transitionOrder(db, 'expiry-order', 'confirmed')
    await rejects(() => transitionOrder(db, 'expiry-order', 'expired'), /order_not_expired/)
    await new Promise(resolve => setTimeout(resolve, 2200))
    await rejects(() => transitionOrder(db, 'expiry-order', 'fulfilled'), /invalid_order_fulfillment/)
    await transitionOrder(db, 'expiry-order', 'expired'); await transitionOrder(db, 'expiry-order', 'expired')
    eq(await balance('expiry'), { physical: 1, reserved: 0, available: 1 }, 'Expired balance')
    eq((await first("SELECT count(*) AS n FROM inventory_movements WHERE operation_ref='expiry-order' AND kind='release'")).n, 1, 'Expired once')
  })
  await test('customer_addresses_payment_expense_and_coupon_relationships', async () => {
    await run("INSERT INTO customers(id,name,auth_subject) VALUES('customer','Pessoa fictícia',NULL)")
    await run("INSERT INTO customer_addresses(id,customer_id,recipient_name,street,number,district,city,region,postal_code) VALUES('address','customer','Pessoa fictícia','Rua de teste','1','Centro','Cidade fictícia','CE','60000000')")
    await run("UPDATE orders SET customer_id='customer' WHERE id='excess'")
    await run("INSERT INTO payment_records(id,order_id,kind,amount_cents,method,status,idempotency_key) VALUES('payment','channel-physical','payment',1000,'cash','recorded','payment')")
    await rejects(() => run("INSERT INTO payment_records(id,order_id,kind,amount_cents,method,status,idempotency_key) VALUES('orphan-payment','missing','payment',1000,'cash','recorded','orphan-payment')"), /FOREIGN KEY/)
    await rejects(() => run("INSERT INTO payment_records(id,order_id,kind,original_payment_id,amount_cents,method,status,idempotency_key) VALUES('wrong-refund','excess','refund','payment',100,'cash','recorded','wrong-refund')"), /FOREIGN KEY/)
    await rejects(() => run("INSERT INTO expenses(id,category,description,amount_cents,status,incurred_at) VALUES('unpaid','test','test',100,'paid',unixepoch())"), /CHECK/)
    await run("INSERT INTO coupons(id,code,discount_type,discount_value,starts_at,expires_at,max_uses,status) VALUES('coupon','TESTE10','percentage',10,unixepoch(),unixepoch()+3600,5,'active')")
    await rejects(() => run("UPDATE coupons SET discount_value=101 WHERE id='coupon'"), /CHECK/)
    await rejects(() => run("UPDATE coupons SET expires_at=starts_at WHERE id='coupon'"), /CHECK/)
    await rejects(() => run("UPDATE coupons SET max_uses=0 WHERE id='coupon'"), /CHECK/)
    await run("INSERT INTO coupon_redemptions(id,coupon_id,order_id,discount_cents,status) VALUES('redemption','coupon','excess',100,'pending')")
    await rejects(() => run("INSERT INTO coupon_redemptions(id,coupon_id,order_id,discount_cents,status) VALUES('duplicate-redemption','coupon','excess',100,'pending')"), /UNIQUE/)
  })
  await test('minimal_audit_metadata_and_immutable_logs', async () => {
    await run(`INSERT INTO audit_logs(id,operation,entity,entity_id,metadata_json) VALUES('audit','test','order','excess','{"reason_code":"local_test"}')`)
    await rejects(() => run(`INSERT INTO audit_logs(id,operation,entity,entity_id,metadata_json) VALUES('secret','test','order','excess','{"token":"forbidden"}')`), /audit_metadata_key_not_allowed/)
    await rejects(() => run("UPDATE audit_logs SET operation='other' WHERE id='audit'"), /audit_immutable/)
    await rejects(() => run("DELETE FROM audit_logs WHERE id='audit'"), /audit_immutable/)
  })
  await test('final_foreign_keys_and_ledger_reservation_reconciliation', async () => {
    eq((await sql('PRAGMA foreign_key_check').all()).results, [], 'Foreign keys')
    const inconsistent = await sql(`SELECT b.variant_id FROM inventory_balances b WHERE
      b.physical_quantity <> COALESCE((SELECT sum(physical_delta) FROM inventory_movements m WHERE m.variant_id=b.variant_id),0)
      OR b.reserved_quantity <> COALESCE((SELECT sum(reserved_delta) FROM inventory_movements m WHERE m.variant_id=b.variant_id),0)
      OR b.reserved_quantity <> COALESCE((SELECT sum(quantity) FROM stock_reservations r WHERE r.variant_id=b.variant_id AND r.status='active'),0)`).all()
    eq(inconsistent.results, [], 'Balances, ledger and reservations agree')
    eq((await first('PRAGMA quick_check')).quick_check, 'ok', 'SQLite integrity')
  })
  return { passed: passed.length, tests: passed, runtime: 'Wrangler/workerd D1 local', concurrency: 'Overlapping real D1 calls via Promise.allSettled in one local Worker; no distributed guarantee' }
}
