import { adminContext, adminEnrollmentContext } from '../services/identity-context'
import { commerceResponse, storeEnv } from '../services/store-context'
import { isAdminPath } from '#shared/utils/access'

export default defineEventHandler(async (event) => {
  // Normalize encoded path segments; query strings do not affect this boundary.
  const path = getRequestURL(event).pathname
  let decoded: string
  try { decoded = decodeURIComponent(path) }
  catch { throw createError({ statusCode: 400, statusMessage: 'Invalid URL' }) }
  if (!isAdminPath(decoded)) return
  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  if (storeEnv(event).ADMIN_ENABLED !== 'true') throw createError({ statusCode: 503, statusMessage: 'Administration unavailable', message: 'Administração indisponível até a ativação controlada.' })
  await commerceResponse(async () => {
    if (decoded === '/admin/configurar-mfa') await adminEnrollmentContext(event)
    else await adminContext(event)
  })
})
