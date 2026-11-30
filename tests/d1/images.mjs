import { beginImageUpload, completeImageUpload, listProductImages, orderImages, removeImage, cleanupImages } from '../../server/services/product-images.ts'
import { cloudinarySignature } from '../../server/services/cloudinary.ts'
import { catalog } from '../../server/repositories/catalog.ts'
export async function runImageTests(db) {
  const passed = [], originalFetch = globalThis.fetch, resources = new Map()
  const env = { CLOUDINARY_CLOUD_NAME: 'local-test', CLOUDINARY_API_KEY: 'fixture', CLOUDINARY_API_SECRET: 'fixture-secret' }
  let upstreamFails = false, folderMode = 'dynamic', configCalls = 0, destroyCalls = 0
  globalThis.fetch = async (url, options) => {
    // Exercita o Request real de workerd antes de simular a resposta externa.
    // Workers recusa redirect:error, embora Node aceite. Nunca seguir redirects com Basic Auth.
    const request = new Request(url, options)
    if (request.redirect !== 'manual') throw new Error('Cloudinary credentials must not follow redirects')
    if (upstreamFails) return new Response('private upstream error', { status: 500 })
    if (String(url).includes('/config?')) { configCalls++; return Response.json({ settings: { folder_mode: folderMode } }) }
    if (String(url).endsWith('/image/destroy')) { destroyCalls++; resources.delete(options.body.get('public_id')); return Response.json({ result: 'ok' }) }
    const publicId = decodeURIComponent(String(url).split('/resources/image/upload/')[1].split('?')[0])
    return resources.has(publicId) ? Response.json(resources.get(publicId)) : new Response('', { status: 404 })
  }
  const eq = (a,b) => { if (JSON.stringify(a)!==JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`) }
  const rejects = async f => { let failed=false; try { await f() } catch { failed=true } if (!failed) throw new Error('Expected rejection') }
  const run = (sql,...params) => db.prepare(sql).bind(...params).run()
  const first = (sql,...params) => db.prepare(sql).bind(...params).first()
  async function test(name, fn) { try { await fn(); passed.push(name) } catch(e) { throw new Error(`${name}: ${e.message}`, { cause: e }) } }
  const actor='local-image-actor', productId=(await first("SELECT id FROM products WHERE slug='commerce-piece'")).id
  async function ticket() { return beginImageUpload(db,actor,env,{productId}) }
  async function uploaded(t) {
    const r={ public_id:t.publicId, version:123, asset_id:crypto.randomUUID(), resource_type:'image', type:'upload', format:'webp', width:1200, height:1600, bytes:54321, secure_url:`https://res.cloudinary.com/local-test/image/upload/v123/${t.publicId}.webp` }
    resources.set(t.publicId,r)
    return { id:t.id,version:r.version,signature:await cloudinarySignature({public_id:t.publicId,version:'123'},env.CLOUDINARY_API_SECRET,'SHA-1'),width:999999,secure_url:'https://attacker.invalid/photo',alt:'Foto local' }
  }
  try {
    await test('signed_parameters_dynamic_and_fixed_folders_unique_no_overwrite',async()=>{
      const a=await ticket(),b=await ticket(); eq(a.params.asset_folder,'avila-kids/products'); eq(a.params.overwrite,'false'); eq(a.params.allowed_formats,'jpg,png,webp'); eq(a.publicId===b.publicId,false)
      folderMode='fixed';const c=await ticket();eq(c.params.asset_folder,undefined);eq(c.params.folder,undefined);folderMode='dynamic'
      for(const t of [a,b,c]) await run("UPDATE image_uploads SET state='deleted' WHERE id=?",t.id)
    })
    let a,b,inputA
    await test('multiple_uploads_server_metadata_primary_order_and_catalog',async()=>{
      a=await ticket();b=await ticket();inputA=await uploaded(a)
      await completeImageUpload(db,actor,env,inputA);await completeImageUpload(db,actor,env,await uploaded(b))
      const list=await listProductImages(db,productId);eq(list.length,2);eq(list[0].id,a.id);eq(list[0].width,1200)
      await orderImages(db,actor,{productId,ids:[b.id,a.id]});eq((await listProductImages(db,productId))[0].id,b.id)
      const products=await catalog(db,{slug:'commerce-piece'});eq(products[0].images.length,2);eq(products[0].imageUrl,resources.get(b.publicId).secure_url)
      await rejects(()=>orderImages(db,actor,{productId,ids:[a.id,'foreign-image']}))
    })
    await test('invalid_signature_cross_actor_tampered_authoritative_metadata',async()=>{
      const t=await ticket(),payload=await uploaded(t)
      await rejects(()=>completeImageUpload(db,'other-actor',env,payload));await rejects(()=>completeImageUpload(db,actor,env,{...payload,signature:'0'.repeat(40)}))
      resources.get(t.publicId).width=2000;await rejects(()=>completeImageUpload(db,actor,env,payload));eq((await listProductImages(db,productId)).length,2)
      await removeImage(db,actor,env,t.id)
    })
    await test('cloudinary_failure_d1_failure_retry_does_not_duplicate_or_lose_intent',async()=>{
      const t=await ticket(),payload=await uploaded(t)
      upstreamFails=true;await rejects(()=>completeImageUpload(db,actor,env,payload));upstreamFails=false
      await db.exec("CREATE TRIGGER image_test_failure BEFORE INSERT ON product_images BEGIN SELECT RAISE(ABORT,'injected_d1_failure'); END;")
      await rejects(()=>completeImageUpload(db,actor,env,payload));eq((await first('SELECT state FROM image_uploads WHERE id=?',t.id)).state,'pending')
      await db.exec('DROP TRIGGER image_test_failure;')
      await completeImageUpload(db,actor,env,payload);await completeImageUpload(db,actor,env,payload);eq((await first('SELECT count(*) n FROM product_images WHERE id=?',t.id)).n,1)
    })
    await test('remove_external_ref_protection_deletion_failure_and_retry',async()=>{
      const url=resources.get(a.publicId).secure_url
      await run('INSERT INTO product_public_images(product_id,url,alt) VALUES(?,?,?) ON CONFLICT(product_id) DO UPDATE SET url=excluded.url',productId,url,'legacy reference')
      await rejects(()=>removeImage(db,actor,env,a.id));await run('DELETE FROM product_public_images WHERE product_id=?',productId)
      upstreamFails=true;await rejects(()=>removeImage(db,actor,env,a.id));upstreamFails=false
      eq((await first('SELECT state FROM image_uploads WHERE id=?',a.id)).state,'deleting')
      await cleanupImages(db,actor,env);eq((await first('SELECT state FROM image_uploads WHERE id=?',a.id)).state,'deleted');eq(resources.has(a.publicId),false)
    })
    await test('cancelled_or_expired_intents_cannot_attach_delayed_cleanup',async()=>{
      const t=await ticket(),payload=await uploaded(t),before=destroyCalls
      await removeImage(db,actor,env,t.id);eq(destroyCalls,before);await rejects(()=>completeImageUpload(db,actor,env,payload))
      await run('UPDATE image_uploads SET expires_at=unixepoch()-1 WHERE id=?',t.id);await cleanupImages(db,actor,env);eq(resources.has(t.publicId),false)
    })
    await test('upload_count_limit_and_unknown_product_rejection',async()=>{
      await rejects(()=>beginImageUpload(db,actor,env,{productId:'missing'}))
      const pending=[];while((await first("SELECT count(*) n FROM image_uploads WHERE product_id=? AND state IN ('pending','active')",productId)).n<8) pending.push(await ticket())
      await rejects(()=>ticket());eq(configCalls>0,true)
      for(const t of pending) await run("UPDATE image_uploads SET state='deleted' WHERE id=?",t.id)
    })
  } finally { globalThis.fetch=originalFetch }
  return passed
}
