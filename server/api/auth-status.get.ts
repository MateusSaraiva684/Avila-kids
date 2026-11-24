import { configuredMail } from '../services/auth-mail'
import { storeEnv } from '../services/store-context'
export default defineEventHandler(event => {
  const env = storeEnv(event)
  setResponseHeader(event, 'cache-control', 'no-store')
  return { recovery: env.AUTH_ENABLED === 'true' && !!env.DB && !!env.STORE_ORIGIN && (env.BETTER_AUTH_SECRET?.length ?? 0) >= 32 && configuredMail(env) }
})
