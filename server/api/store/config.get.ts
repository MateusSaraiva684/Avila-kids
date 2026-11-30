import { registrationClosed, storeEnv } from '../../services/store-context'
import { shopSettings } from '../../services/store-content'
export default defineEventHandler(async (event) => {
  const env = storeEnv(event)
  setResponseHeader(event, 'cache-control', 'no-store')
  const auth = env.AUTH_ENABLED === 'true' && !!env.DB && (env.BETTER_AUTH_SECRET?.length ?? 0) >= 32 && !!env.STORE_ORIGIN
  const phone = env.WHATSAPP_PHONE || (env.STORE_ENABLED === 'true' && env.DB ? (await shopSettings(env.DB)).whatsappPhone : '')
  return { ordering: env.STORE_ENABLED === 'true' && !!env.DB && /^55\d{10,11}$/.test(phone), auth, registration: auth && !await registrationClosed(env) }
})
