import { categories } from '../../repositories/catalog'
import { storeDB, storeEnv } from '../../services/store-context'
export default defineEventHandler(async (event) => {
  const env = storeEnv(event)
  if (env.STORE_ENABLED !== 'true' || !env.DB) return []
  return categories(storeDB(event))
})
