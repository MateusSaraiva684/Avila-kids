import { orderMessage } from '../../../services/order-summary'
import { storeEnv, commerceResponse } from '../../../services/store-context'
import { adminContext } from '../../../services/identity-context'
import { CommerceError, text } from '../../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event), id = text(getRouterParam(event, 'id'), 128)
  const [orders, items, history, payments] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT o.*,r.contact_name,r.contact_phone FROM orders o LEFT JOIN order_requests r ON r.order_id=o.id WHERE o.id=?').bind(id),
    db.prepare(`SELECT oi.name_snapshot,oi.size_snapshot,oi.color_snapshot,oi.quantity,oi.total_cents,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=v.product_id AND pi.status='published' ORDER BY sort_order,created_at,id LIMIT 1),i.url) AS imageUrl FROM order_items oi JOIN product_variants v ON v.id=oi.variant_id LEFT JOIN product_public_images i ON i.product_id=v.product_id WHERE oi.order_id=?`).bind(id),
    db.prepare('SELECT to_status,created_at FROM order_status_history WHERE order_id=? ORDER BY created_at,id').bind(id),
    db.prepare('SELECT kind,amount_cents,method,status,recorded_at FROM payment_records WHERE order_id=? ORDER BY recorded_at,id').bind(id),
  ])
  if (!orders!.results[0]) throw new CommerceError(404, 'Pedido não encontrado')
  const { summary, text: summaryText } = await orderMessage(db, id, storeEnv(event).STORE_ORIGIN ?? '')
  return { summary, summaryText, order: orders!.results[0], items: items!.results, history: history!.results, payments: payments!.results }
}))
