import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  runtimeConfig: { public: { enableDesignDemo: false } },
  vite: { plugins: [tailwindcss()] },
  typescript: { strict: true },
  // Opt-in: o build Node e o desenvolvimento mantêm suas configurações.
  $env: {
    cloudflare: {
      nitro: {
        preset: 'cloudflare_module',
        output: { dir: '.output-cloudflare' },
        cloudflare: { deployConfig: true, nodeCompat: true },
      },
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'Ávila Kids',
      titleTemplate: '%s | Ávila Kids',
      meta: [{ name: 'description', content: 'Moda infantil e adolescente. Loja virtual Ávila Kids em preparação.' }],
    },
  },
  routeRules: {
    '/admin': { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } },
    '/admin/**': { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } },
    '/minha-conta': { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } },
    '/minha-conta/**': { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } },
  },
})
