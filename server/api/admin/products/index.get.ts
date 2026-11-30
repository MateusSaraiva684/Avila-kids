import { adminContext } from '../../../services/identity-context'
import { commerceResponse } from '../../../services/store-context'
import { integer, text } from '../../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event), query = getQuery(event)
  const search = text(query.q ?? '', 100, 0), category = text(query.category ?? '', 128, 0), status = text(query.status ?? '', 20, 0), offset = integer(Number(query.offset ?? 0), 100000)
  const condition = `p.deleted_at IS NULL AND (?='' OR instr(lower(p.name),lower(?))>0 OR EXISTS(SELECT 1 FROM product_variants v WHERE v.product_id=p.id AND instr(lower(v.sku),lower(?))>0)) AND (?='' OR p.category_id=?) AND (?='' OR p.status=?) AND NOT EXISTS(SELECT 1 FROM product_drafts d WHERE d.product_id=p.id)`
  const params = [search, search, search, category, category, status, status]
  const [rows, count, categories] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT p.id,p.name,p.status,p.price_cents,p.category_id,c.name AS category,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=p.id AND pi.status='published' ORDER BY sort_order,created_at,id LIMIT 1),i.url) AS imageUrl,(SELECT coalesce(sum(b.physical_quantity),0) FROM product_variants v JOIN inventory_balances b ON b.variant_id=v.id WHERE v.product_id=p.id AND v.status='active') AS stock FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN product_public_images i ON i.product_id=p.id WHERE ${condition} ORDER BY p.created_at DESC,p.id LIMIT 24 OFFSET ?`).bind(...params, offset),
    db.prepare(`SELECT count(*) AS total FROM products p WHERE ${condition}`).bind(...params),
    db.prepare('SELECT id,name,status FROM categories WHERE deleted_at IS NULL ORDER BY name'),
  ])
  return { products: rows!.results, total: Number(count!.results[0]?.total ?? 0), categories: categories!.results }
}))
