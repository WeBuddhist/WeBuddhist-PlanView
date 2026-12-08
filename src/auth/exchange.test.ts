import axios, { AxiosError } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it } from 'vitest'
import { exchangeWithBackend } from './exchange'
import { loadGuestSession } from './guest-session'
import { NameRequiredError } from './identity'

const firebaseUser = { getIdToken: async () => 'firebase-id-token' }

const storeGuest = () =>
  localStorage.setItem(
    'wb.guestSession',
    JSON.stringify({ userId: 'u-1', name: 'Tenzin', accessToken: 'guest-access', refreshToken: 'r-1' }),
  )

function backend(status: number) {
  const bodies: Record<string, unknown>[] = []
  const client = axios.create({
    adapter: async (config: InternalAxiosRequestConfig) => {
      bodies.push(JSON.parse(config.data))
      const response = { status, data: {}, statusText: '', headers: {}, config }
      if (status >= 400) throw new AxiosError('failed', String(status), config, null, response)
      return response
    },
  })
  return { client, bodies }
}

describe('signing in after being a guest', () => {
  beforeEach(() => localStorage.clear())

  it("hands the guest's token to the exchange so the account keeps what the guest did", async () => {
    storeGuest()
    const { client, bodies } = backend(200)

    await exchangeWithBackend(client, firebaseUser)

    expect(bodies[0]).toEqual({ firebase_token: 'firebase-id-token', guest_token: 'guest-access' })
    // The guest is now part of the account: this browser is no longer a guest.
    expect(loadGuestSession()).toBeNull()
  })

  it('sends no guest token when the viewer was never a guest', async () => {
    const { client, bodies } = backend(200)

    await exchangeWithBackend(client, firebaseUser)

    expect(bodies[0]).toEqual({ firebase_token: 'firebase-id-token' })
  })

  it('keeps the guest while a new phone account still needs its name', async () => {
    storeGuest()
    const { client } = backend(422)

    await expect(exchangeWithBackend(client, firebaseUser)).rejects.toBeInstanceOf(NameRequiredError)
    expect(loadGuestSession()?.accessToken).toBe('guest-access')
  })
})
