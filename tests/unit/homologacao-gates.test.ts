import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createEvent } from 'h3'
import { describe, expect, it } from 'vitest'
import { adminContext } from '../../server/services/identity-context'
import { storeDB, storeEnv } from '../../server/services/store-context'

describe('server commerce activation boundary', () => {
  it.each([undefined, null, false, true, '', 'false', 'TRUE', ' true ', '1', 1])('rejects absent or invalid opt-in %j even with a DB binding', (flag) => {
    const request = new IncomingMessage(new Socket())
    const event = createEvent(request, new ServerResponse(request))
    event.context.cloudflare = { env: { DB: {}, STORE_ENABLED: flag } }
    expect(() => storeDB(event)).toThrowError(expect.objectContaining({ statusCode: 503 }))
  })
  it('requires a DB binding even with the exact opt-in', () => {
    const request = new IncomingMessage(new Socket())
    const event = createEvent(request, new ServerResponse(request))
    event.context.cloudflare = { env: { STORE_ENABLED: 'true' } }
    expect(() => storeDB(event)).toThrowError(expect.objectContaining({ statusCode: 503 }))
  })
  it('does not read activation from client headers', () => {
    const request = new IncomingMessage(new Socket())
    request.headers = { store_enabled: 'true', auth_enabled: 'true' }
    const event = createEvent(request, new ServerResponse(request))
    expect(storeEnv(event)).toEqual({})
    expect(() => storeDB(event)).toThrowError(expect.objectContaining({ statusCode: 503 }))
  })
})

describe('administrative server activation is independent and closed by default', () => {
  it.each([undefined, null, false, true, '', 'false', 'TRUE', ' true ', '1', 1])('refuses invalid ADMIN_ENABLED %j without querying identity', async (flag) => {
    const request = new IncomingMessage(new Socket())
    request.headers = { admin_enabled: 'true' }
    const event = createEvent(request, new ServerResponse(request))
    event.context.cloudflare = { env: { DB: {}, AUTH_ENABLED: 'true', STORE_ENABLED: 'true', ADMIN_ENABLED: flag } }
    await expect(adminContext(event)).rejects.toMatchObject({ status: 503 })
  })
})
