import { closedRegistration, storeEnv } from '../../services/store-context'
export default defineEventHandler((event) => {
  const env = storeEnv(event)
  setResponseHeader(event, 'cache-control', 'no-store')
  const auth = env.AUTH_ENABLED === 'true' && !!env.DB && (env.BETTER_AUTH_SECRET?.length ?? 0) >= 32 && !!env.STORE_ORIGIN
  return { ordering: env.STORE_ENABLED === 'true' && !!env.DB && /^55\d{10,11}$/.test(env.WHATSAPP_PHONE ?? ''), auth, registration: auth && !closedRegistration(env) }
})
