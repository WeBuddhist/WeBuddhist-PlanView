import type { AxiosInstance } from 'axios'
import type { User } from 'firebase/auth'
import { loadBackendAccessToken } from './backend-session'
import { exchangeWithBackend } from './exchange'
import { loadGuestSession } from './guest-session'

/**
 * The backend access token for this viewer, for services that accept only
 * those (the worker). A signed-in viewer uses the token kept at sign-in; one
 * who signed in before tokens were kept exchanges once to get it. A guest
 * uses their own guest token, and anyone else has none.
 */
export async function backendAccessToken(
  client: AxiosInstance,
  user: Pick<User, 'uid' | 'getIdToken'> | null,
): Promise<string | null> {
  if (user) return loadBackendAccessToken(user.uid) ?? exchangeWithBackend(client, user)
  return loadGuestSession()?.accessToken ?? null
}
