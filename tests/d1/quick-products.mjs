import { scheduledImageCleanup } from '../../server/services/product-images.ts'
import { saveQuickProduct, prepareProductDraft, productDetail, duplicateProduct, quickPriceStock } from '../../server/services/quick-products.ts'
import { saveCategory, adjustStock, changeOrder } from '../../server/services/admin.ts'
import { createOrderRequest, parseRequest } from '../../server/services/orders.ts'
import { catalog } from '../../server/repositories/catalog.ts'
export async function runQuickProductTests(db) {
  const passed=[],actor='quick-test-actor',run=(sql,...params)=>db.prepare(sql).bind(...params).run(),first=(sql,...params)=>db.prepare(sql).bind(...params).first()
  const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`)}
  async function rejects(fn){let failed=false;try{await fn()}catch{failed=true}if(!failed)throw new Error('Expected rejection')}
  async function test(name,fn){try{await fn();passed.push(name)}catch(e){throw new Error(`${name}: ${e.message}`,{cause:e})}}
  const category=await saveCategory(db,actor,{name:'Categoria rápida local',status:'active'})
  const row=(size='2',color='Azul',quantity=3)=>({key:crypto.randomUUID(),size,color,quantity,enabled:true})
  const input=()=>({operationId:crypto.randomUUID(),name:'Vestido Ávila — Bebê',categoryId:category.id,description:'Teste exclusivamente local',priceCents:10000,costCents:6000,promotionalPriceCents:9000,status:'published',lowStockThreshold:2,internalNotes:'Nota privada local',variants:[row('2','Azul'),row('4','Azul',2),{...row('2','Rosa',1),priceCents:11000}]})
  function edit(detail,patch={}){const p=detail.product;return {operationId:crypto.randomUUID(),id:p.id,expectedRevision:p.revision,name:p.name,categoryId:p.category_id,description:p.description,priceCents:p.price_cents,costCents:p.cost_cents,promotionalPriceCents:p.promotional_price_cents,status:p.status,lowStockThreshold:p.low_stock_threshold,internalNotes:p.internal_notes,variants:detail.variants.map(v=>({id:v.id,key:v.id,size:v.size,color:v.color,sku:v.sku,priceCents:v.price_cents,quantity:v.physical_quantity,expectedPhysical:v.physical_quantity,enabled:v.status==='active'})),...patch}}
  let product
  await test('one_transaction_product_variants_initial_inventory_and_prices',async()=>{
    product=await saveQuickProduct(db,actor,input());eq(product.variants.length,3);eq(product.variants.reduce((s,v)=>s+v.physical_quantity,0),6);eq(product.variants.every(v=>v.sku.startsWith('AK-')),true)
    const data=(await catalog(db,{slug:(await first('SELECT slug FROM products WHERE id=?',product.product.id)).slug}))[0];eq(data.variants.length,3);eq(data.variants.every(v=>v.available),true);eq(JSON.stringify(data).includes('Nota privada'),false)
  })
  await test('same_name_concurrent_slug_collision_resolution',async()=>{
    const data=input();data.name='Nome repetido rápido'
    const results=await Promise.all([saveQuickProduct(db,actor,data),saveQuickProduct(db,actor,{...data,operationId:crypto.randomUUID(),variants:[row()]})])
    const slugs=(await db.prepare('SELECT slug FROM products WHERE id IN (?,?)').bind(...results.map(r=>r.product.id)).all()).results.map(r=>r.slug);eq(new Set(slugs).size,2);eq(slugs.some(s=>s==='nome-repetido-rapido'),true)
  })
  await test('repeated_click_retry_concurrent_does_not_duplicate_stock',async()=>{
    const data=input(),results=await Promise.all([saveQuickProduct(db,actor,data),saveQuickProduct(db,actor,data)]);eq(results[0].product.id,results[1].product.id)
    const repeat=await saveQuickProduct(db,actor,data);eq(repeat.variants.reduce((s,v)=>s+v.physical_quantity,0),6)
    await rejects(()=>saveQuickProduct(db,actor,{...data,priceCents:12000}));await rejects(()=>saveQuickProduct(db,'other-actor',data))
  })
  await test('editing_preserves_urls_skus_moves_and_default_overrides',async()=>{
    const previous=await first('SELECT slug FROM products WHERE id=?',product.product.id),skus=product.variants.map(v=>v.sku)
    product=await saveQuickProduct(db,actor,edit(product,{name:'Nome totalmente novo',priceCents:12000}));eq((await first('SELECT slug FROM products WHERE id=?',product.product.id)).slug,previous.slug);eq(product.variants.map(v=>v.sku),skus);eq(product.variants.reduce((s,v)=>s+v.physical_quantity,0),6)
    await rejects(()=>saveQuickProduct(db,actor,edit(product,{variants:product.variants.slice(1).map(v=>({id:v.id,key:v.id,size:v.size,color:v.color,sku:v.sku,quantity:v.physical_quantity,expectedPhysical:v.physical_quantity,enabled:true}))})))
  })
  await test('manual_sku_conflict_rolls_back_product_variants_and_initial_stock',async()=>{
    const data=input();data.name='Must rollback local';data.variants[0].sku=product.variants[0].sku
    await rejects(()=>saveQuickProduct(db,actor,data));eq((await first('SELECT count(*) n FROM products WHERE name=?',data.name)).n,0);eq((await first('SELECT count(*) n FROM product_edit_operations WHERE id=?','save:'+data.operationId)).n,0)
  })
  await test('foreign_variant_id_cannot_adjust_another_product_inventory',async()=>{
    const data=input();data.variants=[{...row(),key:product.variants[0].id,quantity:99}]
    const before=(await first('SELECT physical_quantity n FROM inventory_balances WHERE variant_id=?',product.variants[0].id)).n
    await rejects(()=>saveQuickProduct(db,actor,data));eq((await first('SELECT physical_quantity n FROM inventory_balances WHERE variant_id=?',product.variants[0].id)).n,before)
  })
  await test('duplicate_draft_new_skus_zero_stock_no_external_image_copy',async()=>{
    await run('INSERT INTO product_public_images(product_id,url,alt) VALUES(?,?,?)',product.product.id,'https://example.invalid/legacy.jpg','Local fixture')
    const request={id:product.product.id,operationId:crypto.randomUUID()},copy=await duplicateProduct(db,actor,request),again=await duplicateProduct(db,actor,request)
    eq(copy.product.id,again.product.id);eq(copy.product.status,'draft');eq(copy.variants.every(v=>v.physical_quantity===0),true);eq(copy.variants.some(v=>product.variants.some(o=>o.sku===v.sku)),false);eq(copy.product.imageUrl,null)
  })
  await test('automatic_draft_idempotence_and_publish_blocked_for_pending_photo',async()=>{
    const request={operationId:crypto.randomUUID(),name:'Rascunho de fotos local',categoryId:category.id},a=await prepareProductDraft(db,actor,request),b=await prepareProductDraft(db,actor,request);eq(a.product.id,b.product.id);eq(a.product.status,'draft')
    const uploadId=crypto.randomUUID();await run("INSERT INTO image_uploads(id,product_id,actor_ref,public_id,expires_at) VALUES(?,?,?,?,unixepoch()+7200)",uploadId,a.product.id,actor,'avila-kids/products/'+crypto.randomUUID())
    const publish=edit(a,{priceCents:1990,status:'published',variants:[row()]});await rejects(()=>saveQuickProduct(db,actor,publish));eq((await productDetail(db,a.product.id)).product.status,'draft');eq((await first('SELECT count(*) n FROM product_variants WHERE product_id=?',a.product.id)).n,0)
    await run("UPDATE image_uploads SET state='deleted' WHERE id=?",uploadId);await saveQuickProduct(db,actor,publish);eq(await first('SELECT product_id FROM product_drafts WHERE product_id=?',a.product.id),null)
  })
  await test('stale_product_revision_refused_without_overwriting_changes',async()=>{
    const before=await productDetail(db,product.product.id);await saveQuickProduct(db,actor,edit(before,{priceCents:13000}));await rejects(()=>saveQuickProduct(db,actor,edit(before,{priceCents:14000})));eq((await productDetail(db,product.product.id)).product.price_cents,13000)
  })
  await test('price_only_save_does_not_overwrite_concurrent_stock_movements',async()=>{
    const before=await productDetail(db,product.product.id),v=before.variants[0];await adjustStock(db,actor,{variantId:v.id,quantity:1,kind:'receipt',operationRef:'local quick test',reason:'local fixture',idempotencyKey:crypto.randomUUID()});await saveQuickProduct(db,actor,edit(before,{priceCents:15000}));eq((await first('SELECT physical_quantity n FROM inventory_balances WHERE variant_id=?',v.id)).n,v.physical_quantity+1)
    const stale=edit(before,{priceCents:15000});stale.expectedRevision=(await productDetail(db,product.product.id)).product.revision;stale.variants[0].quantity=99;await rejects(()=>saveQuickProduct(db,actor,stale))
  })
  await test('reservation_preserved_and_stock_below_reserved_refused',async()=>{
    const before=await productDetail(db,product.product.id),v=before.variants[0]
    const request=await createOrderRequest(db,parseRequest({items:[{variantId:v.id,quantity:1}],name:'Local quick reservation',phone:'85999999999',fulfillment:'pickup',payment:'pix',idempotencyKey:crypto.randomUUID()}))
    await changeOrder(db,actor,{id:request.id,status:'confirmed'})
    await quickPriceStock(db,actor,{operationId:crypto.randomUUID(),id:before.product.id,expectedRevision:before.product.revision,priceCents:16000,stock:[]});eq((await first('SELECT reserved_quantity n FROM inventory_balances WHERE variant_id=?',v.id)).n,1)
    const current=await productDetail(db,before.product.id);await rejects(()=>quickPriceStock(db,actor,{operationId:crypto.randomUUID(),id:current.product.id,expectedRevision:current.product.revision,priceCents:16000,stock:[{id:v.id,quantity:0,expectedPhysical:current.variants.find(r=>r.id===v.id).physical_quantity}]}))
    await changeOrder(db,actor,{id:request.id,status:'cancelled'});eq((await first('SELECT reserved_quantity n FROM inventory_balances WHERE variant_id=?',v.id)).n,0)
  })
  await test('disabled_new_combinations_start_without_inventory',async()=>{
    const data=input();data.variants.push({...row('6','Verde',50),enabled:false});const record=await saveQuickProduct(db,actor,data),disabled=record.variants.find(v=>v.size==='6');eq(disabled.status,'archived');eq(disabled.physical_quantity,0)
    const slug=(await first('SELECT slug FROM products WHERE id=?',record.product.id)).slug;eq((await catalog(db,{slug}))[0].variants.length,3)
  })
  await test('abandoned_automatic_drafts_expire_with_audit_manual_drafts_remain',async()=>{
    const abandoned=await prepareProductDraft(db,actor,{operationId:crypto.randomUUID(),name:'Rascunho automático expirado',categoryId:category.id})
    const manual=await prepareProductDraft(db,actor,{operationId:crypto.randomUUID(),name:'Rascunho salvo pelo usuário',categoryId:category.id})
    await saveQuickProduct(db,actor,edit(manual,{priceCents:0,status:'draft',variants:[]}))
    await run('UPDATE product_drafts SET expires_at=unixepoch()-1 WHERE product_id=?',abandoned.product.id)
    await scheduledImageCleanup(db,{})
    eq((await productDetail(db,abandoned.product.id)).product.status,'archived');eq((await productDetail(db,manual.product.id)).product.status,'draft')
    eq((await first("SELECT count(*) n FROM audit_logs WHERE entity_id=? AND operation='product.draft.expire'",abandoned.product.id)).n,1)
  })
  await test('single_option_product_and_consecutive_creations',async()=>{
    const a=input();a.variants=[row('Único','Única',2)];const b=await saveQuickProduct(db,actor,a);eq(b.variants.length,1);eq(b.variants[0].physical_quantity,2)
    const c=await saveQuickProduct(db,actor,{...input(),variants:[row('RN','Branco',0)]});eq(c.product.id===b.product.id,false);eq((await first('PRAGMA quick_check')).quick_check,'ok');eq((await db.prepare('PRAGMA foreign_key_check').all()).results,[])
  })
  return passed
}
