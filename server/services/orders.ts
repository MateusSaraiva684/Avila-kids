import { formatOrderSummary } from '../../shared/utils/order-summary'
import type { OrderSummary } from '../../shared/types/order-summary'
import type { RequestInput } from '../../shared/types/commerce'
import { choice, CommerceError, integer, object, text } from './validation'

export function parseRequest(body: unknown): RequestInput {
  const data = object(body)
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 30) throw new CommerceError(400, 'Escolha de 1 a 30 variações')
  const items = data.items.map((value) => {
    const item = object(value)
    return { variantId: text(item.variantId, 128), quantity: integer(item.quantity, 99, 1) }
  }).sort((a, b) => a.variantId.localeCompare(b.variantId))
  if (new Set(items.map(i => i.variantId)).size !== items.length) throw new CommerceError(400, 'Variação repetida')
  const phone = text(data.phone, 24).replace(/[ ()+-]/g, '')
  if (!/^\d{10,15}$/.test(phone)) throw new CommerceError(400, 'Telefone inválido')
  return { items, name: text(data.name, 200), phone, fulfillment: choice(data.fulfillment, ['pickup', 'delivery']), payment: choice(data.payment, ['cash', 'pix', 'card_external', 'other']), notes: text(data.notes ?? '', 1000, 0), coupon: text(data.coupon ?? '', 40, 0).toUpperCase(), idempotencyKey: text(data.idempotencyKey, 128, 16) }
}
async function hash(value: string) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(x => x.toString(16).padStart(2, '0')).join('')
}
interface QuoteLine { id: string; sku: string; name: string; size: string; color: string; price: number; quantity: number }
interface Coupon { id: string; discount_type: string; discount_value: number; allow_stacking: number; max_uses_per_customer: number | null }
/** Identidade do cliente nunca vem do corpo público. */
export async function createOrderRequest(db: D1Database, input: RequestInput, customerId: string | null = null, channel: 'online' | 'physical' = 'online') {
  const fingerprint = await hash(JSON.stringify({ ...input, customerId, channel }))
  const existing = () => db.prepare(`SELECT o.id,printf('AK-%06d',c.number) AS code,o.total_cents AS totalCents,o.status,r.payload_hash AS hash,r.expires_at AS expiresAt FROM orders o JOIN order_requests r ON r.order_id=o.id JOIN order_commercial_codes c ON c.order_id=o.id WHERE o.idempotency_key=?`).bind(input.idempotencyKey).first<{ id: string; code: string; totalCents: number; status: string; hash: string; expiresAt: number }>()
  const reuse = (row: NonNullable<Awaited<ReturnType<typeof existing>>>) => {
    if (row.hash !== fingerprint) throw new CommerceError(409, 'Identificador já utilizado com outros dados')
    if ((row.expiresAt <= Math.floor(Date.now() / 1000) || row.status !== 'draft') && !(channel === 'physical' && row.status === 'fulfilled')) throw new CommerceError(409, 'Solicitação encerrada')
    return { id: row.id, code: row.code, totalCents: row.totalCents, status: row.status, expiresAt: row.expiresAt }
  }
  const prior = await existing()
  if (prior) return reuse(prior)
  const lines: QuoteLine[] = []
  let hasPromotion = false
  for (const item of input.items) {
    const row = await db.prepare(`SELECT v.id,v.sku,p.name,v.size,v.color,p.promotional_price_cents,
      CASE WHEN p.promotional_price_cents IS NULL THEN coalesce(v.price_cents,p.price_cents)
        ELSE min(coalesce(v.price_cents,p.price_cents),p.promotional_price_cents) END AS price
      FROM product_variants v JOIN products p ON p.id=v.product_id JOIN categories c ON c.id=p.category_id JOIN inventory_balances b ON b.variant_id=v.id
      WHERE v.id=? AND v.status='active' AND v.deleted_at IS NULL AND p.status='published' AND p.deleted_at IS NULL
        AND c.status='active' AND c.deleted_at IS NULL AND b.available_quantity>=?`).bind(item.variantId, item.quantity).first<Omit<QuoteLine, 'quantity'> & { promotional_price_cents: number | null }>()
    if (!row) throw new CommerceError(409, 'Uma das peças está indisponível. Revise o carrinho.')
    hasPromotion ||= row.promotional_price_cents !== null
    lines.push({ ...row, quantity: item.quantity })
  }
  const subtotal = integer(lines.reduce((sum, i) => sum + i.quantity * i.price, 0))
  let coupon: Coupon | null = null
  let discount = 0
  if (input.coupon) {
    coupon = await db.prepare(`SELECT id,discount_type,discount_value,allow_stacking,max_uses_per_customer FROM coupons
      WHERE code=? AND status='active' AND starts_at<=unixepoch() AND expires_at>unixepoch() AND minimum_subtotal_cents<=?
      AND (online_only=0 OR ?='online') AND (max_uses IS NULL OR max_uses>(SELECT count(*) FROM coupon_redemptions r WHERE r.coupon_id=coupons.id AND r.status='consumed'))`)
      .bind(input.coupon, subtotal, channel).first<Coupon>()
    if (!coupon || (hasPromotion && !coupon.allow_stacking) || (coupon.max_uses_per_customer !== null && !customerId)) throw new CommerceError(400, 'Cupom indisponível para esta solicitação')
    discount = Math.min(subtotal, coupon.discount_type === 'percentage' ? Math.floor(subtotal * coupon.discount_value / 100) : coupon.discount_value)
    if (discount === 0) throw new CommerceError(400, 'Cupom sem desconto aplicável')
  }
  const id = crypto.randomUUID()
  const expiresAt = Math.floor(Date.now() / 1000) + 86400
  const statements = [
    db.prepare(`INSERT INTO orders(id,idempotency_key,customer_id,channel,fulfillment_method,subtotal_cents,discount_cents,total_cents)
      VALUES(?,?,?,?,?,?,?,?)`).bind(id, input.idempotencyKey, customerId, channel, input.fulfillment, subtotal, discount, subtotal - discount),
    db.prepare(`INSERT INTO order_requests(order_id,payload_hash,contact_name,contact_phone,payment_intent,notes,expires_at) VALUES(?,?,?,?,?,?,?)`)
      .bind(id, fingerprint, input.name, channel === 'physical' ? '' : input.phone, input.payment, input.notes, expiresAt),
    ...lines.map(line => db.prepare(`INSERT INTO order_items(id,order_id,variant_id,sku_snapshot,name_snapshot,size_snapshot,color_snapshot,quantity,unit_price_cents)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), id, line.id, line.sku, line.name, line.size, line.color, line.quantity, line.price)),
  ]
  if (coupon) statements.push(db.prepare(`INSERT INTO coupon_redemptions(id,coupon_id,order_id,discount_cents,status) VALUES(?,?,?,?,'pending')`).bind(crypto.randomUUID(), coupon.id, id, discount))
  statements.push(db.prepare('UPDATE order_requests SET sealed=1 WHERE order_id=?').bind(id))
  try { await db.batch(statements) }
  catch (error) {
    const raced = await existing()
    if (raced) return reuse(raced)
    throw error
  }
  const code = await db.prepare("SELECT printf('AK-%06d',number) AS code FROM order_commercial_codes WHERE order_id=?").bind(id).first<{code:string}>()
  if (!code) throw new CommerceError(409, 'Código do pedido indisponível')
  return { id, code: code.code, totalCents: subtotal - discount, status: 'draft' as const, expiresAt }
}
/** Sem confirmação verificável de mensagem: drafts vencidos são cancelados. */
export async function expireRequests(db: D1Database) {
  await db.batch([
    db.prepare(`UPDATE orders SET status='cancelled',updated_at=unixepoch() WHERE status='draft' AND id IN (SELECT order_id FROM order_requests WHERE expires_at<=unixepoch())`),
    db.prepare(`UPDATE orders SET status='expired',updated_at=unixepoch() WHERE status='confirmed' AND reservation_expires_at<=unixepoch()`),
  ])
}
export function validateWhatsappPhone(phone: string) { if (!/^55\d{10,11}$/.test(phone)) throw new CommerceError(503, 'Atendimento ainda não configurado') }
export function whatsappLink(phone: string, summary: OrderSummary, origin: string) {
  validateWhatsappPhone(phone)
  return `https://wa.me/${phone}?text=${encodeURIComponent(formatOrderSummary(summary, origin))}`
}
