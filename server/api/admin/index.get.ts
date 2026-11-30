import { adminContext } from '../../services/identity-context'
import { adminOverview, reports } from '../../services/admin'
import { commerceResponse } from '../../services/store-context'
import { adminDashboard } from '../../services/admin-dashboard'
import { presetPeriod } from '#shared/utils/admin-period'
import { integer } from '../../services/validation'
export default defineEventHandler(event => commerceResponse(async () => {
  const { db } = await adminContext(event)
  const query = getQuery(event)
  const defaults = presetPeriod('30days')
  const from = Number(query.from ?? defaults.from), to = Number(query.to ?? defaults.to)
  integer(from, 9_000_000_000); integer(to, Math.min(9_000_000_000, from + 366 * 86400), from + 1)
  const overview = await adminOverview(db)
  const [periodReports, dashboard] = await Promise.all([reports(db, from, to), adminDashboard(db, from, to, overview.settings.lowStockThreshold)])
  return { ...overview, reports: periodReports, dashboard }
}))
