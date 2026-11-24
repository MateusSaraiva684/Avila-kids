import { adminContext } from '../../services/identity-context'
import { adminOverview, reports } from '../../services/admin'
import { commerceResponse } from '../../services/store-context'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event)
  const query = getQuery(event)
  const to = Math.floor(Date.now() / 1000) + 1
  return { ...await adminOverview(db), reports: await reports(db, Number(query.from ?? to - 86400 * 30), Number(query.to ?? to)) }
}))
