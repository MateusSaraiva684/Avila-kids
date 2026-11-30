import { scheduledImageCleanup } from '../server/services/product-images.ts'
import nitro from '../.output-cloudflare/server/index.mjs'

// Exclusivo desta configuração: o artefato Nuxt validado permanece intacto.
export default {
  ...nitro,
  async scheduled(_event, env, context) {
    context.waitUntil(scheduledImageCleanup(env.DB, env).catch(() => { console.error('image_cleanup_failed_retry_next_run') }))
  },
  async fetch(request, env, context) {
    const response = await nitro.fetch(request, env, context)
    if (!(response.headers.get('content-type') || '').includes('text/html')) return response
    const headers = new Headers(response.headers)
    headers.set('x-robots-tag', 'noindex, nofollow')
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  },
}
