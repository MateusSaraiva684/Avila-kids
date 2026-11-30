import { adminContext } from '../../../services/identity-context'
import { commerceResponse } from '../../../services/store-context'
import { integer, text } from '../../../services/validation'
interface OrderRow { id: string; code: string; status: string; total_cents: number; discount_cents: number; coupon: string | null; created_at: number; fulfillment_method: string; customerName: string; payment: string }
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event), query = getQuery(event)
  const q = text(query.q ?? '', 100, 0), page = integer(Number(query.page ?? 0), 100000, 0)
  const where = `(?='' OR instr(lower(printf('AK-%06d',c.number)||' '||coalesce(r.contact_name,cu.name,'Venda presencial')),lower(?))>0 OR EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND instr(lower(i.name_snapshot||' '||i.sku_snapshot),lower(?))>0))`
  const from = `FROM orders o JOIN order_commercial_codes c ON c.order_id=o.id LEFT JOIN order_requests r ON r.order_id=o.id LEFT JOIN customers cu ON cu.id=o.customer_id`
  const [orders, counts] = await db.batch<OrderRow | { total: number }>([
    db.prepare(`SELECT o.id,printf('AK-%06d',c.number) AS code,o.status,o.total_cents,o.discount_cents,(SELECT coupon_code FROM order_coupon_labels WHERE order_id=o.id) AS coupon,o.created_at,o.fulfillment_method,coalesce(r.contact_name,cu.name,'Venda presencial') AS customerName,coalesce(r.payment_intent,(SELECT method FROM payment_records WHERE order_id=o.id AND kind='payment' AND status='recorded' ORDER BY recorded_at LIMIT 1),'other') AS payment ${from} WHERE ${where} ORDER BY o.created_at DESC,c.number DESC LIMIT 24 OFFSET ?`).bind(q,q,q,page*24),
    db.prepare(`SELECT count(*) AS total ${from} WHERE ${where}`).bind(q,q,q),
  ])
  const rows = orders!.results as OrderRow[]
  const items = rows.length ? (await db.prepare(`SELECT i.order_id,i.name_snapshot AS name,i.size_snapshot AS size,i.color_snapshot AS color,i.quantity,i.unit_price_cents AS unitPriceCents,i.total_cents AS totalCents,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=v.product_id AND pi.status='published' ORDER BY sort_order,created_at,id LIMIT 1),legacy.url) AS imageUrl FROM order_items i JOIN product_variants v ON v.id=i.variant_id LEFT JOIN product_public_images legacy ON legacy.product_id=v.product_id WHERE i.order_id IN (${rows.map(() => '?').join(',')}) ORDER BY i.rowid`).bind(...rows.map(r => String(r.id))).all<Record<string, unknown>>()).results : []
  return { orders: rows.map(row => ({ ...row, items: items.filter(i => i.order_id === row.id) })), total: Number((counts!.results[0] as { total: number })?.total ?? 0), page }
}))
