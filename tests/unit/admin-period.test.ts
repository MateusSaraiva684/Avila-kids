import { describe, expect, it } from 'vitest'
import { businessDay, percentageChange, periodFromDates, presetPeriod, salesSeries } from '../../shared/utils/admin-period'
describe('administrative periods and comparisons', () => {
  const now = Date.parse('2026-11-27T15:00:00Z')
  it('uses Fortaleza calendar boundaries and inclusive custom end dates', () => {
    expect(businessDay(Date.parse('2026-11-28T02:59:59Z'))).toBe('2026-11-27')
    const today = presetPeriod('today', now)
    expect(new Date(today.from * 1000).toISOString()).toBe('2026-11-27T03:00:00.000Z')
    expect(today.to - today.from).toBe(86400)
    expect(presetPeriod('7days', now).start).toBe('2026-11-21')
    expect(presetPeriod('30days', now).start).toBe('2026-10-29')
    expect(presetPeriod('month', now).start).toBe('2026-11-01')
    expect(presetPeriod('year', now).start).toBe('2026-01-01')
  })
  it('handles previous months across years and leap days', () => {
    const previous = presetPeriod('previousMonth', Date.parse('2026-01-08T12:00:00Z'))
    expect([previous.start, previous.end]).toEqual(['2025-12-01', '2025-12-31'])
    expect(presetPeriod('previousMonth', Date.parse('2024-03-03T12:00:00Z')).end).toBe('2024-02-29')
  })
  it('refuses invalid/reversed dates and oversized ranges before querying data', () => {
    for (const dates of [['2026-02-30', '2026-03-01'], ['2026-11-28', '2026-11-27'], ['2020-01-01', '2026-01-01'], ['invalid', '2026-01-01']]) expect(() => periodFromDates(dates[0]!, dates[1]!)).toThrow()
  })
  it('does not invent comparisons with a zero denominator', () => {
    expect(percentageChange(0, 0)).toBeNull()
    expect(percentageChange(100, 0)).toBeNull()
    expect(percentageChange(0, 100)).toBe(-100)
    expect(percentageChange(125, 100)).toBe(25)
  })
  it('fills missing calendar days with real zero sales without dropping zero-value periods', () => {
    const range = periodFromDates('2026-11-25', '2026-11-27')
    expect(salesSeries([{ day: '2026-11-26', totalCents: 6500 }], range.from, range.to)).toEqual([{ day: '2026-11-25', totalCents: 0 }, { day: '2026-11-26', totalCents: 6500 }, { day: '2026-11-27', totalCents: 0 }])
  })
})
