import { describe, expect, it } from 'vitest'
import { parseRequest, whatsappLink } from '../../server/services/orders'
import { integer, sku } from '../../server/services/validation'
import { restoreCart, restoreFavorites } from '../../shared/utils/cart'
const request = { items: [{ variantId: 'v', quantity: 1 }], name: 'Cliente', phone: '(85) 99999-9999', fulfillment: 'pickup', payment: 'pix', idempotencyKey: '1234567890123456' }
describe('commerce inputs and persisted state', () => {
  it('normalizes without trusting totals, customer or role', () => {
    expect(parseRequest({ ...request, totalCents: 1, customerId: 'other', role: 'admin' })).toEqual({ ...request, phone: '85999999999', notes: '', coupon: '' })
  })
  it.each([0, -1, 1.5, 100, '1', NaN])('rejects invalid quantity %s', quantity => {
    expect(() => parseRequest({ ...request, items: [{ variantId: 'v', quantity }] })).toThrow()
  })
  it('rejects duplicate variants and empty carts', () => {
    expect(() => parseRequest({ ...request, items: [request.items[0], request.items[0]] })).toThrow()
    expect(() => parseRequest({ ...request, items: [] })).toThrow()
  })
  it('rejects fractional money and invalid SKU', () => {
    expect(() => integer(1.01)).toThrow()
    expect(() => sku('SQL; DROP')).toThrow()
    expect(sku(' ab-1 ')).toBe('AB-1')
  })
  it('encodes a WhatsApp inquiry, without an accepted or sent status', () => {
    const url = new URL(whatsappLink('5585999999999', { code: 'AK-000001', status: 'draft', customerName: 'Ana', fulfillment: 'pickup', payment: 'pix', notes: '', subtotalCents: 1999, discountCents: 0, totalCents: 1999, shippingCents: 0, items: [] }, 'https://example.com'))
    expect(url.origin).toBe('https://wa.me')
    expect(url.searchParams.get('text')).toContain('Aguardo a confirmação')
    expect(url.searchParams.get('text')).toContain('19,99')
  })
  it('sanitizes local storage and limits favorites', () => {
    expect(restoreCart([{ variantId: 'v', quantity: -1 }])).toEqual([])
    expect(restoreFavorites(['a', 'a', '../admin', 7])).toEqual(['a'])
    expect(restoreFavorites(Array.from({ length: 100 }, (_, i) => `p-${i}`))).toHaveLength(50)
  })
})
