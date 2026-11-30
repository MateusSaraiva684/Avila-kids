import type { CatalogProduct } from '../types/commerce'
import { optimizedImage } from './product-image'
import { publicProductLink } from './order-summary'
export function productShare(product: CatalogProduct | undefined, origin: string) {
  if (!product) return undefined
  const url = publicProductLink(origin, product.slug)
  if (!url) return undefined
  const price = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(product.priceCents / 100).replace(/\u00a0/g, ' ')
  const description = `A partir de ${price}. ${product.description.trim() || product.category}`.replace(/\s+/g, ' ').slice(0, 220)
  const main = product.images?.[0]
  let image = main?.url || product.imageUrl || '', width = main?.width, height = main?.height
  if (image.startsWith('/images/')) image = new URL(image, origin).href
  if (!image.startsWith('https://') && !image.startsWith('http://127.0.0.1:')) image = ''
  const fallback = !image
  if (!image) { image = new URL('/images/brand/logo-avila-kids.jpg', origin).href; width = 445; height = 400 }
  const transformed = optimizedImage(image, 640)
  if (transformed !== image) {
    image = transformed.replace('f_auto', 'f_jpg').replace(/\.(jpg|png|webp)$/, '.jpg')
    if (width && height) { const scale = Math.min(1, 640 / width); height = Math.max(1, Math.round(height * scale)); width = Math.max(1, Math.round(width * scale)) }
  }
  return { title: `${product.name} · ${price}`, description, image, width, height, alt: fallback ? 'Ávila Kids · produto sem fotografia' : main?.alt || product.imageAlt || product.name, url, siteName: 'Ávila Kids' }
}
