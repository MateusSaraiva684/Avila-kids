import nitro from '../.output-cloudflare/server/index.mjs'

// Exclusivo desta configuração: o artefato Nuxt validado permanece intacto.
export default {
  ...nitro,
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
