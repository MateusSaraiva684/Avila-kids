export const adminSections = [
  { group: 'GESTÃO', label: 'Visão geral', slug: '', icon: 'home' },
  { group: 'GESTÃO', label: 'Produtos', slug: 'produtos', icon: 'box' },
  { group: 'GESTÃO', label: 'Categorias', slug: 'categorias', icon: 'grid' },
  { group: 'GESTÃO', label: 'Estoque', slug: 'estoque', icon: 'layers' },
  { group: 'COMERCIAL', label: 'Pedidos', slug: 'pedidos', icon: 'bag' },
  { group: 'COMERCIAL', label: 'Vendas presenciais', slug: 'vendas', icon: 'store' },
  { group: 'COMERCIAL', label: 'Clientes', slug: 'clientes', icon: 'users' },
  { group: 'MARKETING', label: 'Promoções e cupons', slug: 'promocoes', icon: 'tag' },
  { group: 'MARKETING', label: 'Banners', slug: 'banners', icon: 'image' },
  { group: 'FINANCEIRO', label: 'Relatórios', slug: 'relatorios', icon: 'chart' },
  { group: 'SISTEMA', label: 'Configurações', slug: 'configuracoes', icon: 'settings' },
  { group: 'SISTEMA', label: 'Histórico', slug: 'historico', icon: 'clock' },
  { group: 'SISTEMA', label: 'Minha conta', slug: 'minha-conta', icon: 'user' },
] as const
export const adminHref = (slug: string) => '/admin' + (slug ? '/' + slug : '')
export const adminSection = (path: string) => adminSections.find(s => adminHref(s.slug) === path.replace(/\/+$/, ''))
