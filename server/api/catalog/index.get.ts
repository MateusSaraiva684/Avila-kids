import { expireRequests } from '../../services/orders'
import { catalog } from '../../repositories/catalog'
import { storeDB, storeEnv, commerceResponse } from '../../services/store-context'
import { integer, text } from '../../services/validation'
export default defineEventHandler(async (event) => {
  const env = storeEnv(event)
  if (env.STORE_ENABLED !== 'true' || !env.DB) return { enabled: false, products: [] }
  return commerceResponse(async () => {
    await expireRequests(env.DB!)
    const q = getQuery(event)
    const products = await catalog(storeDB(event), { search: text(q.q ?? '', 100, 0), category: text(q.category ?? '', 160, 0), size: text(q.size ?? '', 40, 0), slug: text(q.slug ?? '', 200, 0), offset: integer(Number(q.offset ?? 0), 10000) })
    return { enabled: true, products, origin: env.STORE_ORIGIN }
  })
})
