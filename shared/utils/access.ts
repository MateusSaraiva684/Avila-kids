/** Temporary fail-closed boundary. Never replace with a client-only auth check. */
export function isAdminPath(path: string): boolean {
  const normalized = path.toLowerCase().replace(/\/+$/, '')
  return normalized === '/admin' || normalized.startsWith('/admin/')
    || normalized === '/api/admin' || normalized.startsWith('/api/admin/')
}
