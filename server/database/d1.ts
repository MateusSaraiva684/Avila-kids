import type { H3Event } from 'h3'

/** Nitro 2: obtém binding apenas do contexto da requisição, nunca runtimeConfig.public. */
export function requireLocalD1(event: H3Event): D1Database {
  const cloudflare = event.context.cloudflare as { env?: Partial<AvilaD1Bindings> } | undefined
  const db = cloudflare?.env?.DB
  if (!db) throw new Error('D1 binding unavailable in this runtime')
  return db
}
