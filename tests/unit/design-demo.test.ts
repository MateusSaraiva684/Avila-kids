import { describe, expect, it } from 'vitest'
import { isDesignDemoEnabled } from '../../app/utils/design-demo'

describe('local design demonstration opt-in', () => {
  it.each([true, 'true'])('accepts explicit %s only in development', (flag) => {
    expect(isDesignDemoEnabled(flag, true)).toBe(true)
    expect(isDesignDemoEnabled(flag, false)).toBe(false)
  })

  it.each([false, 'false', undefined, null, '', 0, 1, '1', 'TRUE', ' true ', {}, []])('does not coerce %j into an opt-in', (flag) => {
    expect(isDesignDemoEnabled(flag, true)).toBe(false)
    expect(isDesignDemoEnabled(flag, false)).toBe(false)
  })
})
