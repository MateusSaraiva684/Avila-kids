/** Accept only an explicit opt-in, and never allow a production build. */
export function isDesignDemoEnabled(flag: unknown, development: boolean): boolean {
  return development && (flag === true || flag === 'true')
}
