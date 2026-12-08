import axios from "axios"
import type { InternalAxiosRequestConfig } from "axios"
import { auth } from "@/firebase"
import {
  GUEST_SESSION_PATH,
  clearGuestSession,
  loadGuestSession,
  startGuestSession,
} from "@/auth/guest-session"

const tokenRaw = import.meta.env.VITE_TOKEN
const token = typeof tokenRaw === "string" ? tokenRaw.trim() : ""
const baseURL = import.meta.env.VITE_BACKEND_BASE_URL

const api = axios.create({
  ...(baseURL ? { baseURL } : {}),
  ...(token
    ? {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    : {}),
})

type GuestRequestConfig = InternalAxiosRequestConfig & {
  /** Sent with the guest's token, so a 401 may mean the token is stale. */
  _asGuest?: boolean
  /** Already retried once with fresh guest tokens. */
  _guestRetried?: boolean
}

// A signed-in Firebase user is sent as a bearer (the backend accepts Firebase
// ID tokens directly), overriding the static VITE_TOKEN. Otherwise a guest
// sends their backend guest token, so posts and prayers belong to that guest.
api.interceptors.request.use(async (config: GuestRequestConfig) => {
  const user = auth.currentUser
  if (user) {
    const idToken = await user.getIdToken()
    config.headers.set("Authorization", `Bearer ${idToken}`)
    return config
  }
  const guest = loadGuestSession()
  if (guest && config.url !== GUEST_SESSION_PATH) {
    // A guest must not post as whoever the static dev token belongs to.
    config.headers.set("Authorization", `Bearer ${guest.accessToken}`)
    config._asGuest = true
  }
  return config
})

// A refused guest token: the same device key brings the same guest back with
// fresh tokens, and the request goes again once. A guest the backend no longer
// knows (it signed in elsewhere, or was removed) is dropped.
api.interceptors.response.use(undefined, async (error) => {
  const config = error?.config as GuestRequestConfig | undefined
  if (!config?._asGuest || config._guestRetried || error.response?.status !== 401) {
    throw error
  }
  try {
    await startGuestSession(api)
  } catch {
    clearGuestSession()
    throw error
  }
  config._guestRetried = true
  return api.request(config)
})

export default api
