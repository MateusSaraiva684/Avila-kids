import { publicImageStatement, publicImageUrl } from './store-content'
import { automaticSku, productSlug } from '../../shared/utils/product-form'
import type { ProductDetail } from '../../shared/types/product-editor'
import { choice, CommerceError, integer, object, sku, text } from './validation'
function operationId(value: unknown) { const id = text(value, 64, 16); if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new CommerceError(400, 'Operação inválida'); return id }
function audit(db: D1Database, actor: string, operation: string, id: string) { return db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,?,'product',?,?)").bind(crypto.randomUUID(), operation, id, actor) }
async function fingerprint(raw: unknown) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(raw))))].map(n => n.toString(16).padStart(2, '0')).join('') }
async function priorOperation(db: D1Database, actor: string, key: string, hash: string) {
  const prior = await db.prepare('SELECT product_id,actor_ref,request_hash FROM product_edit_operations WHERE id=?').bind(key).first<{ product_id: string; actor_ref: string; request_hash: string }>()
  if (prior && (prior.actor_ref !== actor || prior.request_hash !== hash)) throw new CommerceError(409, 'Esta tentativa já foi usada para outros dados. Atualize o formulário.')
  return prior
}
export async function productDetail(db: D1Database, id: string): Promise<ProductDetail> {
  const product = await db.prepare('SELECT p.*,i.url AS imageUrl,i.alt AS imageAlt,i.width AS imageWidth,i.height AS imageHeight FROM products p LEFT JOIN product_public_images i ON i.product_id=p.id WHERE p.id=? AND p.deleted_at IS NULL').bind(id).first<ProductDetail['product']>()
  if (!product) throw new CommerceError(404, 'Produto não encontrado')
  const variants = (await db.prepare('SELECT v.id,v.size,v.color,v.sku,v.price_cents,v.status,b.physical_quantity,b.reserved_quantity FROM product_variants v JOIN inventory_balances b ON b.variant_id=v.id WHERE v.product_id=? AND v.deleted_at IS NULL ORDER BY v.created_at,v.id').bind(id).all<ProductDetail['variants'][number]>()).results
  return { product, variants }
}
export async function prepareProductDraft(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw), key = 'prepare:' + operationId(data.operationId), hash = 'prepare-product'
  const prior = await priorOperation(db, actor, key, hash)
  if (prior) return productDetail(db, prior.product_id)
  const id = crypto.randomUUID(), name = text(data.name, 200), categoryId = text(data.categoryId, 128), base = productSlug(name)
  try {
    await db.batch([
      db.prepare(`INSERT INTO products(id,category_id,name,slug,price_cents,status) VALUES(?,?,?,?||CASE WHEN EXISTS(SELECT 1 FROM products WHERE slug=?) THEN '-'||? ELSE '' END,0,'draft')`).bind(id, categoryId, name, base, base, id),
      db.prepare('INSERT INTO product_edit_operations(id,product_id,actor_ref,request_hash) VALUES(?,?,?,?)').bind(key, id, actor, hash),
      db.prepare('INSERT INTO product_drafts(product_id,actor_ref,expires_at) VALUES(?,?,unixepoch()+604800)').bind(id, actor),
      audit(db, actor, 'product.prepare', id),
    ])
  } catch (error) { const repeated = await priorOperation(db, actor, key, hash); if (repeated) return productDetail(db, repeated.product_id); throw error }
  return productDetail(db, id)
}
export async function saveQuickProduct(db: D1Database, actor: string, raw: unknown, requestFingerprint?: unknown) {
  const data = object(raw), key = 'save:' + operationId(data.operationId), hash = await fingerprint(requestFingerprint ?? data)
  const prior = await priorOperation(db, actor, key, hash)
  if (prior) return productDetail(db, prior.product_id)
  const id = data.id ? text(data.id, 128) : crypto.randomUUID(), existing = data.id ? await productDetail(db, id) : null
  const revision = existing ? integer(data.expectedRevision) : 0
  if (existing && revision !== existing.product.revision) throw new CommerceError(409, 'O produto mudou em outra operação. Reabra a edição para conferir os dados.')
  const name = text(data.name, 200), categoryId = text(data.categoryId, 128), status = choice(data.status, ['draft', 'published', 'archived'])
  const price = integer(data.priceCents), promotion = data.promotionalPriceCents == null ? null : integer(data.promotionalPriceCents, price), cost = data.costCents == null ? null : integer(data.costCents)
  const category = await db.prepare('SELECT id,status FROM categories WHERE id=? AND deleted_at IS NULL').bind(categoryId).first<{ id: string; status: string }>()
  if (!category) throw new CommerceError(400, 'Escolha uma categoria válida')
  if (status === 'published' && (price <= 0 || category.status !== 'active')) throw new CommerceError(400, 'Para publicar, informe preço de venda e uma categoria ativa.')
  if (!Array.isArray(data.variants) || data.variants.length > 80) throw new CommerceError(400, 'Use até 80 combinações por produto.')
  const combinations = new Set<string>(), ids = new Set<string>()
  const rows = data.variants.map(rawRow => {
    const row = object(rawRow), old = row.id ? existing?.variants.find(v => v.id === row.id) : null
    if (row.id && !old) throw new CommerceError(409, 'Variação não pertence ao produto')
    const rowId = old?.id ?? operationId(row.key)
    if (ids.has(rowId)) throw new CommerceError(400, 'Combinação repetida'); ids.add(rowId)
    const size = text(row.size || 'Único', 40), color = text(row.color || 'Única', 80), combination = `${size.toLocaleLowerCase()}\0${color.toLocaleLowerCase()}`
    if (combinations.has(combination)) throw new CommerceError(400, 'Tamanho e cor repetidos'); combinations.add(combination)
    return { id: rowId, size, color, sku: row.sku ? sku(row.sku) : old?.sku ?? automaticSku(rowId), price: row.priceCents == null ? null : integer(row.priceCents), quantity: row.enabled === false && !old ? 0 : integer(row.quantity, 1_000_000), expected: old ? integer(row.expectedPhysical, 1_000_000_000) : 0, status: row.enabled === false ? 'archived' : 'active', initial: !old }
  })
  if (existing?.variants.some(v => !ids.has(v.id))) throw new CommerceError(409, 'Não remova variações existentes: desabilite as combinações para preservar o histórico.')
  if (status === 'published' && !rows.some(v => v.status === 'active')) throw new CommerceError(400, 'Ative pelo menos uma combinação antes de publicar.')
  const notes = text(data.internalNotes ?? '', 3000, 0), threshold = data.lowStockThreshold == null ? null : integer(data.lowStockThreshold, 1000)
  const image = data.imageUrl === undefined ? undefined : publicImageUrl(data.imageUrl), base = productSlug(name), serializedRows = JSON.stringify(rows)
  const statements = [
    // Guarda transacional ANTES da escrita: comparação de revisão, mesmo com concorrência entre a leitura e o batch.
    db.prepare(`INSERT INTO product_edit_operations(id,product_id,actor_ref,request_hash) VALUES(?,CASE WHEN ?=0 OR EXISTS(SELECT 1 FROM products WHERE id=? AND revision=? AND deleted_at IS NULL) THEN ? ELSE NULL END,?,?)`).bind(key, existing ? 1 : 0, id, revision, id, actor, hash),
    db.prepare(`INSERT INTO products(id,category_id,name,slug,description,price_cents,cost_cents,promotional_price_cents,status,low_stock_threshold,internal_notes,revision)
      VALUES(?,?,?,?||CASE WHEN EXISTS(SELECT 1 FROM products WHERE slug=?) THEN '-'||? ELSE '' END,?,?,?,?,?,?,?,1)
      ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,description=excluded.description,price_cents=excluded.price_cents,cost_cents=excluded.cost_cents,promotional_price_cents=excluded.promotional_price_cents,status=excluded.status,low_stock_threshold=excluded.low_stock_threshold,internal_notes=excluded.internal_notes,revision=products.revision+1,updated_at=unixepoch()`)
      .bind(id, categoryId, name, base, base, id, text(data.description ?? '', 10000, 0), price, cost, promotion, status, threshold, notes),
    db.prepare(`INSERT INTO product_variants(id,product_id,sku,size,color,price_cents,status)
      SELECT json_extract(value,'$.id'),?,json_extract(value,'$.sku'),json_extract(value,'$.size'),json_extract(value,'$.color'),json_extract(value,'$.price'),json_extract(value,'$.status') FROM json_each(?) WHERE true
      ON CONFLICT(id) DO UPDATE SET product_id=CASE WHEN product_variants.product_id=excluded.product_id AND product_variants.deleted_at IS NULL THEN product_variants.product_id ELSE NULL END,sku=excluded.sku,size=excluded.size,color=excluded.color,price_cents=excluded.price_cents,status=excluded.status,updated_at=unixepoch()`).bind(id, serializedRows),
    db.prepare(`INSERT INTO inventory_movements(id,variant_id,kind,physical_delta,source,operation_ref,idempotency_key,reason,actor_ref)
      SELECT lower(hex(randomblob(16))),b.variant_id,CASE WHEN json_extract(r.value,'$.initial') THEN 'receipt' ELSE 'adjustment' END,
        CASE WHEN b.physical_quantity=json_extract(r.value,'$.expected') THEN json_extract(r.value,'$.quantity')-b.physical_quantity ELSE NULL END,
        'inventory',?,?||':'||b.variant_id,'Estoque pelo cadastro de produto',? FROM json_each(?) r JOIN inventory_balances b ON b.variant_id=json_extract(r.value,'$.id')
      WHERE json_extract(r.value,'$.quantity')<>json_extract(r.value,'$.expected')`).bind('product:' + id, key, actor, serializedRows),
    db.prepare('DELETE FROM product_drafts WHERE product_id=?').bind(id),
    audit(db, actor, 'product.quick.save', id),
  ]
  if (image !== undefined) statements.push(image ? publicImageStatement(db, id, image, text(data.imageAlt || data.name || name, 300), data.imageWidth, data.imageHeight) : db.prepare('DELETE FROM product_public_images WHERE product_id=?').bind(id))
  if (status === 'published') {
    // Falhas de upload deixam o produto em rascunho: a violação NOT NULL reverte todo o batch.
    statements.push(db.prepare(`INSERT INTO product_edit_operations(id,product_id,actor_ref,request_hash)
      SELECT ?,NULL,?,? WHERE EXISTS(SELECT 1 FROM image_uploads WHERE product_id=? AND state='pending' AND expires_at>unixepoch())`).bind(key + ':images', actor, hash, id))
  }
  try { await db.batch(statements) }
  catch (error) {
    const repeated = await priorOperation(db, actor, key, hash)
    if (repeated) return productDetail(db, repeated.product_id)
    if (error instanceof CommerceError) throw error
    throw new CommerceError(409, 'Cadastro não salvo. Confira SKUs repetidos, estoque reservado, alterações recentes e fotografias pendentes. Seus dados continuam no formulário.')
  }
  return productDetail(db, id)
}
export async function duplicateProduct(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw), id = text(data.id, 128), source = await productDetail(db, id), p = source.product
  return saveQuickProduct(db, actor, { operationId: data.operationId, name: (p.name.slice(0, 185) + ' (cópia)'), categoryId: p.category_id, description: p.description, priceCents: p.price_cents, costCents: p.cost_cents, promotionalPriceCents: p.promotional_price_cents, lowStockThreshold: p.low_stock_threshold, internalNotes: p.internal_notes, status: 'draft', variants: source.variants.map(v => ({ key: crypto.randomUUID(), size: v.size, color: v.color, priceCents: v.price_cents, quantity: 0, enabled: v.status === 'active' })) }, { action: 'duplicate', id, operationId: data.operationId })
}
export async function quickPriceStock(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw), source = await productDetail(db, text(data.id, 128)), p = source.product
  if (!Array.isArray(data.stock)) throw new CommerceError(400, 'Estoque inválido')
  const stock = data.stock.map(object)
  if (stock.some(r => !source.variants.some(v => v.id === r.id)) || new Set(stock.map(r => r.id)).size !== stock.length) throw new CommerceError(400, 'Variações inválidas')
  return saveQuickProduct(db, actor, { operationId: data.operationId, id: p.id, expectedRevision: data.expectedRevision, name: p.name, categoryId: p.category_id, description: p.description, priceCents: data.priceCents, costCents: p.cost_cents, promotionalPriceCents: p.promotional_price_cents, lowStockThreshold: p.low_stock_threshold, internalNotes: p.internal_notes, status: p.status, variants: source.variants.map(v => { const change = stock.find(r => r.id === v.id); return { id: v.id, key: v.id, size: v.size, color: v.color, sku: v.sku, priceCents: v.price_cents, quantity: change?.quantity ?? v.physical_quantity, expectedPhysical: change?.expectedPhysical ?? v.physical_quantity, enabled: v.status === 'active' } }) }, { action: 'quick', ...data })
}
