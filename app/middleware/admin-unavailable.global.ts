import { isAdminPath } from '#shared/utils/access'

export default defineNuxtRouteMiddleware(async (to) => {
  if (!isAdminPath(to.path)) return
  if (to.path === '/admin/configurar-mfa') {
    try { await useRequestFetch()('/api/account/admin-enrollment'); return }
    catch { return navigateTo('/entrar?destino=admin') }
  }
  try { await useRequestFetch()('/api/admin/access') }
  catch (error) {
    const code = (error as { statusCode?: number; status?: number }).statusCode ?? (error as { status?: number }).status ?? 503
    if (code === 401) return navigateTo('/entrar?destino=admin')
    throw createError({ statusCode: code === 403 ? 403 : 503, statusMessage: code === 403 ? 'Acesso administrativo recusado' : 'Administração indisponível' })
  }
})
