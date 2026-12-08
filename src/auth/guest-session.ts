/**
 * A viewer who is not signed in is a real backend guest: a user row the
 * backend makes through POST /auth/guest, with its own access and refresh
 * tokens that work like any user's. The browser's guest key (see identity)
 * is the device key, so the same browser always brings back the same guest.
 *
 * When the guest signs in, their access token goes to the sign-in exchange as
 * `guest_token`, and the account keeps what they did as a guest.
 */
import { isAxiosError } from 'axios'
import type { AxiosInstance } from 'axios'
import { forgetLegacyGuestName, getOrCreateGuestKey, loadLegacyGuestName } from './identity'
import type { GuestIdentity } from './identity'

const GUEST_SESSION_STORAGE = 'wb.guestSession'
export const GUEST_SESSION_PATH = '/api/v1/auth/guest'

export interface GuestSession {
  userId: string
  name: string
  accessToken: string
  refreshToken: string
}

interface GuestLoginResponse {
  user_id: string
  is_new: boolean
  user: { name: string }
  auth: { access_token: string; refresh_token: string; token_type: string }
}

/** The device has no guest yet, and the backend needs a name to make one. */
export class GuestNameRequiredError extends Error {
  constructor() {
    super('GUEST_NAME_REQUIRED')
    this.name = 'GuestNameRequiredError'
  }
}

/** Too many guests made from this network lately; try again later. */
export class TooManyGuestSignupsError extends Error {
  constructor() {
    super('TOO_MANY_GUEST_SIGNUPS')
    this.name = 'TooManyGuestSignupsError'
  }
}

function isGuestSession(value: unknown): value is GuestSession {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return ['userId', 'name', 'accessToken', 'refreshToken'].every((k) => typeof v[k] === 'string')
}

/** The guest session kept in this browser, or null when there is none. */
export function loadGuestSession(): GuestSession | null {
  try {
    const raw = localStorage.getItem(GUEST_SESSION_STORAGE)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isGuestSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

function saveGuestSession(session: GuestSession | null) {
  try {
    if (session) localStorage.setItem(GUEST_SESSION_STORAGE, JSON.stringify(session))
    else localStorage.removeItem(GUEST_SESSION_STORAGE)
  } catch {
    // Storage blocked (private mode, iframe): the guest lasts the page.
  }
}

export function clearGuestSession() {
  saveGuestSession(null)
}

/**
 * Makes this device's backend guest, or brings it back with fresh tokens when
 * the device made one before (then the backend keeps the guest's own name).
 * Without `name` only an existing guest can come back.
 */
export async function startGuestSession(client: AxiosInstance, name?: string): Promise<GuestSession> {
  const trimmed = name?.trim()
  try {
    const { data } = await client.post<GuestLoginResponse>(GUEST_SESSION_PATH, {
      device_key: getOrCreateGuestKey(),
      ...(trimmed ? { name: trimmed } : {}),
    })
    const session: GuestSession = {
      userId: data.user_id,
      name: data.user.name,
      accessToken: data.auth.access_token,
      refreshToken: data.auth.refresh_token,
    }
    saveGuestSession(session)
    return session
  } catch (error) {
    const detail = isAxiosError(error) ? error.response?.data?.detail : undefined
    if (detail === 'GUEST_NAME_REQUIRED') throw new GuestNameRequiredError()
    if (isAxiosError(error) && error.response?.status === 429) throw new TooManyGuestSignupsError()
    throw error
  }
}

/** The guest as the page shows it, or null when this browser has none. */
export function loadGuestIdentity(): GuestIdentity | null {
  const session = loadGuestSession()
  return session ? { key: getOrCreateGuestKey(), name: session.name } : null
}

/**
 * The guest session this browser has, made once for a browser that chose
 * guest mode before guests were backend users (it kept only a name). Null for
 * a viewer who never chose to be a guest.
 */
export async function restoreGuestSession(client: AxiosInstance): Promise<GuestSession | null> {
  const existing = loadGuestSession()
  if (existing) return existing
  const legacyName = loadLegacyGuestName()
  if (!legacyName) return null
  const session = await startGuestSession(client, legacyName)
  forgetLegacyGuestName()
  return session
}
