import { cloudinaryCredentials, cloudinaryRequest, cloudinarySignature, imageLimits, imagePrefix, incomingTransformation, validateCloudinaryResource, verifyUploadSignature } from './cloudinary'
import type { CloudinaryEnv } from './cloudinary'
import { CommerceError, integer, object, text } from './validation'
interface Upload { id: string; product_id: string; actor_ref: string; public_id: string; state: string; expires_at: number }
function audit(db: D1Database, actor: string, operation: string, id: string) { return db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,?,'product_image',?,?)").bind(crypto.randomUUID(), operation, id, actor) }
export async function listProductImages(db: D1Database, productId: string) {
  return (await db.prepare(`SELECT id,secure_url AS url,alt_text AS alt,sort_order AS sortOrder,cloudinary_public_id AS publicId,width,height,byte_size AS bytes FROM product_images WHERE product_id=? AND status='published' AND cloudinary_public_id IS NOT NULL ORDER BY sort_order,created_at,id`).bind(productId).all()).results
}
export async function beginImageUpload(db: D1Database, actor: string, env: CloudinaryEnv, raw: unknown) {
  const data = object(raw), productId = text(data.productId, 128)
  const product = await db.prepare('SELECT id FROM products WHERE id=? AND deleted_at IS NULL').bind(productId).first()
  if (!product) throw new CommerceError(404, 'Salve o produto antes de enviar as fotografias.')
  cloudinaryCredentials(env)
  const config = await cloudinaryRequest(env, 'config?settings=true')
  const settings = config?.settings as { folder_mode?: string } | undefined
  const mode = settings?.folder_mode ?? config?.folder_mode
  if (mode !== 'dynamic' && mode !== 'fixed') throw new CommerceError(503, 'Não foi possível verificar o modo de pastas do Cloudinary.')
  const id = crypto.randomUUID(), publicId = imagePrefix + crypto.randomUUID(), now = Math.floor(Date.now() / 1000)
  const params: Record<string, string> = { timestamp: String(now), public_id: publicId, overwrite: 'false', allowed_formats: 'jpg,png,webp', transformation: incomingTransformation, tags: 'avila-kids', context: `avila_upload=${id}` }
  if (mode === 'dynamic') params.asset_folder = 'avila-kids/products'
  // Em pastas fixas o public_id completo já determina a pasta; não duplicar com folder.
  const result = await db.prepare(`INSERT INTO image_uploads(id,product_id,actor_ref,public_id,expires_at) SELECT ?,?,?,?,? WHERE
    (SELECT count(*) FROM image_uploads WHERE product_id=? AND (state='active' OR (state='pending' AND expires_at>unixepoch())))<?
    AND (SELECT count(*) FROM image_uploads WHERE actor_ref=? AND created_at>unixepoch()-3600)<40 RETURNING id`)
    .bind(id, productId, actor, publicId, now + 7200, productId, imageLimits.count, actor).first()
  if (!result) throw new CommerceError(429, 'Limite de 8 fotos por produto ou 40 envios por hora. Remova fotos ou aguarde.')
  await audit(db, actor, 'image.sign', id).run()
  const { cloud, key, secret } = cloudinaryCredentials(env)
  return { id, publicId, params, signature: await cloudinarySignature(params, secret), apiKey: key, uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/image/upload`, limits: imageLimits }
}
async function uploadFor(db: D1Database, actor: string, id: string) {
  const upload = await db.prepare('SELECT * FROM image_uploads WHERE id=? AND actor_ref=?').bind(id, actor).first<Upload>()
  if (!upload || !upload.public_id.startsWith(imagePrefix)) throw new CommerceError(404, 'Envio não encontrado')
  return upload
}
export async function completeImageUpload(db: D1Database, actor: string, env: CloudinaryEnv, raw: unknown) {
  const data = object(raw), upload = await uploadFor(db, actor, text(data.id, 128))
  if (upload.state === 'active') return { images: await listProductImages(db, upload.product_id) }
  if (upload.state !== 'pending' || upload.expires_at <= Date.now() / 1000) throw new CommerceError(409, 'Envio expirado ou cancelado')
  const version = integer(data.version, 9_000_000_000, 1), { cloud, secret } = cloudinaryCredentials(env)
  await verifyUploadSignature(upload.public_id, version, text(data.signature, 64), secret)
  // A resposta assina somente public_id/version. Demais metadados vêm da API autenticada, nunca do navegador.
  const resource = await cloudinaryRequest(env, `resources/image/upload/${encodeURIComponent(upload.public_id)}?pages=true`)
  if (!resource) throw new CommerceError(409, 'Fotografia ainda não disponível')
  const image = validateCloudinaryResource(resource, upload.public_id, version, cloud)
  const alt = text(data.alt ?? 'Fotografia do produto', 300)
  await db.batch([
    db.prepare(`INSERT INTO product_images(id,product_id,object_key,mime_type,byte_size,width,height,alt_text,sort_order,status,cloudinary_public_id,cloudinary_asset_id,secure_url,cloudinary_version,format)
      SELECT id,product_id,public_id,?,?,?,?,?,coalesce((SELECT max(sort_order)+1 FROM product_images WHERE product_id=? AND status='published'),0),'published',public_id,?,?,?,? FROM image_uploads WHERE id=? AND state='pending' AND expires_at>unixepoch()`)
      .bind(image.mime, image.bytes, image.width, image.height, alt, upload.product_id, image.assetId, image.url, version, image.format, upload.id),
    db.prepare("UPDATE image_uploads SET state='active' WHERE id=? AND state='pending' AND EXISTS(SELECT 1 FROM product_images WHERE id=?)").bind(upload.id, upload.id),
    audit(db, actor, 'image.attach', upload.id),
  ])
  const images = await listProductImages(db, upload.product_id)
  if (!images.some(i => i.id === upload.id)) throw new CommerceError(409, 'Envio cancelado. A fotografia não foi associada.')
  return { images }
}
export async function removeImage(db: D1Database, actor: string, env: CloudinaryEnv, id: string) {
  const upload = await uploadFor(db, actor, id)
  if (upload.state === 'deleted') return { removed: true }
  const referenced = await db.prepare(`SELECT id FROM product_images WHERE cloudinary_public_id=? AND id<>? UNION ALL SELECT product_id FROM product_public_images WHERE instr(url,?)>0 LIMIT 1`).bind(upload.public_id, id, upload.public_id).first()
  if (referenced) throw new CommerceError(409, 'Fotografia ainda utilizada. Remova as outras referências primeiro.')
  await db.batch([
    db.prepare("UPDATE product_images SET status='archived' WHERE id=?").bind(id),
    db.prepare("UPDATE image_uploads SET state='deleting' WHERE id=? AND state IN ('pending','active')").bind(id),
    audit(db, actor, 'image.remove', id),
  ])
  // Upload assinado continua válido por uma hora. Cancelamentos pendentes aguardam duas horas antes da destruição.
  if (upload.state === 'pending' && upload.expires_at > Date.now() / 1000) return { removed: true, cleanupPending: true }
  if (upload.state === 'deleting' && upload.expires_at > Date.now() / 1000 && !await db.prepare('SELECT id FROM product_images WHERE id=?').bind(id).first()) return { removed: true, cleanupPending: true }
  const result = await cloudinaryRequest(env, 'image/destroy', new URLSearchParams({ public_id: upload.public_id, invalidate: 'true' }))
  if (!['ok', 'not found'].includes(String(result?.result))) throw new CommerceError(503, 'Exclusão pendente no Cloudinary. Tente novamente.')
  await db.prepare("UPDATE image_uploads SET state='deleted',deleted_at=unixepoch() WHERE id=? AND state='deleting'").bind(id).run()
  return { removed: true }
}
export async function cleanupImages(db: D1Database, actor: string, env: CloudinaryEnv) {
  const rows = (await db.prepare("SELECT id FROM image_uploads WHERE actor_ref=? AND ((state='pending' AND expires_at<=unixepoch()) OR state='deleting') ORDER BY created_at LIMIT 4").bind(actor).all<{ id: string }>()).results
  let cleaned = 0
  for (const row of rows) { const result = await removeImage(db, actor, env, row.id); if (!result.cleanupPending) cleaned++ }
  return { cleaned }
}
export async function orderImages(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw), productId = text(data.productId, 128)
  if (!Array.isArray(data.ids) || data.ids.length > 8 || new Set(data.ids).size !== data.ids.length) throw new CommerceError(400, 'Ordem inválida')
  const ids = data.ids.map(id => text(id, 128)), current = await listProductImages(db, productId)
  if (current.length !== ids.length || current.some(i => !ids.includes(String(i.id)))) throw new CommerceError(409, 'Fotografias alteradas. Atualize a lista.')
  await db.batch([...ids.map((id, index) => db.prepare("UPDATE product_images SET sort_order=? WHERE id=? AND product_id=? AND status='published'").bind(index, id, productId)), audit(db, actor, 'image.order', productId)])
  return { images: await listProductImages(db, productId) }
}

/** Execução interna do agendador Cloudflare, sem endpoint público de manutenção. */
export async function scheduledImageCleanup(db: D1Database, env: CloudinaryEnv) {
  // Só rascunhos automáticos abandonados, ainda sem variações/histórico, expiram após sete dias.
  const drafts = (await db.prepare("SELECT d.product_id FROM product_drafts d JOIN products p ON p.id=d.product_id WHERE d.expires_at<=unixepoch() AND p.status='draft' AND NOT EXISTS(SELECT 1 FROM product_variants v WHERE v.product_id=p.id) LIMIT 2").all<{ product_id: string }>()).results
  for (const draft of drafts) await db.batch([
    db.prepare("UPDATE products SET status='archived' WHERE id=? AND status='draft'").bind(draft.product_id),
    db.prepare("UPDATE product_images SET status='archived' WHERE product_id=?").bind(draft.product_id),
    db.prepare("UPDATE image_uploads SET state='deleting' WHERE product_id=? AND state IN ('active','pending')").bind(draft.product_id),
    db.prepare('DELETE FROM product_drafts WHERE product_id=?').bind(draft.product_id),
    db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,'product.draft.expire','product',?,'system:draft-cleanup')").bind(crypto.randomUUID(), draft.product_id),
  ])
  const actors = (await db.prepare("SELECT DISTINCT actor_ref FROM image_uploads WHERE (state='pending' AND expires_at<=unixepoch()) OR state='deleting' LIMIT 8").all<{ actor_ref: string }>()).results
  for (const { actor_ref: actor } of actors) await cleanupImages(db, actor, env)
}
