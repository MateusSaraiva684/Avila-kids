import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({ ignores: ['server/types/d1.generated.d.ts', '.output/**', '.output-cloudflare/**', '.wrangler/**', 'coverage/**'] })
