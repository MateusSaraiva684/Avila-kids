import { adminContext } from '../../../services/identity-context'
import { commerceResponse } from '../../../services/store-context'
import { CommerceError } from '../../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event)
  const id = getRouterParam(event, 'id') ?? ''
  const order = await db.prepare("SELECT id,(SELECT printf('AK-%06d',number) FROM order_commercial_codes WHERE order_id=orders.id) AS code,total_cents,discount_cents,created_at FROM orders WHERE id=? AND status='fulfilled' AND channel='physical'").bind(id).first()
  if (!order) throw new CommerceError(404, 'Venda não encontrada')
  const items = await db.prepare('SELECT name_snapshot,size_snapshot,color_snapshot,quantity,unit_price_cents,total_cents FROM order_items WHERE order_id=?').bind(id).all()
  return { order, items: items.results, notice: 'Comprovante simples de venda. Não substitui documento fiscal.' }
}))
