import { CommerceError } from './validation'
export interface CloudinaryEnv { CLOUDINARY_CLOUD_NAME?: string; CLOUDINARY_API_KEY?: string; CLOUDINARY_API_SECRET?: string }
export const imageLimits = { count: 8, bytes: 5 * 1024 * 1024, dimension: 1600 }
export const imagePrefix = 'avila-kids/products/'
export const incomingTransformation = 'a_auto/c_limit,w_1600,h_1600/fl_strip_profile'
export function cloudinaryCredentials(env: CloudinaryEnv) {
  if (!env.CLOUDINARY_CLOUD_NAME || !/^[a-z0-9_-]+$/i.test(env.CLOUDINARY_CLOUD_NAME) || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) throw new CommerceError(503, 'Configure as três credenciais Cloudinary na Cloudflare.')
  return { cloud: env.CLOUDINARY_CLOUD_NAME, key: env.CLOUDINARY_API_KEY, secret: env.CLOUDINARY_API_SECRET }
}
export async function cloudinarySignature(parameters: Record<string, string>, secret: string, algorithm: 'SHA-1' | 'SHA-256' = 'SHA-256') {
  const value = Object.keys(parameters).sort().map(key => `${key}=${parameters[key]}`).join('&') + secret
  return [...new Uint8Array(await crypto.subtle.digest(algorithm, new TextEncoder().encode(value)))].map(x => x.toString(16).padStart(2, '0')).join('')
}
export async function verifyUploadSignature(publicId: string, version: number, signature: string, secret: string) {
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(signature)) throw new CommerceError(400, 'Assinatura de upload inválida')
  const expected = await cloudinarySignature({ public_id: publicId, version: String(version) }, secret, signature.length === 40 ? 'SHA-1' : 'SHA-256')
  // Compara hashes de tamanho fixo, sem retorno antecipado dependente do conteúdo.
  let different = 0
  for (let i = 0; i < expected.length; i++) different |= expected.charCodeAt(i) ^ signature.charCodeAt(i)
  if (different) throw new CommerceError(400, 'Assinatura de upload inválida')
}
export async function cloudinaryRequest(env: CloudinaryEnv, path: string, body?: URLSearchParams, allowMissing = false, requestFetch: typeof fetch = fetch): Promise<Record<string, unknown> | null> {
  const { cloud, key, secret } = cloudinaryCredentials(env)
  let response: Response
  try {
    response = await requestFetch(`https://api.cloudinary.com/v1_1/${cloud}/${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Basic ${btoa(`${key}:${secret}`)}` }, body, redirect: 'manual', signal: AbortSignal.timeout(15000) })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const category = /redirect/i.test(message) ? 'redirect' : /timeout|abort/i.test(message) ? 'timeout' : /Illegal invocation/i.test(message) ? 'illegal_invocation' : /subrequest/i.test(message) ? 'subrequest_limit' : 'connection'
    console.error(JSON.stringify({ event: 'cloudinary_connection_failed', name: error instanceof Error ? error.name : 'unknown', category }))
    throw new CommerceError(503, 'Cloudinary indisponível. Tente novamente.')
  }
  if (response.status === 404 && allowMissing) return null
  if (!response.ok) throw new CommerceError(503, response.status === 429 ? 'Limite do Cloudinary atingido. Aguarde antes de tentar novamente.' : 'Cloudinary recusou a operação. Confira as credenciais e tente novamente.')
  return await response.json() as Record<string, unknown>
}
export function validateCloudinaryResource(resource: Record<string, unknown>, publicId: string, version: number, cloud: string) {
  const format = String(resource.format)
  const width = Number(resource.width), height = Number(resource.height), bytes = Number(resource.bytes)
  if (resource.public_id !== publicId || resource.version !== version || resource.resource_type !== 'image' || resource.type !== 'upload' || !['jpg', 'png', 'webp'].includes(format) || typeof resource.asset_id !== 'string' || !resource.asset_id || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > imageLimits.bytes || !Number.isInteger(width) || !Number.isInteger(height) || Math.min(width, height) < 1 || Math.max(width, height) > imageLimits.dimension || Number(resource.pages ?? 1) !== 1) throw new CommerceError(400, 'Fotografia inválida: use JPEG, PNG ou WebP estático, até 5 MB e 1600 pixels.')
  const expected = `https://res.cloudinary.com/${cloud}/image/upload/v${version}/${publicId}.${format}`
  if (resource.secure_url !== expected) throw new CommerceError(400, 'URL da fotografia inválida')
  return { format, width, height, bytes, assetId: resource.asset_id, url: expected, mime: format === 'jpg' ? 'image/jpeg' : `image/${format}` }
}
