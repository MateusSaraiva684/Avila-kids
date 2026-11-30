/** Poucas larguras fixas para limitar derivados e aproveitar o cache da CDN. */
export function optimizedImage(url: string | null | undefined, width: 320 | 640 | 1280 = 640) {
  if (!url) return ''
  if (!/^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/v\d+\/avila-kids\/products\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(url)) return url
  return url.replace('/image/upload/', `/image/upload/c_limit,w_${width},f_auto,q_auto/`)
}
export function imageSources(url: string | null | undefined) {
  if (!url || optimizedImage(url) === url) return undefined
  return ([320, 640, 1280] as const).map(w => `${optimizedImage(url, w)} ${w}w`).join(', ')
}
