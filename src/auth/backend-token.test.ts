import axios from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it } from 'vitest'
import { backendAccessToken } from './backend-token'

const signedIn = (uid: string) => ({ uid, getIdToken: async () => `firebase-token-of-${uid}` })

/** A backend whose exchange hands out a token named after the Firebase token it got. */
function backend() {
  const urls: string[] = []
  const client = axios.create({
    adapter: async (config: InternalAxiosRequestConfig) => {
      urls.push(config.url ?? '')
      const { firebase_token } = JSON.parse(config.data)
      const data = { auth: { access_token: `backend-for-${firebase_token}`, refresh_token: 'r', token_type: 'Bearer' } }
      return { status: 200, data, statusText: '', headers: {}, config }
    },
  })
  return { client, urls }
}

describe('the backend token for whoever is viewing', () => {
  beforeEach(() => localStorage.clear())

  it('exchanges once for a viewer who signed in before the token was kept', async () => {
    const { client, urls } = backend()

    expect(await backendAccessToken(client, signedIn('a'))).toBe('backend-for-firebase-token-of-a')
    expect(await backendAccessToken(client, signedIn('a'))).toBe('backend-for-firebase-token-of-a')
    expect(urls).toEqual(['/api/v1/auth/firebase/exchange'])
  })

  it("never hands one account's token to the next account signed in on this browser", async () => {
    const { client } = backend()
    await backendAccessToken(client, signedIn('a'))

    expect(await backendAccessToken(client, signedIn('b'))).toBe('backend-for-firebase-token-of-b')
  })

  it("uses a guest's own backend token", async () => {
    localStorage.setItem(
      'wb.guestSession',
      JSON.stringify({ userId: 'g-1', name: 'Tenzin', accessToken: 'guest-access', refreshToken: 'r' }),
    )
    const { client, urls } = backend()

    expect(await backendAccessToken(client, null)).toBe('guest-access')
    expect(urls).toEqual([])
  })

  it('has no token for a viewer who is neither signed in nor a guest', async () => {
    const { client } = backend()

    expect(await backendAccessToken(client, null)).toBeNull()
  })
})
