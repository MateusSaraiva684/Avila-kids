import type { H3Event } from 'h3'
import { getRequestHeaders } from 'h3'
import { createStoreAuth, requireAdminIdentity, requireIdentity } from './auth'
import { authMailTransport } from './auth-mail'
import { authDB, authBackground, authRuntimeOrigin, closedRegistration, storeEnv } from './store-context'
import { CommerceError } from './validation'
import { customerForSubject } from './customer'
export function authContext(event: H3Event) {
  const db = authDB(event)
  const env = storeEnv(event)
  if (env.AUTH_ENABLED !== 'true' || !env.BETTER_AUTH_SECRET || !env.STORE_ORIGIN) throw new CommerceError(503, 'Autenticação indisponível')
  const headers = new Headers()
  for (const [key, value] of Object.entries(getRequestHeaders(event))) { if (value !== undefined) headers.set(key, value) }
  return { db, auth: createStoreAuth(db, env.BETTER_AUTH_SECRET, authRuntimeOrigin(env), { closedRegistration: closedRegistration(env), mail: authMailTransport(env), waitUntil: authBackground(event) }), headers }
}
export async function customerContext(event: H3Event) {
  const ctx = authContext(event)
  const session = await requireIdentity(ctx.auth, ctx.headers)
  return { ...ctx, customer: await customerForSubject(ctx.db, session.user.id, session.user.name, session.user.email) }
}
export async function adminContext(event: H3Event) {
  if (storeEnv(event).ADMIN_ENABLED !== 'true') throw new CommerceError(503, 'Administração indisponível')
  const ctx = authContext(event)
  const origin = ctx.headers.get('origin')
  if ((origin && origin !== authRuntimeOrigin(storeEnv(event))) || ctx.headers.get('sec-fetch-site') === 'cross-site') throw new CommerceError(403, 'Origem inválida')
  const session = await requireAdminIdentity(ctx.db, ctx.auth, ctx.headers)
  return { ...ctx, actor: session.user.id }
}
/** Somente a tela de inscrição; não concede acesso às operações administrativas. */
export async function adminEnrollmentContext(event: H3Event) {
  if (storeEnv(event).ADMIN_ENABLED !== 'true') throw new CommerceError(503, 'Administração indisponível')
  const ctx = authContext(event)
  const identity = await requireIdentity(ctx.auth, ctx.headers)
  const owner = await ctx.db.prepare('SELECT user_id FROM admin_owner WHERE user_id=?').bind(identity.user.id).first()
  if (!owner || !await ctx.db.prepare('SELECT user_id FROM admin_memberships WHERE user_id=?').bind(identity.user.id).first()) throw new CommerceError(403, 'Configuração exclusiva do administrador')
  return { ...ctx, identity }
}
