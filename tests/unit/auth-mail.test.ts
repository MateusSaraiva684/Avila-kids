import { describe, expect, it, vi } from 'vitest'
import { authMailTransport, authMailUrl, configuredMail, trustedAuthOrigin } from '../../server/services/auth-mail'

const settings = { AUTH_EMAIL_ENABLED: 'true', AUTH_EMAIL_PROVIDER: 'resend', AUTH_EMAIL_FROM: 'operator@example.invalid', RESEND_API_KEY: 'test-only-key', RESEND_DOMAIN_ID: 'test-domain-id' }
describe('transactional auth email boundary', () => {
  it('has no default sender or implicit activation', () => {
    expect(configuredMail({})).toBe(false)
    expect(authMailTransport({})).toBeUndefined()
    expect(configuredMail({ ...settings, AUTH_EMAIL_ENABLED: 'TRUE' })).toBe(false)
    expect(configuredMail({ ...settings, AUTH_EMAIL_FROM: '' })).toBe(false)
    expect(configuredMail({ ...settings, RESEND_DOMAIN_ID: '../domains' })).toBe(false)
  })
  it('requires HTTPS or an exact loopback origin', () => {
    expect(trustedAuthOrigin('http://127.0.0.1:8790')).toBe('http://127.0.0.1:8790')
    for (const origin of ['http://example.invalid', 'https://example.invalid/path', 'https://user:password@example.invalid', 'javascript:alert(1)']) expect(() => trustedAuthOrigin(origin)).toThrow()
  })
  it('puts reset tokens in a fragment on the fixed trusted path', () => {
    const url = new URL(authMailUrl('https://shop.example.invalid', 'reset', 'opaque-test-token'))
    expect(url.pathname).toBe('/redefinir-senha')
    expect(url.search).toBe('')
    expect(url.hash).toBe('#token=opaque-test-token')
  })
  it('refuses an unverified or mismatching sender before a send', async () => {
    for (const domain of [{ name: 'example.invalid', status: 'pending' }, { name: 'other.invalid', status: 'verified' }]) {
      const request = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(domain))
      const transport = authMailTransport(settings, request)!
      await expect(transport.send({ kind: 'reset', to: 'customer@example.invalid', url: 'https://shop.example.invalid/redefinir-senha#token=test' })).rejects.toThrow('Remetente ainda não verificado')
      expect(request).toHaveBeenCalledTimes(1)
    }
  })
  it('uses only the verified configured sender and sanitizes failures', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ name: 'example.invalid', status: 'verified', capabilities: { sending: 'enabled' } })).mockResolvedValueOnce(Response.json({ privateError: 'sensitive-provider-detail' }, { status: 500 }))
    const transport = authMailTransport(settings, request)!
    await expect(transport.send({ kind: 'verify', to: 'customer@example.invalid', url: 'https://shop.example.invalid/verificar-email#token=test' })).rejects.toThrow('Serviço de e-mail indisponível')
    const payload = JSON.parse(String(request.mock.calls[1]![1]!.body))
    expect(payload.from).toBe(settings.AUTH_EMAIL_FROM)
    expect(payload.to).toEqual(['customer@example.invalid'])
    expect(request.mock.calls[1]![0]).toBe('https://api.resend.com/emails')
  })
})
