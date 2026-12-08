import axios, { AxiosError, AxiosHeaders } from 'axios'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  GuestNameRequiredError,
  TooManyGuestSignupsError,
  clearGuestSession,
  loadGuestSession,
  restoreGuestSession,
  startGuestSession,
} from './guest-session'

interface Sent {
  url?: string
  body: Record<string, unknown>
}

/** An axios client whose backend answers with `reply` and records each call. */
function fakeBackend(reply: (sent: Sent) => { status: number; data: unknown }) {
  const sent: Sent[] = []
  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const call = { url: config.url, body: JSON.parse(config.data ?? '{}') }
    sent.push(call)
    const { status, data } = reply(call)
    const response = { status, data, statusText: '', headers: {}, config }
    if (status >= 400) {
      throw new AxiosError('failed', String(status), config, null, response)
    }
    return response
  }
  return { client: axios.create({ adapter, headers: new AxiosHeaders() }), sent }
}

const guestResponse = (name: string, accessToken = 'access-1', isNew = true) => ({
  status: 200,
  data: {
    user_id: '7f0c2d1e-0000-4000-8000-000000000001',
    is_new: isNew,
    user: { name },
    auth: { access_token: accessToken, refresh_token: 'refresh-1', token_type: 'Bearer' },
  },
})

describe('guest session', () => {
  beforeEach(() => localStorage.clear())

  it('creates a backend guest from this device key and name, and keeps its tokens', async () => {
    const { client, sent } = fakeBackend(() => guestResponse('Tenzin'))

    const session = await startGuestSession(client, 'Tenzin')

    expect(sent).toHaveLength(1)
    expect(sent[0].url).toBe('/api/v1/auth/guest')
    expect(sent[0].body.name).toBe('Tenzin')
    expect(sent[0].body.device_key).toMatch(/^[A-Za-z0-9_-]{32,128}$/)
    expect(session).toEqual({
      userId: '7f0c2d1e-0000-4000-8000-000000000001',
      name: 'Tenzin',
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    })
    expect(loadGuestSession()).toEqual(session)
  })

  it('sends the same device key every time, so a reload brings back the same guest', async () => {
    const { client, sent } = fakeBackend(() => guestResponse('Tenzin'))

    await startGuestSession(client, 'Tenzin')
    await startGuestSession(client)

    expect(sent[1].body.device_key).toBe(sent[0].body.device_key)
    expect(sent[1].body).not.toHaveProperty('name')
  })

  it('keeps the name the backend has for a guest this device made before', async () => {
    const { client } = fakeBackend(() => guestResponse('Pema', 'access-2', false))

    const session = await startGuestSession(client, 'Tenzin')

    expect(session.name).toBe('Pema')
  })

  it('says a name is needed when the device has no guest yet', async () => {
    const { client } = fakeBackend(() => ({ status: 400, data: { detail: 'GUEST_NAME_REQUIRED' } }))

    await expect(startGuestSession(client)).rejects.toBeInstanceOf(GuestNameRequiredError)
    expect(loadGuestSession()).toBeNull()
  })

  it('says when this network has made too many guests', async () => {
    const { client } = fakeBackend(() => ({ status: 429, data: { detail: 'TOO_MANY_GUEST_SIGNUPS' } }))

    await expect(startGuestSession(client, 'Tenzin')).rejects.toBeInstanceOf(TooManyGuestSignupsError)
  })

  it('forgets the tokens when cleared', async () => {
    const { client } = fakeBackend(() => guestResponse('Tenzin'))
    await startGuestSession(client, 'Tenzin')

    clearGuestSession()

    expect(loadGuestSession()).toBeNull()
  })

  it('turns a browser that was a name-only guest into a backend guest under the same key', async () => {
    localStorage.setItem('wb.guestKey', 'a'.repeat(64))
    localStorage.setItem('wb.guestName', 'Tenzin')
    const { client, sent } = fakeBackend(() => guestResponse('Tenzin'))

    const session = await restoreGuestSession(client)

    expect(sent[0].body).toEqual({ device_key: 'a'.repeat(64), name: 'Tenzin' })
    expect(session?.accessToken).toBe('access-1')
    expect(localStorage.getItem('wb.guestName')).toBeNull()
  })

  it('restores nothing for a viewer who never chose to be a guest', async () => {
    const { client, sent } = fakeBackend(() => guestResponse('Tenzin'))

    expect(await restoreGuestSession(client)).toBeNull()
    expect(sent).toHaveLength(0)
  })

  it('keeps a guest session that is already there without calling the backend', async () => {
    const first = fakeBackend(() => guestResponse('Tenzin'))
    const kept = await startGuestSession(first.client, 'Tenzin')
    const { client, sent } = fakeBackend(() => guestResponse('Tenzin', 'access-2'))

    expect(await restoreGuestSession(client)).toEqual(kept)
    expect(sent).toHaveLength(0)
  })
})
