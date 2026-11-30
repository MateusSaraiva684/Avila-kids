import type { OrderSummary } from '../types/order-summary'
const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const money = (value: number) => formatter.format(value / 100).replace(/\u00a0/g, ' ')
// Remove controles de texto e marcadores sem alterar acentos.
// eslint-disable-next-line no-control-regex
const plain = (value: string) => value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\*/g, '∗').replace(/\s+/g, ' ').trim()
export const paymentLabels: Record<string, string> = { pix: 'Pix', cash: 'Dinheiro', card_external: 'Cartão no atendimento', other: 'A combinar' }
export const fulfillmentLabels: Record<string, string> = { pickup: 'Retirada na loja', delivery: 'Entrega a combinar' }
export const orderStatusLabels: Record<string, string> = { draft: 'Aguardando confirmação', confirmed: 'Confirmado pela loja', fulfilled: 'Concluído', cancelled: 'Cancelado', expired: 'Expirado' }
export function publicProductLink(origin: string, slug?: string | null) {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return undefined
  try { const url = new URL(origin); if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) return undefined; return new URL('/produtos/' + slug, url.origin).href } catch { return undefined }
}
export function formatOrderSummary(order: OrderSummary, origin: string) {
  if (!/^AK-\d{6,}$/.test(order.code)) throw new Error('Código comercial inválido')
  const lines = [`🛍️ *Ávila Kids · Pedido ${order.code}*`, '']
  for (const [index, item] of order.items.entries()) {
    lines.push(`*${index + 1}. ${plain(item.name)}*`, `${plain(item.color)} · Tam. ${plain(item.size)}`, `${item.quantity} × ${money(item.unitPriceCents)} = *${money(item.totalCents)}*`)
    if (item.discountCents > 0) lines.push(`Desconto nesta peça: ${money(item.discountCents)}`)
    lines.push('')
  }
  const quantity = order.items.reduce((total, item) => total + item.quantity, 0)
  lines.push(`Quantidade total: ${quantity} ${quantity === 1 ? 'peça' : 'peças'}`)
  lines.push(`Subtotal: ${money(order.subtotalCents)}`)
  if (order.discountCents > 0) lines.push(`Desconto: −${money(order.discountCents)}`)
  if (order.coupon) lines.push(`Cupom: ${plain(order.coupon)}`)
  lines.push(`*Total das peças: ${money(order.subtotalCents - order.discountCents)}*`)
  if (order.status !== 'draft' && order.shippingCents > 0) lines.push(`Frete combinado: ${money(order.shippingCents)}`, `Total com frete: ${money(order.totalCents)}`)
  else lines.push('Frete: a combinar pelo WhatsApp.')
  lines.push('', `Cliente: ${plain(order.customerName)}`, `Recebimento: ${fulfillmentLabels[order.fulfillment] ?? 'A combinar'}`, `Pagamento pretendido: ${paymentLabels[order.payment] ?? 'A combinar'}`)
  if (order.notes.trim()) lines.push(`Observações: ${plain(order.notes)}`)
  // Uma única URL de produto, mesmo em pedidos com várias peças. Não publica dados do pedido.
  const preview = [...order.items.filter(i => i.imageUrl), ...order.items].map(i => publicProductLink(origin, i.productSlug)).find(Boolean)
  if (preview) lines.push('', `Ver peça: ${preview}`)
  lines.push('', order.status === 'draft' ? 'Aguardo a confirmação da loja. Disponibilidade e reserva de estoque dependem dessa confirmação.' : `Situação: ${orderStatusLabels[order.status] ?? 'Consultar a loja'}.`)
  return lines.join('\n')
}
