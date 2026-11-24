import { describe, expect, it } from 'vitest'
import { isAdminPath } from '../../shared/utils/access'

const sections = ['produtos', 'estoque', 'pedidos', 'vendas', 'clientes', 'promocoes', 'financeiro', 'configuracoes']

describe('temporary administrative boundary', () => {
  it.each(['/admin', '/admin/', '/ADMIN', '/admin/nested/path', '/api/admin', '/api/admin/', '/API/ADMIN/financeiro', ...sections.map(section => `/admin/${section}`)])('denies %s', (path) => {
    expect(isAdminPath(path)).toBe(true)
  })
  it.each(['/', '/produtos', '/entrar', '/minha-conta', '/administrador', '/administer', '/api/administrator', '/produtos/admin'])('does not capture public or unrelated path %s', (path) => {
    expect(isAdminPath(path)).toBe(false)
  })
})
