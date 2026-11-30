import { betterAuth } from 'better-auth'
import { twoFactor } from 'better-auth/plugins/two-factor'
import type { AuthMailTransport } from './auth-mail'
import { authMailUrl, trustedAuthOrigin } from './auth-mail'
import { authRateLimit } from './auth-rate-limit'
import { CommerceError } from './validation'

export function createStoreAuth(db: D1Database, secret: string, origin: string, options: { closedRegistration?: boolean; mail?: AuthMailTransport; waitUntil?: (operation: Promise<unknown>) => void } = {}) {
  origin = trustedAuthOrigin(origin)
  if (secret.length < 32) throw new CommerceError(503, 'Autenticação não configurada')
  const send = async (kind: 'verify' | 'reset', user: { id: string; email: string }, token: string) => {
    const operation = (async () => {
      try { await options.mail!.send({ kind, to: user.email, url: authMailUrl(origin, kind, token) }) }
      catch {
        await db.prepare('INSERT INTO audit_logs(id,operation,entity,entity_id,metadata_json) VALUES(?,?,?,?,?)')
          .bind(crypto.randomUUID(), 'auth.email.delivery_failed', 'auth_user', user.id, '{"reason_code":"mail_delivery_failed"}').run()
        throw new CommerceError(503, 'Serviço de e-mail indisponível')
      }
    })()
    if (options.waitUntil) options.waitUntil(operation.catch(() => {}))
    else await operation
  }
  return betterAuth({
    appName: 'Ávila Kids', baseURL: origin, basePath: '/api/auth', secret, database: db,
    trustedOrigins: [origin],
    user: { modelName: 'auth_user', changeEmail: { enabled: false } },
    session: { modelName: 'auth_session', expiresIn: 3600, updateAge: 0, cookieCache: { enabled: false } },
    account: { modelName: 'auth_account', accountLinking: { enabled: false } },
    verification: { modelName: 'auth_verification' },
    emailVerification: { expiresIn: 900, sendOnSignUp: !!options.mail, autoSignInAfterVerification: false,
      ...(options.mail ? { sendVerificationEmail: async ({ user, token }: { user: { id: string; email: string }; token: string }) => send('verify', user, token) } : {}),
    },
    emailAndPassword: { enabled: true, disableSignUp: options.closedRegistration === true, minPasswordLength: 12, maxPasswordLength: 128, revokeSessionsOnPasswordReset: true, resetPasswordTokenExpiresIn: 900,
      ...(options.mail ? { sendResetPassword: async ({ user, token }: { user: { id: string; email: string }; token: string }) => send('reset', user, token) } : {}),
      onPasswordReset: async ({ user }) => {
        await db.batch([
          db.prepare("DELETE FROM auth_verification WHERE identifier IN (SELECT '2fa-attempts-' || identifier FROM auth_verification WHERE value=?)").bind(user.id),
          db.prepare("DELETE FROM auth_verification WHERE value=? AND (identifier LIKE 'reset-password:%' OR identifier LIKE '2fa-%')").bind(user.id),
          db.prepare('INSERT INTO audit_logs(id,operation,entity,entity_id,actor_ref) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), 'auth.password.reset', 'auth_user', user.id, user.id),
        ])
      },
    },
    rateLimit: { enabled: true, storage: 'database', modelName: 'auth_rate_limit', window: 60, max: 60,
      customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 600, max: 5 }, '/two-factor/*': { window: 60, max: 5 } } },
    advanced: { useSecureCookies: origin.startsWith('https:'), defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:') }, ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
    plugins: [twoFactor({ issuer: 'Ávila Kids', twoFactorTable: 'auth_two_factor', skipVerificationOnEnable: false, accountLockout: { enabled: true, maxFailedAttempts: 5, durationSeconds: 900 } })],
    telemetry: { enabled: false }, logger: { disabled: true },
  })
}
export type StoreAuth = ReturnType<typeof createStoreAuth>
export async function requireIdentity(auth: StoreAuth, headers: Headers) {
  const identity = await auth.api.getSession({ headers })
  if (!identity) throw new CommerceError(401, 'Entre na sua conta')
  return identity
}
export async function requireAdminIdentity(db: D1Database, auth: StoreAuth, headers: Headers) {
  const identity = await requireIdentity(auth, headers)
  const allowed = await db.prepare(`SELECT m.user_id FROM admin_memberships m JOIN auth_user u ON u.id=m.user_id
    JOIN auth_session s ON s.userId=u.id JOIN admin_mfa_sessions f ON f.session_id=s.id
    WHERE m.user_id=? AND s.id=? AND s.expiresAt>? AND u.twoFactorEnabled=1
      AND (u.emailVerified=1 OR EXISTS(SELECT 1 FROM admin_owner_attestations a WHERE a.user_id=u.id) OR EXISTS(SELECT 1 FROM admin_owner o WHERE o.user_id=u.id))
      AND EXISTS(SELECT 1 FROM auth_two_factor t WHERE t.userId=u.id AND t.verified=1) AND f.verified_at>unixepoch()-3600`)
    .bind(identity.user.id, identity.session.id, new Date().toISOString()).first()
  if (!allowed) throw new CommerceError(403, 'Administração exige permissão e MFA nesta sessão')
  return identity
}
/** Único wrapper HTTP: registra prova de MFA somente após verificação real bem-sucedida. */
export async function handleStoreAuth(auth: StoreAuth, db: D1Database, request: Request) {
  const url = new URL(request.url)
  const origin = trustedAuthOrigin(new URL(auth.options.baseURL as string).origin)
  const path = url.pathname.replace('/api/auth', '')
  const mailConfigured = !!auth.options.emailAndPassword?.sendResetPassword && !!auth.options.emailVerification?.sendVerificationEmail
  const recoveryPaths = ['/request-password-reset', '/reset-password', '/send-verification-email', '/verify-email']
  const allowed = new Set(['/sign-up/email', '/sign-in/email', '/sign-out', '/get-session', '/update-user', '/change-password', '/two-factor/enable', '/two-factor/verify-totp', '/two-factor/verify-backup-code', '/two-factor/disable', '/two-factor/get-totp-uri', '/two-factor/generate-backup-codes', '/list-sessions', '/revoke-session', '/revoke-other-sessions', ...recoveryPaths])
  const json = (body: unknown, status: number) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
  if (path === '/sign-up/email' && auth.options.emailAndPassword?.disableSignUp) return json({ message: 'Cadastro fechado neste ambiente' }, 403)
  if (!allowed.has(path) || (recoveryPaths.includes(path) && !mailConfigured)) return json({ message: 'Recurso de autenticação indisponível' }, 503)
  if (recoveryPaths.includes(path) && url.search) return json({ message: 'Use o formulário seguro' }, 400)
  let body: Record<string, unknown> | undefined
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== origin || request.headers.get('sec-fetch-site') === 'cross-site') return json({ message: 'Origem inválida' }, 403)
    try { body = await request.clone().json() as Record<string, unknown> }
    catch { return json({ message: 'JSON inválido' }, 400) }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ message: 'JSON inválido' }, 400)
    for (const key of ['redirectTo', 'callbackURL']) if (body[key] !== undefined) {
      try {
        const target = new URL(String(body[key]), origin)
        if (target.origin !== origin || target.username || target.password || !['/minha-conta', '/redefinir-senha', '/verificar-email'].includes(target.pathname) || target.search || target.hash) return json({ message: 'Destino inválido' }, 403)
      }
      catch { return json({ message: 'Destino inválido' }, 403) }
    }
    if (body.trustDevice === true) return json({ message: 'Use MFA em cada novo acesso' }, 400)
    if (!await authRateLimit(db, request, path, body)) return json({ message: 'Tente novamente mais tarde' }, 429)
  }
  else if (recoveryPaths.includes(path)) return json({ message: 'Use o formulário seguro' }, 405)
  const started = Date.now()
  const genericRecovery = ['/request-password-reset', '/send-verification-email'].includes(path)
  if (genericRecovery && (typeof body?.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))) return json({ message: 'E-mail inválido' }, 400)
  if (path === '/verify-email') {
    if (typeof body?.token !== 'string' || body.token.length > 4096) return json({ message: 'Link inválido' }, 400)
    const verifiedUrl = new URL('/api/auth/verify-email', origin)
    verifiedUrl.searchParams.set('token', body.token)
    request = new Request(verifiedUrl, { headers: request.headers })
  }
  if (path === '/two-factor/disable') {
    const session = await auth.api.getSession({ headers: request.headers })
    if (session && await db.prepare('SELECT user_id FROM admin_memberships WHERE user_id=?').bind(session.user.id).first()) return Response.json({ message: 'Administradores devem manter MFA' }, { status: 403 })
  }
  const admittingSession = ['/sign-in/email', '/sign-up/email', '/two-factor/verify-totp', '/two-factor/verify-backup-code'].includes(path)
  const epoch = () => db.prepare("SELECT count(*) AS value FROM audit_logs WHERE operation='auth.password.changed'").first<{ value: number }>()
  const before = admittingSession ? (await epoch())!.value : 0
  const response = await auth.handler(request)
  if (admittingSession && response.ok && before !== (await epoch())!.value) {
    const data = await response.clone().json() as { token?: string }
    if (data.token) await db.prepare('DELETE FROM auth_session WHERE token=?').bind(data.token).run()
    return json({ message: 'A senha foi alterada durante o acesso. Entre novamente.' }, 401)
  }
  if (genericRecovery && response.status !== 429) {
    const remaining = 500 - (Date.now() - started)
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining))
    // Mesmo retorno para conta ausente, verificada ou falha do transportador.
    return json({ status: true, message: 'Se houver uma conta elegível, você receberá um e-mail com as instruções.' }, 200)
  }
  if (response.ok && ['/two-factor/verify-totp', '/two-factor/verify-backup-code'].includes(path)) {
    // A inscrição inicial rotaciona a sessão: o token do JSON pode referir-se à sessão antiga.
    // Resolver o cookie efetivo com a própria biblioteca antes de registrar a prova MFA.
    const cookies = new Map<string, string>()
    for (const part of (request.headers.get('cookie') ?? '').split(';')) { const i = part.indexOf('='); if (i > 0) cookies.set(part.slice(0, i).trim(), part.slice(i + 1).trim()) }
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0]!, i = pair.indexOf('=')
      if (i > 0) { if (/max-age=0/i.test(cookie)) cookies.delete(pair.slice(0, i)); else cookies.set(pair.slice(0, i), pair.slice(i + 1)) }
    }
    const headers = new Headers({ cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; ') })
    const identity = await auth.api.getSession({ headers })
    if (identity) await db.prepare(`INSERT INTO admin_mfa_sessions(session_id) SELECT s.id FROM auth_session s JOIN auth_user u ON u.id=s.userId WHERE s.id=? AND s.userId=? AND u.twoFactorEnabled=1 AND EXISTS(SELECT 1 FROM auth_two_factor t WHERE t.userId=u.id AND t.verified=1) ON CONFLICT(session_id) DO UPDATE SET verified_at=unixepoch()`)
      .bind(identity.session.id, identity.user.id).run()
  }
  response.headers.set('cache-control', 'no-store')
  response.headers.set('referrer-policy', 'no-referrer')
  return response
}
