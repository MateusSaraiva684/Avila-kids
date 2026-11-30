import { CommerceError, object, text } from './validation'
export async function customerForSubject(db: D1Database, subject: string, name: string, email: string) {
  await db.prepare(`INSERT INTO customers(id,auth_subject,name,email) VALUES(?,?,?,?) ON CONFLICT(auth_subject) DO NOTHING`).bind(crypto.randomUUID(), subject, name, email).run()
  const customer = await db.prepare('SELECT id,name,email,phone FROM customers WHERE auth_subject=? AND deleted_at IS NULL').bind(subject).first<{ id: string; name: string; email: string; phone: string | null }>()
  if (!customer) throw new CommerceError(403, 'Conta indisponível')
  return customer
}
export async function customerData(db: D1Database, id: string) {
  const [profile, addresses, orders, favorites] = await db.batch([
    db.prepare('SELECT name,email,phone FROM customers WHERE id=? AND deleted_at IS NULL').bind(id),
    db.prepare('SELECT id,recipient_name,street,number,complement,district,city,region,postal_code FROM customer_addresses WHERE customer_id=? AND deleted_at IS NULL LIMIT 20').bind(id),
    db.prepare(`SELECT o.id,(SELECT printf('AK-%06d',number) FROM order_commercial_codes WHERE order_id=o.id) AS code,o.status,o.total_cents,o.fulfillment_method,o.created_at,(SELECT coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=v.product_id AND pi.status='published' ORDER BY sort_order,created_at,id LIMIT 1),legacy.url) FROM order_items oi JOIN product_variants v ON v.id=oi.variant_id LEFT JOIN product_public_images legacy ON legacy.product_id=v.product_id WHERE oi.order_id=o.id ORDER BY oi.id LIMIT 1) AS imageUrl FROM orders o WHERE o.customer_id=? ORDER BY o.created_at DESC LIMIT 50`).bind(id),
    db.prepare(`SELECT p.slug FROM customer_favorites f JOIN products p ON p.id=f.product_id WHERE f.customer_id=? AND p.status='published' AND p.deleted_at IS NULL LIMIT 50`).bind(id),
  ])
  return { profile: profile!.results[0], addresses: addresses!.results, orders: orders!.results, favorites: favorites!.results }
}
export async function updateCustomer(db: D1Database, id: string, raw: unknown) {
  const data = object(raw)
  const name = text(data.name, 200)
  const phone = text(data.phone, 24, 0)
  if (phone && !/^\+?[0-9 ()-]{8,24}$/.test(phone)) throw new CommerceError(400, 'Telefone inválido')
  await db.prepare('UPDATE customers SET name=?,phone=?,updated_at=unixepoch() WHERE id=? AND deleted_at IS NULL').bind(name, phone || null, id).run()
}
export async function saveAddress(db: D1Database, customerId: string, raw: unknown) {
  const data = object(raw)
  const postalCode = text(data.postalCode, 9).replace('-', '')
  const region = text(data.region, 2).toUpperCase()
  if (!/^\d{8}$/.test(postalCode) || !/^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(region)) throw new CommerceError(400, 'CEP ou UF inválidos')
  const id = crypto.randomUUID()
  await db.prepare(`INSERT INTO customer_addresses(id,customer_id,recipient_name,street,number,complement,district,city,region,postal_code) VALUES(?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, customerId, text(data.recipient, 200), text(data.street, 200), text(data.number, 30), text(data.complement ?? '', 120, 0) || null, text(data.district, 120), text(data.city, 120), region, postalCode).run()
  return { id }
}
export async function removeAddress(db: D1Database, customerId: string, addressId: string) {
  const result = await db.prepare('UPDATE customer_addresses SET deleted_at=unixepoch() WHERE id=? AND customer_id=? AND deleted_at IS NULL RETURNING id').bind(addressId, customerId).first()
  if (!result) throw new CommerceError(403, 'Endereço indisponível para esta conta')
}
export async function saveFavorite(db: D1Database, customerId: string, slug: string, active: boolean) {
  if (active) await db.prepare(`INSERT INTO customer_favorites(customer_id,product_id) SELECT ?,id FROM products WHERE slug=? AND status='published' AND deleted_at IS NULL ON CONFLICT DO NOTHING`).bind(customerId, slug).run()
  else await db.prepare('DELETE FROM customer_favorites WHERE customer_id=? AND product_id IN (SELECT id FROM products WHERE slug=?)').bind(customerId, slug).run()
}
