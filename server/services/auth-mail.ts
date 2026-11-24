import { CommerceError } from './validation'

export interface AuthMail { kind: 'reset' | 'verify'; to: string; url: string }
export interface AuthMailTransport { send(message: AuthMail): Promise<void> }
export interface AuthMailEnv { AUTH_EMAIL_ENABLED?: string; AUTH_EMAIL_PROVIDER?: string; AUTH_EMAIL_FROM?: string; RESEND_API_KEY?: string; RESEND_DOMAIN_ID?: string }
/** Sem remetente padrão, sem SDK Node ou captura global de tokens. */
export function configuredMail(env: AuthMailEnv): boolean {
  return env.AUTH_EMAIL_ENABLED === 'true' && env.AUTH_EMAIL_PROVIDER === 'resend' &&
    /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(env.AUTH_EMAIL_FROM ?? '') &&
    !!env.RESEND_API_KEY && /^[a-zA-Z0-9-]+$/.test(env.RESEND_DOMAIN_ID ?? '')
}
export function authMailTransport(env: AuthMailEnv, requestFetch: typeof fetch = fetch): AuthMailTransport | undefined {
  if (!configuredMail(env)) return undefined
  return { async send(message) {
    // Consulta read-only do domínio antes do envio; falha fechada se não estiver verificado.
    const headers = { authorization: `Bearer ${env.RESEND_API_KEY}` }
    const domainResponse = await requestFetch(`https://api.resend.com/domains/${env.RESEND_DOMAIN_ID}`, { headers, signal: AbortSignal.timeout(8000), redirect: 'error' })
    if (!domainResponse.ok) throw new CommerceError(503, 'Serviço de e-mail indisponível')
    const domain = await domainResponse.json() as { name?: string; status?: string; capabilities?: { sending?: string } }
    const senderDomain = env.AUTH_EMAIL_FROM!.split('@')[1]!.toLowerCase()
    if (domain.status !== 'verified' || domain.name?.toLowerCase() !== senderDomain || (domain.capabilities?.sending && domain.capabilities.sending !== 'enabled')) throw new CommerceError(503, 'Remetente ainda não verificado')
    const subject = message.kind === 'reset' ? 'Redefinir sua senha · Ávila Kids' : 'Verificar seu e-mail · Ávila Kids'
    const response = await requestFetch('https://api.resend.com/emails', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, signal: AbortSignal.timeout(8000), redirect: 'error', body: JSON.stringify({ from: env.AUTH_EMAIL_FROM, to: [message.to], subject, text: `${subject}\n\nAbra este link da Ávila Kids, válido por 15 minutos:\n${message.url}\n\nSe não foi você, ignore esta mensagem. Nunca compartilhe o link ou seus códigos de recuperação.` }) })
    if (!response.ok) throw new CommerceError(503, 'Serviço de e-mail indisponível')
  } }
}
export function trustedAuthOrigin(value: string): string {
  let url: URL
  try { url = new URL(value) } catch { throw new CommerceError(503, 'Origem não configurada') }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (value !== url.origin || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) throw new CommerceError(503, 'Origem não configurada')
  return url.origin
}
/** Homologação atual e loopback de testes explícitos; nunca aceita origem arbitrária do ambiente. */
export function storeAuthOrigin(value: string): string {
  const origin = trustedAuthOrigin(value)
  const url = new URL(origin)
  if (origin !== 'https://avila-kids-homologacao.mateussaraiva684.workers.dev' &&
    !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))) throw new CommerceError(503, 'Origem não autorizada')
  return origin
}
export function authMailUrl(origin: string, kind: 'reset' | 'verify', token: string) {
  const path = kind === 'reset' ? '/redefinir-senha' : '/verificar-email'
  // Fragmento não é enviado ao servidor nem incluído no Referrer.
  return `${trustedAuthOrigin(origin)}${path}#token=${encodeURIComponent(token)}`
}
