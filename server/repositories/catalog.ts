import type { CatalogProduct } from '../../shared/types/commerce'


export interface CatalogFilter { search?: string; category?: string; size?: string; slug?: string; offset?: number }
/** Projeção pública explícita: não retorna saldos, custos, contatos ou chaves R2. */
export async function catalog(db: D1Database, filter: CatalogFilter = {}): Promise<CatalogProduct[]> {
  const rows = await db.prepare(`SELECT p.id,p.name,p.slug,p.description,c.name AS category,c.slug AS categorySlug,
    v.id AS variantId,v.sku,v.size,v.color,p.promotional_price_cents AS promotion,
    CASE WHEN p.promotional_price_cents IS NOT NULL THEN min(coalesce(v.price_cents,p.price_cents),p.promotional_price_cents)
      ELSE coalesce(v.price_cents,p.price_cents) END AS priceCents,
    b.available_quantity > 0 AS available
    FROM products p JOIN categories c ON c.id=p.category_id
    JOIN product_variants v ON v.product_id=p.id JOIN inventory_balances b ON b.variant_id=v.id
    WHERE p.status='published' AND p.deleted_at IS NULL AND c.status='active' AND c.deleted_at IS NULL
      AND v.status='active' AND v.deleted_at IS NULL AND p.id IN (
        SELECT p2.id FROM products p2 WHERE p2.status='published' AND p2.deleted_at IS NULL
          AND EXISTS(SELECT 1 FROM categories c2 WHERE c2.id=p2.category_id AND c2.status='active' AND c2.deleted_at IS NULL)
          AND EXISTS(SELECT 1 FROM product_variants v2 WHERE v2.product_id=p2.id AND v2.status='active' AND v2.deleted_at IS NULL)
          AND (?='' OR instr(lower(p2.name || ' ' || p2.description),lower(?))>0)
          AND (?='' OR p2.category_id IN (SELECT id FROM categories WHERE slug=?))
          AND (?='' OR p2.slug=?)
          AND (?='' OR EXISTS(SELECT 1 FROM product_variants s WHERE s.product_id=p2.id AND s.size=? COLLATE NOCASE AND s.status='active' AND s.deleted_at IS NULL))
        ORDER BY p2.created_at DESC,p2.id LIMIT 24 OFFSET ?)
    ORDER BY p.created_at DESC,p.id,v.size,v.color`)
    .bind(filter.search ?? '', filter.search ?? '', filter.category ?? '', filter.category ?? '', filter.slug ?? '', filter.slug ?? '', filter.size ?? '', filter.size ?? '', filter.offset ?? 0)
    .all<{ id: string; name: string; slug: string; description: string; category: string; categorySlug: string; variantId: string; sku: string; size: string; color: string; priceCents: number; available: number; promotion: number | null }>()
  const products = new Map<string, CatalogProduct>()
  for (const row of rows.results) {
    let product = products.get(row.id)
    if (!product) {
      product = { id: row.id, name: row.name, slug: row.slug, description: row.description, category: row.category, categorySlug: row.categorySlug, priceCents: row.priceCents, variants: [] }
      products.set(row.id, product)
      if (row.promotion !== null) product.promotional = true
    }
    product.priceCents = Math.min(product.priceCents, row.priceCents)
    product.variants.push({ id: row.variantId, sku: row.sku, size: row.size, color: row.color, priceCents: row.priceCents, available: row.available === 1 })
  }
  const items = [...products.values()]
  if (items.length) {
    const images = (await db.prepare(`SELECT product_id,url,alt,width,height FROM product_public_images WHERE product_id IN (${items.map(() => '?').join(',')})`).bind(...items.map(p => p.id)).all<{ product_id: string; url: string; alt: string; width?: number | null; height?: number | null }>()).results
    for (const product of items) { const image = images.find(i => i.product_id === product.id); if (image) { product.imageUrl = image.url; product.imageAlt = image.alt; product.images = [{ id: 'legacy', url: image.url, alt: image.alt, width: image.width, height: image.height }] } }
  }
  if (items.length) {
    const images = (await db.prepare(`SELECT id,product_id,secure_url AS url,alt_text AS alt,width,height FROM product_images WHERE product_id IN (${items.map(() => '?').join(',')}) AND status='published' AND cloudinary_public_id IS NOT NULL ORDER BY sort_order,created_at,id`).bind(...items.map(p => p.id)).all<{ id: string; product_id: string; url: string; alt: string; width?: number | null; height?: number | null }>()).results
    for (const product of items) {
      const legacy = product.images
      product.images = images.filter(i => i.product_id === product.id).map(({ id, url, alt, width, height }) => ({ id, url, alt, width, height }))
      if (product.images[0]) { product.imageUrl = product.images[0].url; product.imageAlt = product.images[0].alt }
      else if (product.imageUrl) product.images = legacy ?? [{ id: 'legacy', url: product.imageUrl, alt: product.imageAlt ?? product.name }]
    }
  }
  return items
}
export async function categories(db: D1Database) {
  return (await db.prepare("SELECT id,name,slug FROM categories WHERE status='active' AND deleted_at IS NULL ORDER BY name").all<{ id: string; name: string; slug: string }>()).results
}
