const daySeconds = 86400
export type AdminPreset = 'today' | '7days' | '30days' | 'month' | 'previousMonth' | 'year' | 'custom'
export function businessDay(now = Date.now()) { return new Date(now - 10800000).toISOString().slice(0, 10) }
export function periodFromDates(start: string, end: string) {
  const parse = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Informe as duas datas.')
    const ms = Date.parse(`${value}T00:00:00Z`)
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) throw new Error('Data inválida.')
    return ms / 1000 + 10800
  }
  const from = parse(start), to = parse(end) + daySeconds
  if (from < 0 || to <= from || to - from > 366 * daySeconds) throw new Error('Escolha um período de até 366 dias, com início anterior ao fim.')
  return { from, to, start, end }
}
export function presetPeriod(preset: Exclude<AdminPreset, 'custom'>, now = Date.now()) {
  const end = businessDay(now), day = new Date(`${end}T00:00:00Z`)
  let start = end, last = end
  if (preset === '7days' || preset === '30days') { day.setUTCDate(day.getUTCDate() - (preset === '7days' ? 6 : 29)); start = day.toISOString().slice(0, 10) }
  if (preset === 'month') start = end.slice(0, 7) + '-01'
  if (preset === 'year') start = end.slice(0, 4) + '-01-01'
  if (preset === 'previousMonth') {
    day.setUTCDate(1); day.setUTCDate(0); last = day.toISOString().slice(0, 10); start = last.slice(0, 7) + '-01'
  }
  return periodFromDates(start, last)
}
export function percentageChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round((current - previous) / previous * 1000) / 10 : null
}
export function salesSeries(daily: { day: string; totalCents: number }[], from: number, to: number) {
  const values = new Map(daily.map(row => [row.day, Number(row.totalCents)]))
  const points: { day: string; totalCents: number }[] = []
  for (let value = from; value < to && points.length < 366; value += daySeconds) {
    const day = businessDay(value * 1000)
    points.push({ day, totalCents: values.get(day) ?? 0 })
  }
  return points
}
