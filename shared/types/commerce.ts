export interface CatalogVariant {
  id: string
  sku: string
  size: string
  color: string
  priceCents: number
  available: boolean
}
export interface CatalogProduct {
  id: string
  name: string
  slug: string
  description: string
  category: string
  categorySlug: string
  priceCents: number
  variants: CatalogVariant[]
  images?: { id: string; url: string; alt: string; width?: number | null; height?: number | null }[]
  imageUrl?: string | null
  imageAlt?: string | null
  promotional?: boolean
}
export interface CartLine { variantId: string; quantity: number }
export interface RequestInput {
  items: CartLine[]
  name: string
  phone: string
  fulfillment: 'pickup' | 'delivery'
  payment: 'cash' | 'pix' | 'card_external' | 'other'
  notes: string
  coupon: string
  idempotencyKey: string
}
