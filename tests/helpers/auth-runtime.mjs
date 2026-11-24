// Somente fixtures locais, nunca importadas pelo servidor de produção.
export function localMailTransport() {
  const messages = []
  return { messages, transport: { async send(message) { messages.push({ ...message }) } } }
}
export function authClient(auth, db, handler, origin, ip = '192.0.2.100') {
  const jar = new Map()
  const headers = () => new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') })
  return {
    headers,
    async call(path, body, options = {}) {
      const h = headers()
      h.set('origin', options.origin ?? origin); h.set('cf-connecting-ip', options.ip ?? ip)
      if (body !== undefined) h.set('content-type', 'application/json')
      const response = await handler(auth, db, new Request(origin + '/api/auth' + path, { method: body === undefined ? 'GET' : 'POST', headers: h, body: body === undefined ? undefined : JSON.stringify(body) }))
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(';'); const n = pair.indexOf('=')
        if (/max-age=0/i.test(cookie)) jar.delete(pair.slice(0, n))
        else jar.set(pair.slice(0, n), pair.slice(n + 1))
      }
      return { response, data: await response.json() }
    },
  }
}
export async function totp(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const char of base32.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(char).toString(2).padStart(5, '0')
  const secret = new Uint8Array(Math.floor(bits.length / 8))
  for (let i = 0; i < secret.length; i++) secret[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2)
  const counter = new Uint8Array(8)
  new DataView(counter.buffer).setBigUint64(0, BigInt(Math.floor(Date.now() / 30000)))
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter))
  return ((new DataView(digest.buffer).getUint32(digest[19] & 15) & 0x7fffffff) % 1000000).toString().padStart(6, '0')
}
