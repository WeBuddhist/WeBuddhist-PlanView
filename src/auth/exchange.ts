import { isAxiosError } from 'axios'
import type { AxiosInstance } from 'axios'
import type { User } from 'firebase/auth'
import { clearGuestSession, loadGuestSession } from './guest-session'
import { NameRequiredError } from './identity'

/**
 * Swap the fresh Firebase ID token at the backend once, which creates the
 * WeBuddhist account on a first sign-in. After that the Firebase ID token is
 * accepted as a bearer on its own (see lib/api). A new phone account needs a
 * first and last name, refused with 422 until they are given.
 *
 * A viewer who was a guest sends the guest's access token as `guest_token`:
 * a new account takes over the guest, an existing one takes what the guest
 * did. Either way the guest is gone afterwards, so this browser forgets it.
 */
export async function exchangeWithBackend(
  client: AxiosInstance,
  user: Pick<User, 'getIdToken'>,
  firstName?: string,
  lastName?: string,
) {
  const firebaseToken = await user.getIdToken()
  const guest = loadGuestSession()
  try {
    await client.post('/api/v1/auth/firebase/exchange', {
      firebase_token: firebaseToken,
      ...(firstName ? { first_name: firstName } : {}),
      ...(lastName ? { last_name: lastName } : {}),
      ...(guest ? { guest_token: guest.accessToken } : {}),
    })
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 422 && !firstName) {
      throw new NameRequiredError()
    }
    throw error
  }
  if (guest) clearGuestSession()
}
