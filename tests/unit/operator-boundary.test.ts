import { describe, expect, it, vi } from 'vitest'
import { cloudflareOperator } from '../../scripts/lib/cloudflare-operator.mjs'
import { storeAuthOrigin } from '../../server/services/auth-mail'
import { closedRegistration } from '../../server/services/store-context'

describe('closed administration runtime', () => {
  it('accepts only exact homologation or HTTP loopback and closes public registration', () => {
    const origin = 'https://avila-kids-homologacao.mateussaraiva684.workers.dev'
    expect(storeAuthOrigin(origin)).toBe(origin)
    for (const value of ['https://attacker.invalid', origin + '/', origin + '.attacker.invalid', origin + '/path', 'https://user:pass@' + new URL(origin).host, 'https://localhost:8790', 'http://0.0.0.0:8790']) expect(() => storeAuthOrigin(value)).toThrow()
    expect(closedRegistration({ STORE_ORIGIN: origin, STORE_ENABLED: 'true' })).toBe(true)
    expect(closedRegistration({ STORE_ORIGIN: 'http://127.0.0.1:8790', STORE_ENABLED: 'false' })).toBe(true)
    expect(closedRegistration({ STORE_ORIGIN: 'http://127.0.0.1:8790', STORE_ENABLED: 'true' })).toBe(false)
  })
})
describe('private Cloudflare control plane transport', () => {
  it('authorizes the single owner through existing OAuth without an approval file or independent operator', async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ success: true, result: { id: 'authenticated-owner-fixture' } }))
      .mockResolvedValueOnce(Response.json({ success: true, result: { uuid: '0ec0119b-55c5-4f60-87d4-75b07d5c1607', name: 'avila-kids-db' } }))
      .mockResolvedValueOnce(Response.json({ success: true, result: { bindings: [
        { name: 'DB', id: '0ec0119b-55c5-4f60-87d4-75b07d5c1607' },
        { name: 'STORE_ORIGIN', text: 'https://avila-kids-homologacao.mateussaraiva684.workers.dev' },
        { name: 'BETTER_AUTH_SECRET', type: 'secret_text' },
      ] } }))
      .mockResolvedValueOnce(Response.json({ success: true, result: [
        { results: [...Array.from({ length: 7 }, (_, i) => ({ name: `fixture-${i}` })), { name: '0008_single_owner_store.sql' }] },
        { results: [{ quick_check: 'ok' }] }, { results: [] },
      ] }))
    const result = await cloudflareOperator('local-test-only', request).preflightOwner('oauth')
    expect(result.actor).toMatch(/^cf-user:[a-f0-9]{64}$/)
    expect(result.actor).not.toContain('authenticated-owner-fixture')
    expect(request.mock.calls[0]![0]).toBe('https://api.cloudflare.com/client/v4/user')
    const payload = JSON.parse(String(request.mock.calls[3]![1]!.body))
    expect(payload.batch.every((s: { sql: string }) => /^(SELECT|PRAGMA)\b/.test(s.sql))).toBe(true)
    expect(request).toHaveBeenCalledTimes(4)
  })
  it('refuses an inactive API token in the simplified owner flow', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, result: { id: 'fixture', status: 'disabled' } }))
    await expect(cloudflareOperator('local-test-only', request).preflightOwner('api_token')).rejects.toThrow('não autenticado')
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('refuses inactive credentials before any D1 query', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, result: { status: 'disabled', id: 'fixture' } }))
    const api = cloudflareOperator('local-test-only', request)
    await expect(api.preflight('provision')).rejects.toThrow('não autenticado')
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0]![0]).toBe('https://api.cloudflare.com/client/v4/user/tokens/verify')
  })
  it('requires the approved active version and configured origin/secret before any private write', async () => {
    const version = '11111111-1111-1111-1111-111111111111'
    const bindings = [{ name: 'DB', id: '0ec0119b-55c5-4f60-87d4-75b07d5c1607', type: 'd1' }, { name: 'STORE_ENABLED', text: 'false' }, { name: 'AUTH_ENABLED', text: 'false' }, { name: 'ADMIN_ENABLED', text: 'false' }, { name: 'STORE_ORIGIN', text: 'https://avila-kids-homologacao.mateussaraiva684.workers.dev' }, { name: 'BETTER_AUTH_SECRET', type: 'secret_text' }]
    function mock(settings: { bindings: typeof bindings }) {
      return vi.fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ success: true, result: { status: 'active', id: 'fixture' } }))
        .mockResolvedValueOnce(Response.json({ success: true, result: { uuid: '0ec0119b-55c5-4f60-87d4-75b07d5c1607', name: 'avila-kids-db' } }))
        .mockResolvedValueOnce(Response.json({ success: true, result: settings }))
        .mockResolvedValueOnce(Response.json({ success: true, result: { deployments: [{ versions: [{ version_id: version, percentage: 100 }] }] } }))
    }
    const missingSecret = mock({ bindings: bindings.filter(b => b.name !== 'BETTER_AUTH_SECRET') })
    await expect(cloudflareOperator('local-test-only', missingSecret).preflight('provision', version)).rejects.toThrow('incompleta')
    expect(missingSecret).toHaveBeenCalledTimes(3)
    const wrongVersion = mock({ bindings })
    await expect(cloudflareOperator('local-test-only', wrongVersion).preflight('provision', '22222222-2222-2222-2222-222222222222')).rejects.toThrow('Versão ativa diverge')
    expect(wrongVersion).toHaveBeenCalledTimes(4)
    expect(wrongVersion.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true)
  })
  it('refuses another database and never retries a failed write/runtime request', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ success: true, result: { status: 'active', id: 'fixture' } })).mockResolvedValueOnce(Response.json({ success: true, result: { uuid: 'other-database', name: 'other-project' } }))
    await expect(cloudflareOperator('local-test-only', request).preflight('provision')).rejects.toThrow('Destino D1 incorreto')
    expect(request).toHaveBeenCalledTimes(2)
    const broken = vi.fn<typeof fetch>().mockRejectedValue(new Error('private upstream details'))
    await expect(cloudflareOperator('local-test-only', broken).db.prepare('SELECT 1').all()).rejects.toThrow('Cloudflare indisponível')
    expect(broken).toHaveBeenCalledTimes(1)
  })
  it('binds SQL parameters in the request body, uses fixed target and suppresses sensitive API errors', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: false, errors: [{ message: 'private hash or factor' }] }))
    await expect(cloudflareOperator('local-test-only', request).db.prepare('SELECT ?').bind('fixture-private').all()).rejects.toThrow('Operação D1 recusada')
    const [url, options] = request.mock.calls[0]!
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/877afdf90675948785f376de59d90ad9/d1/database/0ec0119b-55c5-4f60-87d4-75b07d5c1607/query')
    expect(JSON.parse(String(options!.body))).toEqual({ sql: 'SELECT ?', params: ['fixture-private'] })
    expect(options!.redirect).toBe('error')
  })
  it('refuses multi-statement REST writes before any request', async () => {
    const request = vi.fn<typeof fetch>()
    const db = cloudflareOperator('local-test-only', request).db
    await expect(db.batch([db.prepare('UPDATE auth_user SET name=?').bind('fixture'), db.prepare('SELECT 1')])).rejects.toThrow('uma única instrução')
    await expect(db.prepare('SELECT 1; SELECT 2').all()).rejects.toThrow('uma única instrução')
    expect(request).not.toHaveBeenCalled()
  })
})
