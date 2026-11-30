import { describe, expect, it } from 'vitest'
import type { OrderSummary } from '../../shared/types/order-summary'
import type { CatalogProduct } from '../../shared/types/commerce'
import { formatOrderSummary, publicProductLink } from '../../shared/utils/order-summary'
import { productShare } from '../../shared/utils/product-share'
import { whatsappLink } from '../../server/services/orders'
const origin = 'https://loja.example'
const order: OrderSummary = { code: 'AK-000001', status: 'draft', customerName: 'João & Ana', fulfillment: 'pickup', payment: 'pix', notes: '', subtotalCents: 3998, discountCents: 0, totalCents: 3998, shippingCents: 0, items: [{ name: 'Camiseta São João', size: '4', color: 'Azul', quantity: 2, unitPriceCents: 1999, totalCents: 3998, discountCents: 0, productSlug: 'camiseta' }] }
describe('resumo comercial persistido', () => {
  it('detalha peça, variação, quantidade, valores, retirada e confirmação pendente', () => {
    const text = formatOrderSummary(order, origin)
    for (const expected of ['AK-000001','Camiseta São João','Azul · Tam. 4','2 × R$ 19,99 = *R$ 39,98*','Subtotal: R$ 39,98','Quantidade total: 2 peças','Total das peças: R$ 39,98','Frete: a combinar','João & Ana','Retirada na loja','Pagamento pretendido: Pix','Aguardo a confirmação']) expect(text).toContain(expected)
    for (const absent of ['Observações:','Cupom:','Desconto:','undefined','null','pagamento aprovado','estoque reservado']) expect(text).not.toContain(absent)
  })
  it('vários itens, promoção, cupom, entrega, observações e uma única URL', () => {
    const text = formatOrderSummary({ ...order, fulfillment:'delivery', payment:'card_external', notes:'Presente: André & Júlia? #2 + coração ❤️', coupon:'AVILA10', discountCents:400, totalCents:5597, subtotalCents:5997, items:[...order.items,{...order.items[0]!,name:'Vestido',color:'Rosa',size:'6',quantity:1,productSlug:'vestido',totalCents:1999}] }, origin)
    for (const expected of ['Vestido','Rosa · Tam. 6','Desconto: −R$ 4,00','Cupom: AVILA10','R$ 55,97','Entrega a combinar','Cartão no atendimento','André & Júlia? #2 + coração ❤️']) expect(text).toContain(expected)
    expect(text.match(/https:\/\//g)).toHaveLength(1)
  })
  it.each(['pickup','delivery'])('codifica caracteres especiais na URL sem perda: %s', fulfillment => {
    const summary = {...order,fulfillment,notes:'Á & ? # + % = coração ❤️\nsegunda linha'}
    const url = new URL(whatsappLink('5588992934643',summary,origin))
    expect(url.origin+url.pathname).toBe('https://wa.me/5588992934643')
    expect(url.searchParams.get('text')).toBe(formatOrderSummary(summary,origin))
  })
  it('ausência de foto não interfere; não vaza campos extras nem permite origem insegura', () => {
    expect(formatOrderSummary({...order, costCents:123, id:'uuid-privado'} as OrderSummary,origin)).not.toMatch(/uuid-privado|123/)
    expect(publicProductLink('javascript:alert(1)','camiseta')).toBeUndefined()
    expect(publicProductLink(origin,'../admin')).toBeUndefined()
    expect(formatOrderSummary({...order,code:'AK-1000000',notes:'*texto*\u202e'},origin)).toContain('∗texto∗')
    expect(() => formatOrderSummary({...order,code:'uuid'},origin)).toThrow()
  })
  it('prioriza uma única peça com fotografia para a prévia', () => {
    const text = formatOrderSummary({...order,items:[{...order.items[0]!,productSlug:'sem-foto'},{...order.items[0]!,productSlug:'com-foto',imageUrl:'https://example.com/photo.jpg'}]},origin)
    expect(text).toContain('/produtos/com-foto');expect(text).not.toContain('/produtos/sem-foto')
  })
  it('mostra frete efetivo e situação atual somente após confirmação', () => {
    expect(formatOrderSummary({...order,status:'confirmed',shippingCents:1000,totalCents:4998},origin)).toContain('Total com frete: R$ 49,98')
  })
})
describe('Open Graph público', () => {
  const product: CatalogProduct = { id:'p',name:'Conjunto Ávila',slug:'conjunto',description:'Roupa infantil',category:'Conjuntos',categorySlug:'conjuntos',priceCents:5990,variants:[] }
  it('usa marca JPEG e dimensões reais quando não há fotografia', () => {
    expect(productShare(product,origin)).toMatchObject({image:origin+'/images/brand/logo-avila-kids.jpg',width:445,height:400,url:origin+'/produtos/conjunto',siteName:'Ávila Kids',title:'Conjunto Ávila · R$ 59,90'})
  })
  it('usa principal Cloudinary em JPEG, largura limitada e dimensões proporcionais', () => {
    const url='https://res.cloudinary.com/demo/image/upload/v123/avila-kids/products/123abc.jpg'
    const share=productShare({...product,images:[{id:'i',url,alt:'Peça azul',width:1200,height:1800},{id:'j',url:'https://example.com/other.jpg',alt:'Outra'}]},origin)
    expect(share).toMatchObject({width:640,height:960,alt:'Peça azul'})
    expect(share?.image).toBe(url.replace('/upload/','/upload/c_limit,w_640,f_jpg,q_auto/'))
  })
  it('preserva foto legada e dimensões conhecidas sem expor informação privada', () => {
    expect(productShare({...product,images:[{id:'legacy',url:'https://example.com/photo.jpg',alt:'Real',width:1920,height:2720}]},origin)).toMatchObject({image:'https://example.com/photo.jpg',width:1920,height:2720})
    expect(productShare(undefined,origin)).toBeUndefined()
  })
})
