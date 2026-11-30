import type { OrderSummary, SummaryItem } from '../../shared/types/order-summary'
import { formatOrderSummary } from '../../shared/utils/order-summary'
import { CommerceError } from './validation'
export async function persistedOrderSummary(db: D1Database, id: string): Promise<OrderSummary> {
  const [orders, items] = await db.batch<OrderSummary | SummaryItem>([
    db.prepare(`SELECT printf('AK-%06d',c.number) AS code,o.status,o.fulfillment_method AS fulfillment,o.subtotal_cents AS subtotalCents,o.discount_cents AS discountCents,o.total_cents AS totalCents,o.shipping_cents AS shippingCents,coalesce(r.contact_name,cu.name,'Venda presencial') AS customerName,coalesce(r.payment_intent,'other') AS payment,coalesce(r.notes,'') AS notes,l.coupon_code AS coupon FROM orders o JOIN order_commercial_codes c ON c.order_id=o.id LEFT JOIN order_requests r ON r.order_id=o.id LEFT JOIN customers cu ON cu.id=o.customer_id LEFT JOIN order_coupon_labels l ON l.order_id=o.id WHERE o.id=?`).bind(id),
    db.prepare(`SELECT i.name_snapshot AS name,i.size_snapshot AS size,i.color_snapshot AS color,i.quantity,i.unit_price_cents AS unitPriceCents,i.total_cents AS totalCents,i.discount_cents AS discountCents,l.product_slug AS productSlug,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=v.product_id AND pi.status='published' ORDER BY sort_order,created_at,id LIMIT 1),legacy.url) AS imageUrl FROM order_items i JOIN product_variants v ON v.id=i.variant_id LEFT JOIN order_item_links l ON l.order_item_id=i.id LEFT JOIN product_public_images legacy ON legacy.product_id=v.product_id WHERE i.order_id=? ORDER BY i.rowid`).bind(id),
  ])
  const order = orders!.results[0]
  if (!order) throw new CommerceError(404, 'Pedido não encontrado')
  return { ...(order as OrderSummary), items: items!.results as SummaryItem[] }
}
export async function orderMessage(db: D1Database, id: string, origin: string) { const summary = await persistedOrderSummary(db, id); return { summary, text: formatOrderSummary(summary, origin) } }
