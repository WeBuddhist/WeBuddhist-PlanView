/**
 * The backend access token a signed-in viewer got from the sign-in exchange.
 *
 * The backend accepts a Firebase ID token as a bearer, but the worker does
 * not: it checks only the backend's own tokens. A restored sign-in does not
 * exchange again, so the token is kept here, tagged with the Firebase user it
 * belongs to, and a different user never gets it.
 */
const BACKEND_SESSION_STORAGE = 'wb.backendSession'

interface BackendSession {
  uid: string
  accessToken: string
}

function isBackendSession(value: unknown): value is BackendSession {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return typeof v.uid === 'string' && typeof v.accessToken === 'string'
}

/** The kept access token for this Firebase user, or null when there is none. */
export function loadBackendAccessToken(uid: string): string | null {
  try {
    const raw = localStorage.getItem(BACKEND_SESSION_STORAGE)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isBackendSession(parsed) && parsed.uid === uid ? parsed.accessToken : null
  } catch {
    return null
  }
}

export function saveBackendAccessToken(uid: string, accessToken: string) {
  try {
    localStorage.setItem(BACKEND_SESSION_STORAGE, JSON.stringify({ uid, accessToken }))
  } catch {
    // Storage blocked (private mode, iframe): the next request exchanges again.
  }
}

export function clearBackendSession() {
  try {
    localStorage.removeItem(BACKEND_SESSION_STORAGE)
  } catch {
    // Nothing was kept.
  }
}
