import { publicImageStatement, publicImageUrl, shopSettings } from './store-content'
import { automaticSku, productSlug } from '../../shared/utils/product-form'
import { movementStatement } from '../repositories/inventory'
import { createOrderRequest, expireRequests, parseRequest } from './orders'
import { choice, CommerceError, integer, object, sku, slug, text } from './validation'

function audit(db: D1Database, actor: string, operation: string, entity: string, id: string) {
  return db.prepare('INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), operation, entity, id, actor)
}
export async function saveCategory(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const id = data.id ? text(data.id, 128) : crypto.randomUUID()
  await db.batch<Record<string, unknown>>([
    db.prepare(`INSERT INTO categories(id,name,slug,status) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,slug=excluded.slug,status=excluded.status,updated_at=unixepoch()`)
      .bind(id, text(data.name, 120), data.slug ? slug(data.slug) : productSlug(text(data.name, 120)) + '-' + id, choice(data.status, ['active', 'archived'])),
    audit(db, actor, 'category.save', 'category', id),
  ])
  return { id }
}
export async function saveProduct(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const id = data.id ? text(data.id, 128) : crypto.randomUUID()
  const price = integer(data.priceCents)
  const promotion = data.promotionalPriceCents == null ? null : integer(data.promotionalPriceCents, price)
  const cost = data.costCents == null ? null : integer(data.costCents)
  const statements = [
    db.prepare(`INSERT INTO products(id,category_id,name,slug,description,price_cents,promotional_price_cents,cost_cents,status) VALUES(?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,description=excluded.description,
        price_cents=excluded.price_cents,promotional_price_cents=excluded.promotional_price_cents,cost_cents=excluded.cost_cents,status=excluded.status,updated_at=unixepoch()`)
      .bind(id, text(data.categoryId, 128), text(data.name, 200), data.slug ? slug(data.slug) : productSlug(text(data.name, 200)) + '-' + id, text(data.description ?? '', 10000, 0), price, promotion, cost, choice(data.status, ['draft', 'published', 'archived'])),
    audit(db, actor, 'product.save', 'product', id),
  ]
  if (data.imageUrl !== undefined) {
    const image = publicImageUrl(data.imageUrl)
    statements.push(image ? publicImageStatement(db, id, image, text(data.imageAlt || data.name, 300), data.imageWidth, data.imageHeight) : db.prepare('DELETE FROM product_public_images WHERE product_id=?').bind(id))
  }
  await db.batch(statements)
  return { id }
}
export async function saveVariant(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  if (data.id) {
    const prior = await db.prepare('SELECT product_id FROM product_variants WHERE id=?').bind(text(data.id, 128)).first<{ product_id: string }>()
    if (!prior || prior.product_id !== data.productId) throw new CommerceError(409, 'Variação não pertence ao produto selecionado')
  }
  const id = data.id ? text(data.id, 128) : crypto.randomUUID()
  await db.batch<Record<string, unknown>>([
    db.prepare(`INSERT INTO product_variants(id,product_id,sku,size,color,price_cents,status) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET sku=excluded.sku,size=excluded.size,color=excluded.color,price_cents=excluded.price_cents,status=excluded.status,updated_at=unixepoch()
      WHERE product_variants.product_id=excluded.product_id`)
      .bind(id, text(data.productId, 128), data.sku ? sku(data.sku) : (await db.prepare('SELECT sku FROM product_variants WHERE id=?').bind(id).first<{sku:string}>())?.sku ?? automaticSku(id), text(data.size, 40), text(data.color, 80), data.priceCents == null ? null : integer(data.priceCents), choice(data.status, ['active', 'archived'])),
    audit(db, actor, 'variant.save', 'variant', id),
  ])
  return { id }
}
export async function adjustStock(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const quantity = integer(data.quantity, 1_000_000, -1_000_000)
  if (!quantity) throw new CommerceError(400, 'Informe uma quantidade diferente de zero')
  const id = text(data.variantId, 128)
  if (data.kind === 'receipt' && quantity < 0) throw new CommerceError(400, 'Entrada exige quantidade positiva')
  await db.batch<Record<string, unknown>>([
    movementStatement(db, { variantId: id, kind: choice(data.kind, ['receipt', 'adjustment']), quantity,
      idempotencyKey: text(data.idempotencyKey, 128, 16), operationRef: text(data.operationRef, 128), reason: text(data.reason, 200), actorRef: actor }),
    audit(db, actor, 'stock.adjust', 'variant', id),
  ])
  return { id }
}
export async function saveCoupon(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const id = data.id ? text(data.id, 128) : crypto.randomUUID()
  const type = choice(data.type, ['fixed', 'percentage'])
  const value = integer(data.value, type === 'percentage' ? 100 : 2_000_000_000, 1)
  const start = integer(data.startsAt, 9_000_000_000)
  const end = integer(data.expiresAt, 9_000_000_000, start + 1)
  await db.batch<Record<string, unknown>>([
    db.prepare(`INSERT INTO coupons(id,code,discount_type,discount_value,minimum_subtotal_cents,starts_at,expires_at,max_uses,max_uses_per_customer,status,allow_stacking,online_only)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,discount_type=excluded.discount_type,discount_value=excluded.discount_value,minimum_subtotal_cents=excluded.minimum_subtotal_cents,starts_at=excluded.starts_at,status=excluded.status,expires_at=excluded.expires_at,max_uses=excluded.max_uses,max_uses_per_customer=excluded.max_uses_per_customer,allow_stacking=excluded.allow_stacking,online_only=excluded.online_only`)
      .bind(id, sku(data.code), type, value, integer(data.minimumSubtotalCents ?? 0), start, end, data.maxUses == null ? null : integer(data.maxUses, 1_000_000, 1), data.maxUsesPerCustomer == null ? null : integer(data.maxUsesPerCustomer, 1_000_000, 1), choice(data.status, ['active', 'disabled', 'archived']), data.allowStacking === true ? 1 : 0, data.onlineOnly === false ? 0 : 1),
    audit(db, actor, 'coupon.save', 'coupon', id),
  ])
  return { id }
}
export async function saveAdminCustomer(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw), id = data.id ? text(data.id, 128) : crypto.randomUUID()
  const email = data.email ? text(data.email, 254).toLowerCase() : null
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CommerceError(400, 'E-mail inválido')
  const phone = data.phone ? text(data.phone, 24, 8) : null
  await db.batch([
    db.prepare('INSERT INTO customers(id,name,email,phone) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email,phone=excluded.phone,updated_at=unixepoch()').bind(id, text(data.name, 200), email, phone),
    audit(db, actor, 'customer.save', 'customer', id),
  ])
  return { id }
}
export async function changeOrder(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const id = text(data.id, 128)
  const status = choice(data.status, ['confirmed', 'fulfilled', 'cancelled'])
  const statements: D1PreparedStatement[] = []
  if (status === 'confirmed') {
    let address: string | null = null
    if (data.deliveryAddress) {
      const a = object(data.deliveryAddress)
      if (!/^[0-9]{8}$/.test(String(a.postalCode)) || !/^[A-Za-z]{2}$/.test(String(a.region))) throw new CommerceError(400, 'CEP ou UF inválidos')
      address = JSON.stringify({ street: text(a.street, 200), number: text(a.number, 30), district: text(a.district, 120), city: text(a.city, 120), region: text(a.region, 2), postalCode: text(a.postalCode, 8) })
    }
    const shipping = integer(data.shippingCents ?? 0)
    statements.push(db.prepare(`UPDATE orders SET reservation_expires_at=unixepoch()+86400,delivery_address_json=?,shipping_cents=?,total_cents=subtotal_cents-discount_cents+?,actor_ref=? WHERE id=? AND status='draft'`).bind(address, shipping, shipping, actor, id))
  }
  statements.push(db.prepare(`UPDATE orders SET status=?,actor_ref=?,updated_at=unixepoch() WHERE id=? RETURNING id,status,total_cents`).bind(status, actor, id), audit(db, actor, `order.${status}`, 'order', id))
  const results = await db.batch(statements)
  const result = results[results.length - 2]!.results[0]
  if (!result) throw new CommerceError(404, 'Pedido não encontrado')
  return result
}
export async function physicalSale(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const input = parseRequest({ ...data, name: 'Venda presencial', phone: '0000000000' })
  input.fulfillment = 'pickup'
  const order = await createOrderRequest(db, input, null, 'physical')
  if (order.status === 'fulfilled') return order
  const results = await db.batch<Record<string, unknown>>([
    db.prepare(`UPDATE orders SET reservation_expires_at=unixepoch()+86400,status='confirmed',actor_ref=?,updated_at=unixepoch() WHERE id=?`).bind(actor, order.id),
    db.prepare(`UPDATE orders SET status='fulfilled',updated_at=unixepoch() WHERE id=? RETURNING id,total_cents AS totalCents,status`).bind(order.id),
    db.prepare(`INSERT INTO payment_records(id,order_id,kind,amount_cents,method,status,idempotency_key)
      SELECT ?,id,'payment',total_cents,?,'recorded',? FROM orders WHERE id=? AND total_cents>0`).bind(crypto.randomUUID(), input.payment, `physical:${order.id}`, order.id),
    audit(db, actor, 'sale.physical', 'order', order.id),
  ])
  return { ...results[1]!.results[0], code: order.code }
}
export async function recordPayment(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const orderId = text(data.orderId, 128)
  const id = crypto.randomUUID()
  await db.batch<Record<string, unknown>>([
    db.prepare(`INSERT INTO payment_records(id,order_id,kind,amount_cents,method,status,idempotency_key) VALUES(?,?,'payment',?,?,'recorded',?) ON CONFLICT(idempotency_key) DO NOTHING`)
      .bind(id, orderId, integer(data.amountCents, 2_000_000_000, 1), choice(data.method, ['cash', 'pix', 'card_external', 'other']), text(data.idempotencyKey, 128, 16)),
    audit(db, actor, 'payment.record', 'order', orderId),
  ])
  return { orderId }
}
export async function adminOverview(db: D1Database) {
  await expireRequests(db)
  const [products, categories, stock, orders, customers, coupons, logs] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT p.*,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=p.id AND pi.status='published' AND pi.cloudinary_public_id IS NOT NULL ORDER BY sort_order,created_at,id LIMIT 1),i.url) AS thumbnailUrl,i.url AS imageUrl,i.alt AS imageAlt FROM products p LEFT JOIN product_public_images i ON i.product_id=p.id ORDER BY p.created_at DESC LIMIT 100`),
    db.prepare('SELECT * FROM categories ORDER BY name LIMIT 100'),
    db.prepare(`SELECT v.id,v.product_id AS productId,v.status,v.price_cents AS variantPriceCents,v.sku,v.size,v.color,p.name,p.low_stock_threshold,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=p.id AND pi.status='published' ORDER BY sort_order,created_at,id LIMIT 1),(SELECT url FROM product_public_images WHERE product_id=p.id)) AS imageUrl,CASE WHEN p.promotional_price_cents IS NULL THEN coalesce(v.price_cents,p.price_cents) ELSE min(coalesce(v.price_cents,p.price_cents),p.promotional_price_cents) END AS priceCents,b.physical_quantity,b.reserved_quantity,b.available_quantity FROM product_variants v JOIN products p ON p.id=v.product_id JOIN inventory_balances b ON b.variant_id=v.id ORDER BY p.name LIMIT 200`),
    db.prepare(`SELECT o.*,printf('AK-%06d',codes.number) AS code,r.contact_name,r.contact_phone,r.payment_intent FROM orders o JOIN order_commercial_codes codes ON codes.order_id=o.id LEFT JOIN order_requests r ON r.order_id=o.id ORDER BY o.created_at DESC LIMIT 100`),
    db.prepare('SELECT id,name,email,phone FROM customers WHERE deleted_at IS NULL ORDER BY name LIMIT 100'),
    db.prepare('SELECT * FROM coupons ORDER BY created_at DESC LIMIT 100'),
    db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100'),
  ])
  const settings = await shopSettings(db)
  const banners = (await db.prepare('SELECT id,title,description,image_url AS imageUrl,link_path AS linkPath,active,sort_order AS sortOrder FROM store_banners ORDER BY sort_order,id').all<Record<string, unknown>>()).results
  return { products: products!.results, categories: categories!.results, stock: stock!.results, lowStock: stock!.results.filter(s => Number(s.available_quantity) <= Number(s.low_stock_threshold ?? settings.lowStockThreshold)), orders: orders!.results, customers: customers!.results, coupons: coupons!.results, logs: logs!.results, settings, banners }
}
export async function reports(db: D1Database, from: number, to: number) {
  integer(from, 9_000_000_000); integer(to, 9_000_000_000, from + 1)
  const [daily, channel, product, category, payment, movements, weekly, monthly] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT date(h.created_at,'unixepoch','-3 hours') AS day,count(*) AS sales,sum(o.total_cents) AS totalCents FROM orders o JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<? GROUP BY day ORDER BY day`).bind(from, to),
    db.prepare(`SELECT o.channel,count(*) AS sales,sum(o.total_cents) AS totalCents FROM orders o JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<? GROUP BY o.channel`).bind(from, to),
    db.prepare(`SELECT i.sku_snapshot AS sku,i.name_snapshot AS name,sum(i.quantity) AS quantity,sum(i.total_cents) AS grossCents FROM order_items i JOIN orders o ON o.id=i.order_id JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<? GROUP BY i.sku_snapshot,i.name_snapshot`).bind(from, to),
    db.prepare(`SELECT c.name,sum(i.quantity) AS quantity,sum(i.total_cents) AS grossCents FROM order_items i JOIN product_variants v ON v.id=i.variant_id JOIN products p ON p.id=v.product_id JOIN categories c ON c.id=p.category_id JOIN orders o ON o.id=i.order_id JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<? GROUP BY c.id,c.name`).bind(from, to),
    db.prepare(`SELECT p.method,sum(CASE p.kind WHEN 'payment' THEN p.amount_cents ELSE -p.amount_cents END) AS receivedCents FROM payment_records p JOIN orders o ON o.id=p.order_id WHERE p.status='recorded' AND o.status='fulfilled' AND p.recorded_at>=? AND p.recorded_at<? GROUP BY p.method`).bind(from, to),
    db.prepare('SELECT kind,source,sum(physical_delta) AS physicalDelta,sum(reserved_delta) AS reservedDelta,count(*) AS movements FROM inventory_movements WHERE created_at>=? AND created_at<? GROUP BY kind,source').bind(from, to),
    db.prepare(`SELECT strftime('%Y-%W',h.created_at,'unixepoch','-3 hours') AS week,count(*) AS sales,sum(o.total_cents) AS totalCents FROM orders o JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<? GROUP BY week ORDER BY week`).bind(from, to),
    db.prepare(`SELECT strftime('%Y-%m',h.created_at,'unixepoch','-3 hours') AS month,count(*) AS sales,sum(o.total_cents) AS totalCents FROM orders o JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<? GROUP BY month ORDER BY month`).bind(from, to),
  ])
  return { daily: daily!.results, weekly: weekly!.results, monthly: monthly!.results, channel: channel!.results, product: product!.results, category: category!.results, payment: payment!.results, movements: movements!.results }
}

export async function extendReservation(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const id = text(data.id, 128)
  const key = text(data.idempotencyKey, 128, 16)
  // Audit idempotente no mesmo batch; repetir chave não estende de novo.
  await db.batch<Record<string, unknown>>([
    db.prepare(`UPDATE orders SET reservation_expires_at=reservation_expires_at+86400,actor_ref=?,updated_at=unixepoch()
      WHERE id=? AND status='confirmed' AND reservation_expires_at>unixepoch() AND NOT EXISTS(SELECT 1 FROM audit_logs WHERE id=?)`).bind(actor, id, `extend:${key}`),
    db.prepare(`INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,'order.extend','order',?,?) ON CONFLICT(id) DO NOTHING`).bind(`extend:${key}`, id, actor),
  ])
  return { id }
}
