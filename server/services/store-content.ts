import { CommerceError, object, text } from './validation'

export interface ShopSettings { name: string; whatsappPhone: string; address: string; hours: string; about: string; customerRegistration: boolean; lowStockThreshold: number }
export const defaultShopSettings: ShopSettings = { name: 'Ávila Kids', whatsappPhone: '', address: '', hours: '', about: '', customerRegistration: false, lowStockThreshold: 3 }
export async function shopSettings(db: D1Database): Promise<ShopSettings> {
  const row = await db.prepare('SELECT content_json FROM store_settings WHERE singleton=1').first<{ content_json: string }>()
  return { ...defaultShopSettings, ...(row ? JSON.parse(row.content_json) as Partial<ShopSettings> : {}) }
}
export function publicImageUrl(value: unknown): string | null {
  if (!value) return null
  const result = text(value, 2048)
  if (/^\/images\/[a-zA-Z0-9_./-]+$/.test(result) && !result.includes('..')) return result
  try {
    const url = new URL(result)
    if (url.protocol === 'https:' && !url.username && !url.password && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return url.href
  }
  catch { /* Valor inválido. */ }
  throw new CommerceError(400, 'Use uma URL HTTPS pública ou uma imagem em /images/.')
}
export async function saveSettings(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw)
  const phone = String(data.whatsappPhone ?? '').replace(/\D/g, '')
  if (phone && !/^55\d{10,11}$/.test(phone)) throw new CommerceError(400, 'Informe WhatsApp com 55, DDD e número.')
  const threshold = Number(data.lowStockThreshold ?? 3)
  if (!Number.isSafeInteger(threshold) || threshold < 0 || threshold > 1000) throw new CommerceError(400, 'Limite de estoque inválido')
  const content: ShopSettings = { name: text(data.name, 120), whatsappPhone: phone, address: text(data.address ?? '', 1000, 0), hours: text(data.hours ?? '', 500, 0), about: text(data.about ?? '', 3000, 0), customerRegistration: data.customerRegistration === true || data.customerRegistration === 'true', lowStockThreshold: threshold }
  await db.batch([
    db.prepare('INSERT INTO store_settings(singleton,content_json) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET content_json=excluded.content_json,updated_at=unixepoch()').bind(JSON.stringify(content)),
    db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,'settings.save','store','1',?)").bind(crypto.randomUUID(), actor),
  ])
  return { saved: true }
}
export async function saveBanner(db: D1Database, actor: string, raw: unknown) {
  const data = object(raw), id = data.id ? text(data.id, 128) : crypto.randomUUID()
  const link = text(data.linkPath ?? '/produtos', 500)
  if (!/^\/(?!\/)[a-zA-Z0-9_/?=&%#.-]*$/.test(link) || link.includes('..')) throw new CommerceError(400, 'Use um link interno da loja.')
  const order = Number(data.sortOrder ?? 0)
  if (!Number.isSafeInteger(order) || order < 0 || order > 1000) throw new CommerceError(400, 'Ordem inválida')
  await db.batch([
    db.prepare('INSERT INTO store_banners(id,title,description,image_url,link_path,active,sort_order) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,image_url=excluded.image_url,link_path=excluded.link_path,active=excluded.active,sort_order=excluded.sort_order,updated_at=unixepoch()')
      .bind(id, text(data.title, 200), text(data.description ?? '', 1000, 0), publicImageUrl(data.imageUrl), link, data.active === true || data.active === 'true' ? 1 : 0, order),
    db.prepare("INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,'banner.save','banner',?,?)").bind(crypto.randomUUID(), id, actor),
  ])
  return { id }
}

/** Metadados de URLs legadas; uploads Cloudinary continuam verificados no servidor. */
export function publicImageStatement(db: D1Database, id: string, url: string, alt: string, width: unknown, height: unknown) {
  const w = width == null ? null : Number(width), h = height == null ? null : Number(height)
  if ((w === null) !== (h === null) || (w !== null && (!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w < 1 || w > 20000 || h! < 1 || h! > 20000))) throw new CommerceError(400, 'Dimensões de fotografia inválidas')
  return db.prepare(`INSERT INTO product_public_images(product_id,url,alt,width,height) VALUES(?,?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET width=coalesce(excluded.width,CASE WHEN url=excluded.url THEN width END),height=coalesce(excluded.height,CASE WHEN url=excluded.url THEN height END),url=excluded.url,alt=excluded.alt,updated_at=unixepoch()`).bind(id,url,alt,w,h)
}
