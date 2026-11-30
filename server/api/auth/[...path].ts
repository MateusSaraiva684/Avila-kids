import { getRequestHeaders, toWebRequest, sendWebResponse } from 'h3'
import { authMailTransport } from '../../services/auth-mail'
import { createStoreAuth, handleStoreAuth } from '../../services/auth'
import { boundedBody, sameOrigin, authDB, authBackground, authRuntimeOrigin, registrationClosed, storeEnv } from '../../services/store-context'
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  const db = authDB(event)
  const env = storeEnv(event)
  if (env.AUTH_ENABLED !== 'true' || !env.BETTER_AUTH_SECRET || !env.STORE_ORIGIN) throw createError({ statusCode: 503, statusMessage: 'Autenticação indisponível' })
  let request: Request
  if (event.method === 'POST') {
    sameOrigin(event)
    const headers = new Headers()
    for (const [key, value] of Object.entries(getRequestHeaders(event))) { if (value !== undefined && key !== 'content-length') headers.set(key, value) }
    const body = await boundedBody(event)
    request = new Request(new URL(event.path, env.STORE_ORIGIN), { method: 'POST', headers, body: JSON.stringify(body) })
  }
  else request = toWebRequest(event)
  return sendWebResponse(event, await handleStoreAuth(createStoreAuth(db, env.BETTER_AUTH_SECRET, authRuntimeOrigin(env), { closedRegistration: await registrationClosed(env), mail: authMailTransport(env), waitUntil: authBackground(event) }), db, request))
})
