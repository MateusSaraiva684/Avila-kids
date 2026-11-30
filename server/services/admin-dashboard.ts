import { integer } from './validation'
export async function adminDashboard(db: D1Database, from: number, to: number, threshold: number) {
  integer(from, 9_000_000_000); integer(to, Math.min(9_000_000_000, from + 366 * 86400), from + 1)
  const previous = Math.max(0, from - (to - from))
  const [metrics, recentOrders, alerts] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT
      (SELECT coalesce(sum(o.total_cents),0) FROM orders o JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<?) AS revenueCents,
      (SELECT coalesce(sum(o.total_cents),0) FROM orders o JOIN order_status_history h ON h.order_id=o.id AND h.to_status='fulfilled' WHERE o.status='fulfilled' AND h.created_at>=? AND h.created_at<?) AS previousRevenueCents,
      (SELECT count(*) FROM orders WHERE created_at>=? AND created_at<?) AS orderCount,
      (SELECT count(*) FROM orders WHERE created_at>=? AND created_at<?) AS previousOrderCount,
      (SELECT count(*) FROM products p WHERE NOT EXISTS(SELECT 1 FROM product_drafts d WHERE d.product_id=p.id)) AS productCount,
      (SELECT count(*) FROM inventory_balances b JOIN product_variants v ON v.id=b.variant_id JOIN products p ON p.id=v.product_id WHERE b.available_quantity<=coalesce(p.low_stock_threshold,?)) AS lowStockCount,
      (SELECT count(*) FROM orders WHERE status='draft') AS pendingOrderCount`).bind(from, to, previous, from, from, to, previous, from, threshold),
    db.prepare(`SELECT o.id,(SELECT printf('AK-%06d',number) FROM order_commercial_codes WHERE order_id=o.id) AS code,o.total_cents,o.status,o.channel,o.created_at,coalesce(r.contact_name,c.name) AS customerName FROM orders o LEFT JOIN order_requests r ON r.order_id=o.id LEFT JOIN customers c ON c.id=o.customer_id WHERE o.created_at>=? AND o.created_at<? ORDER BY o.created_at DESC,o.id DESC LIMIT 6`).bind(from, to),
    db.prepare(`SELECT v.id,v.product_id AS productId,p.name,v.sku,v.size,v.color,b.available_quantity AS available,coalesce((SELECT secure_url FROM product_images pi WHERE pi.product_id=p.id AND pi.status='published' AND pi.cloudinary_public_id IS NOT NULL ORDER BY sort_order,created_at,id LIMIT 1),i.url) AS imageUrl,i.alt AS imageAlt FROM inventory_balances b JOIN product_variants v ON v.id=b.variant_id JOIN products p ON p.id=v.product_id LEFT JOIN product_public_images i ON i.product_id=p.id WHERE b.available_quantity<=coalesce(p.low_stock_threshold,?) ORDER BY b.available_quantity,p.name,v.id LIMIT 6`).bind(threshold),
  ])
  return { period: { from, to, previousFrom: previous }, metrics: metrics!.results[0]!, recentOrders: recentOrders!.results, alerts: alerts!.results }
}
