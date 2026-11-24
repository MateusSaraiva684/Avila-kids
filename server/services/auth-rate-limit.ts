/** Contadores atômicos em D1; nenhuma senha, token ou e-mail em texto é registrado. */
export async function authRateLimit(db: D1Database, request: Request, path: string, body?: Record<string, unknown>) {
  const sensitive = ['/sign-in/email', '/sign-up/email', '/request-password-reset', '/reset-password', '/send-verification-email', '/verify-email'].includes(path) || path.startsWith('/two-factor/')
  if (!sensitive || request.method !== 'POST') return true
  const scope = path.startsWith('/two-factor/') ? 'mfa' : path
  const fingerprint = async (value: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(v => v.toString(16).padStart(2, '0')).join('')
  const keys = [{ key: await fingerprint(`auth:${scope}:ip:${request.headers.get('cf-connecting-ip') ?? 'local-shared'}`), max: 5, window: 60 }]
  if (typeof body?.email === 'string') keys.push({ key: await fingerprint(`auth:${scope}:email:${body.email.trim().toLowerCase()}`), max: path === '/request-password-reset' || path === '/send-verification-email' ? 3 : 15, window: 900 })
  for (const key of keys) {
    const result = await db.prepare(`INSERT INTO storefront_rate_limits(key,window_start,attempts) VALUES(?,unixepoch(),1)
      ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window_start<=unixepoch()-? THEN 1 ELSE attempts+1 END,
        window_start=CASE WHEN window_start<=unixepoch()-? THEN unixepoch() ELSE window_start END RETURNING attempts`)
      .bind(key.key, key.window, key.window).first<{ attempts: number }>()
    if (!result || result.attempts > key.max) return false
  }
  return true
}
