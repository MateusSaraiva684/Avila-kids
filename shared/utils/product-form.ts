export function productSlug(name: string) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 150).replace(/-$/, '') || 'produto'
}
export function automaticSku(id: string) { return 'AK-' + id.replace(/-/g, '').toUpperCase() }
export function parseBRMoney(value: string): number | null {
  const clean = value.replace(/R\$\s*/g, '').trim()
  if (!clean) return null
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(clean)) return NaN
  const [whole = '0', decimal = ''] = clean.replace(/\./g, '').split(',')
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
}
export function brMoneyInput(cents: number | null | undefined) { return cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',') }
export function grossMargin(cost: number | null, sale: number | null) { return cost == null || sale == null || sale <= 0 || !Number.isFinite(sale) || !Number.isFinite(cost) ? null : (sale - cost) / sale * 100 }
export const commonSizes = ['RN', 'P', 'M', 'G', 'GG', '0–3 meses', '3–6 meses', '6–9 meses', '9–12 meses', '1', '2', '3', '4', '6', '8', '10', '12', '14', '16', '18']
export const commonColors = ['Branco', 'Preto', 'Rosa', 'Azul', 'Amarelo', 'Verde', 'Vermelho', 'Lilás', 'Bege', 'Estampado']
