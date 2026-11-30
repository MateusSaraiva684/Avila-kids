export interface SavedCartLine { imageUrl?: string; variantId: string; quantity: number; slug: string; name: string; size: string; color: string; priceCents: number }
export function restoreCart(raw: unknown): SavedCartLine[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.filter((i): i is SavedCartLine => {
    if (!i || typeof i !== 'object' || typeof i.variantId !== 'string' || !i.variantId || seen.has(i.variantId)) return false
    if (!['slug', 'name', 'size', 'color'].every(k => typeof i[k] === 'string' && i[k].length <= 200)) return false
    if (!/^[a-z0-9-]+$/.test(i.slug) || !Number.isSafeInteger(i.quantity) || i.quantity < 1 || i.quantity > 99 || !Number.isSafeInteger(i.priceCents) || i.priceCents < 0 || i.priceCents > 2_000_000_000) return false
    if (i.imageUrl && (typeof i.imageUrl !== 'string' || i.imageUrl.length > 2048 || !/^(https:\/\/|\/images\/)/.test(i.imageUrl))) delete i.imageUrl
    seen.add(i.variantId)
    return true
  }).slice(0, 30)
}
export function restoreFavorites(raw: unknown): string[] {
  return Array.isArray(raw) ? [...new Set(raw.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,200}$/.test(s)))].slice(0, 50) : []
}
