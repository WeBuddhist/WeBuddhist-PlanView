import { AxiosError } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/firebase', () => ({ auth: { currentUser: null } }))

import api from './api'
import { loadGuestSession } from '@/auth/guest-session'

const storeGuest = (accessToken: string) =>
  localStorage.setItem(
    'wb.guestSession',
    JSON.stringify({ userId: 'u-1', name: 'Tenzin', accessToken, refreshToken: 'r-1' }),
  )

/** Answers every call with `reply` and records the headers each one carried. */
function backend(reply: (config: InternalAxiosRequestConfig) => { status: number; data: unknown }) {
  const calls: InternalAxiosRequestConfig[] = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const { status, data } = reply(config)
    const response = { status, data, statusText: '', headers: {}, config }
    if (status >= 400) throw new AxiosError('failed', String(status), config, null, response)
    return response
  }
  return calls
}

describe('api as a guest', () => {
  beforeEach(() => localStorage.clear())

  it("sends the guest's backend token, not a guest key", async () => {
    storeGuest('guest-access')
    const calls = backend(() => ({ status: 200, data: {} }))

    await api.post('/api/v1/events/e-1/prayer-requests', { body: 'May all be well' })

    expect(calls[0].headers.get('Authorization')).toBe('Bearer guest-access')
    expect(calls[0].headers.has('X-Guest-Key')).toBe(false)
  })

  it('brings the guest back with fresh tokens when its token is refused, then retries', async () => {
    storeGuest('stale-access')
    const calls = backend((config) => {
      if (config.url === '/api/v1/auth/guest') {
        return {
          status: 200,
          data: {
            user_id: 'u-1',
            is_new: false,
            user: { name: 'Tenzin' },
            auth: { access_token: 'fresh-access', refresh_token: 'r-2', token_type: 'Bearer' },
          },
        }
      }
      const token = config.headers.get('Authorization')
      return token === 'Bearer fresh-access' ? { status: 200, data: { ok: true } } : { status: 401, data: {} }
    })

    const response = await api.post('/api/v1/events/e-1/prayer-requests', { body: 'May all be well' })

    expect(response.data).toEqual({ ok: true })
    expect(calls.map((c) => c.url)).toEqual([
      '/api/v1/events/e-1/prayer-requests',
      '/api/v1/auth/guest',
      '/api/v1/events/e-1/prayer-requests',
    ])
    expect(loadGuestSession()?.accessToken).toBe('fresh-access')
  })

  it('drops a guest the backend no longer knows instead of retrying forever', async () => {
    storeGuest('stale-access')
    backend((config) =>
      config.url === '/api/v1/auth/guest'
        ? { status: 400, data: { detail: 'GUEST_NAME_REQUIRED' } }
        : { status: 401, data: {} },
    )

    await expect(api.post('/api/v1/events/e-1/prayer-requests', {})).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(loadGuestSession()).toBeNull()
  })
})
