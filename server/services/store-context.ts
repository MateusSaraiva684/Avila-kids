import type { H3Event } from 'h3'
import { createError, getHeader, getRequestWebStream, isError, setResponseHeader } from 'h3'
import { storeAuthOrigin, type AuthMailEnv } from './auth-mail'
import { CommerceError } from './validation'

export interface StoreEnv extends AuthMailEnv { CLOUDINARY_CLOUD_NAME?: string; CLOUDINARY_API_KEY?: string; CLOUDINARY_API_SECRET?: string; ADMIN_ENABLED?: string; DB?: D1Database; STORE_ENABLED?: string; STORE_ORIGIN?: string; WHATSAPP_PHONE?: string; AUTH_ENABLED?: string; BETTER_AUTH_SECRET?: string }
export function authRuntimeOrigin(env: StoreEnv) { return storeAuthOrigin(env.STORE_ORIGIN ?? '') }
// O cadastro público só existe no ensaio de comércio em loopback, com opt-in explícito de STORE_ENABLED.
export function closedRegistration(env: StoreEnv) {
  return !(env.STORE_ENABLED === 'true' && new URL(authRuntimeOrigin(env)).protocol === 'http:')
}
export async function registrationClosed(env: StoreEnv) {
  if (env.STORE_ENABLED !== 'true' || !env.DB) return true
  const row = await env.DB.prepare('SELECT content_json FROM store_settings WHERE singleton=1').first<{ content_json: string }>()
  return row ? (JSON.parse(row.content_json) as { customerRegistration?: boolean }).customerRegistration !== true : closedRegistration(env)
}
export function storeEnv(event: H3Event): StoreEnv {
  return (event.context.cloudflare as { env?: StoreEnv } | undefined)?.env ?? {}
}
export function storeDB(event: H3Event) {
  setResponseHeader(event, 'cache-control', 'no-store')
  const env = storeEnv(event)
  if (env.STORE_ENABLED !== 'true' || !env.DB) throw createError({ statusCode: 503, statusMessage: 'Loja indisponível' })
  return env.DB
}
/** Auth/admin podem ser ensaiados sem ativar catálogo ou checkout. */
export function authDB(event: H3Event) {
  setResponseHeader(event, 'cache-control', 'no-store')
  const env = storeEnv(event)
  if (env.AUTH_ENABLED !== 'true' || !env.DB) throw createError({ statusCode: 503, statusMessage: 'Autenticação indisponível' })
  return env.DB
}
export function sameOrigin(event: H3Event) {
  const origin = storeEnv(event).STORE_ORIGIN
  if (!origin || getHeader(event, 'origin') !== origin || getHeader(event, 'sec-fetch-site') === 'cross-site') throw createError({ statusCode: 403, statusMessage: 'Origem inválida' })
  if (!getHeader(event, 'content-type')?.startsWith('application/json')) throw createError({ statusCode: 415, statusMessage: 'Use JSON' })
}
export async function boundedBody(event: H3Event, limit = 16384) {
  const reader = getRequestWebStream(event)?.getReader()
  if (!reader) throw createError({ statusCode: 400, statusMessage: 'Corpo ausente' })
  let size = 0
  const chunks: Uint8Array[] = []
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw createError({ statusCode: 413, statusMessage: 'Corpo muito grande' })
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  try { return JSON.parse(new TextDecoder().decode(bytes)) as unknown }
  catch { throw createError({ statusCode: 400, statusMessage: 'JSON inválido' }) }
}
export async function publicRateLimit(event: H3Event, db: D1Database) {
  const raw = getHeader(event, 'cf-connecting-ip') ?? 'local-shared'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const key = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('')
  const row = await db.prepare(`INSERT INTO storefront_rate_limits(key,window_start,attempts) VALUES(?,unixepoch(),1)
    ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window_start<unixepoch()-600 THEN 1 ELSE attempts+1 END,
      window_start=CASE WHEN window_start<unixepoch()-600 THEN unixepoch() ELSE window_start END RETURNING attempts`).bind(key).first<{ attempts: number }>()
  if (!row || row.attempts > 10) throw createError({ statusCode: 429, statusMessage: 'Tente novamente mais tarde' })
}
export async function commerceResponse<T>(operation: () => Promise<T>) {
  try { return await operation() }
  catch (error) {
    if (isError(error) && [400, 401, 403, 413, 415, 429, 503].includes(error.statusCode)) throw error
    if (error instanceof CommerceError) throw createError({ statusCode: error.status, statusMessage: error.message })
    throw createError({ statusCode: 409, statusMessage: 'Operação não concluída. Revise os dados e tente novamente.' })
  }
}

/** Vincula envio assíncrono à vida da requisição Workers, sem expor tokens em logs. */
export function authBackground(event: H3Event) {
  const context = (event.context.cloudflare as { context?: { waitUntil(operation: Promise<unknown>): void } } | undefined)?.context
  return context ? (operation: Promise<unknown>) => context.waitUntil(operation) : undefined
}
