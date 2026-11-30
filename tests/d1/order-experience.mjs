import { createOrderRequest, parseRequest, whatsappLink } from '../../server/services/orders.ts'
import { persistedOrderSummary } from '../../server/services/order-summary.ts'
import { formatOrderSummary } from '../../shared/utils/order-summary.ts'
import { saveCategory, saveProduct, saveVariant, adjustStock, saveCoupon } from '../../server/services/admin.ts'
export async function runOrderExperienceTests(db) {
  const passed=[], run=(s,...v)=>db.prepare(s).bind(...v).run(),first=(s,...v)=>db.prepare(s).bind(...v).first()
  const check=(v,m)=>{if(!v)throw Error(m)},eq=(a,b)=>check(JSON.stringify(a)===JSON.stringify(b),`${JSON.stringify(a)} != ${JSON.stringify(b)}`)
  async function test(name,fn){try{await fn();passed.push(name)}catch(e){throw Error(`${name}: ${e.message}`,{cause:e})}}
  async function rejects(fn){let failed=false;try{await fn()}catch{failed=true}check(failed,'Expected rejection')}
  const category=await saveCategory(db,'local',{name:'Resumo local',slug:'resumo-local',status:'active'})
  const product=await saveProduct(db,'local',{categoryId:category.id,name:'São João & Ávila',slug:'resumo-peca',priceCents:2500,promotionalPriceCents:1999,status:'published',imageUrl:'/images/brand/logo-avila-kids.jpg',imageWidth:445,imageHeight:400})
  const v1=await saveVariant(db,'local',{productId:product.id,sku:'RESUMO-AZUL',size:'4',color:'Azul',status:'active'}),v2=await saveVariant(db,'local',{productId:product.id,sku:'RESUMO-ROSA',size:'6',color:'Rosa',status:'active'})
  for(const v of [v1,v2])await adjustStock(db,'local',{variantId:v.id,quantity:99,kind:'receipt',operationRef:'fixture-summary',idempotencyKey:crypto.randomUUID(),reason:'local only'})
  const input=()=>parseRequest({idempotencyKey:crypto.randomUUID(),name:'Júlia & André',phone:'88992934643',fulfillment:'delivery',payment:'card_external',notes:'Presente #2 + coração ❤️?',items:[{variantId:v1.id,quantity:2},{variantId:v2.id,quantity:1}]})
  let request,body
  await test('commercial_codes_concurrent_unique_and_idempotent',async()=>{
    const results=await Promise.all(Array.from({length:12},()=>createOrderRequest(db,input())))
    eq(new Set(results.map(r=>r.code)).size,12);check(results.every(r=>/^AK-\d{6,}$/.test(r.code)),'Commercial code')
    body=input();const retry=await Promise.all([createOrderRequest(db,body),createOrderRequest(db,body)]);eq(retry[0].id,retry[1].id);eq(retry[0].code,retry[1].code)
    const counts=await first('SELECT (SELECT count(*) FROM orders) AS orders,(SELECT count(*) FROM order_commercial_codes) AS codes');eq(counts.orders,counts.codes)
  })
  let coupon
  await test('promotion_coupon_multiple_variations_snapshots_and_encoded_whatsapp',async()=>{
    const now=Math.floor(Date.now()/1000);coupon=await saveCoupon(db,'local',{code:'RESUMO10',type:'percentage',value:10,startsAt:now-10,expiresAt:now+3600,status:'active',allowStacking:true})
    body={...input(),coupon:'RESUMO10'};request=await createOrderRequest(db,body)
    const summary=await persistedOrderSummary(db,request.id);eq(summary.subtotalCents,5997);eq(summary.discountCents,599);eq(summary.totalCents,5398);eq(summary.coupon,'RESUMO10');eq(summary.items.length,2)
    const message=formatOrderSummary(summary,'https://loja.example');for(const part of ['São João & Ávila','Azul · Tam. 4','Rosa · Tam. 6','2 × R$ 19,99','R$ 53,98','Cupom: RESUMO10','Presente #2 + coração ❤️?','Entrega a combinar'])check(message.includes(part),part)
    eq(new URL(whatsappLink('5588992934643',summary,'https://loja.example')).searchParams.get('text'),message)
    eq((message.match(/https:\/\//g)||[]).length,1)
    eq((await first('SELECT reserved_quantity FROM inventory_balances WHERE variant_id=?',v1.id)).reserved_quantity,0)
    eq((await first('SELECT count(*) AS n FROM payment_records WHERE order_id=?',request.id)).n,0)
    await run("UPDATE products SET name='Alterado',price_cents=9999,promotional_price_cents=NULL,slug='alterado' WHERE id=?",product.id)
    await run("UPDATE product_variants SET color='Outra',size='10' WHERE id=?",v1.id)
    await run("UPDATE coupons SET code='ALTERADO' WHERE id=?",coupon.id)
    eq(formatOrderSummary(await persistedOrderSummary(db,request.id),'https://loja.example'),message)
    eq((await createOrderRequest(db,body)).code,request.code)
  })
  await test('commercial_codes_links_coupon_labels_immutable',async()=>{
    for(const sql of ['UPDATE order_commercial_codes SET number=number+100000 WHERE order_id=?','DELETE FROM order_commercial_codes WHERE order_id=?','UPDATE order_item_links SET product_slug=\'other\' WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id=?)','DELETE FROM order_item_links WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id=?)','UPDATE order_coupon_labels SET coupon_code=\'OTHER\' WHERE order_id=?','DELETE FROM order_coupon_labels WHERE order_id=?'])await rejects(()=>run(sql,request.id))
  })
  await test('legacy_photo_dimensions_preserved_same_url_and_cleared_replacement',async()=>{
    const base={id:product.id,categoryId:category.id,name:'Alterado',priceCents:9999,status:'published'}
    await saveProduct(db,'local',{...base,imageUrl:'/images/brand/logo-avila-kids.jpg'});eq((await first('SELECT width,height FROM product_public_images WHERE product_id=?',product.id)),{width:445,height:400})
    await saveProduct(db,'local',{...base,imageUrl:'https://example.com/other.jpg'});eq((await first('SELECT width,height FROM product_public_images WHERE product_id=?',product.id)),{width:null,height:null})
    await rejects(()=>saveProduct(db,'local',{...base,imageUrl:'https://example.com/other.jpg',imageWidth:0,imageHeight:100}))
  })
  return {passed:passed.length,tests:passed}
}
