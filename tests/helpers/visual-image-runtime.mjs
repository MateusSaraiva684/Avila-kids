// Fixture exclusiva dos testes locais. Nunca usada no entrypoint de publicação.
import application from '../../.output-cloudflare/server/index.mjs'
const requestFetch = globalThis.fetch
// Simula somente a fronteira Cloudinary; autenticação, D1 e associação são reais no workerd local.
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input)
  if (url.startsWith('https://api.cloudinary.com/v1_1/local-visual/')) {
    const request = new Request(input, init)
    if (request.redirect !== 'manual') throw new Error('Expected manual upstream redirects')
    if (url.includes('/config?')) return Response.json({ settings: { folder_mode: 'dynamic' } })
    if (url.includes('/resources/image/upload/')) {
      const publicId = decodeURIComponent(url.split('/resources/image/upload/')[1].split('?')[0])
      return Response.json({ public_id: publicId, version: 123, resource_type: 'image', type: 'upload', asset_id: publicId.split('/').at(-1), width: 600, height: 800, bytes: 12345, format: 'webp', secure_url: `https://res.cloudinary.com/local-visual/image/upload/v123/${publicId}.webp` })
    }
    if (url.endsWith('/image/destroy')) return Response.json({ result: 'ok' })
    throw new Error('Unexpected fixture request')
  }
  return requestFetch(input, init)
}
export default { ...application, fetch(request, env, context) {
  if (!['127.0.0.1', 'localhost'].includes(new URL(env.STORE_ORIGIN).hostname)) throw new Error('Visual fixture is restricted to loopback')
  return application.fetch(request, env, context)
} }
