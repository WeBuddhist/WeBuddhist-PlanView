import axios from 'axios'

/**
 * Why the API refused a day: the author locked it, or it opens at
 * `unlocksAt`. A lock set on the day and a series' unlocked days both come
 * back this way.
 */
export type DayLock = {
  lockMode: 'LOCKED' | 'LOCKED_UNTIL'
  unlocksAt: Date | null
}

type DayLockedDetail = {
  code?: unknown
  lock_mode?: unknown
  unlocks_at?: unknown
}

/**
 * The lock from a 403 `DAY_LOCKED` refusal
 * (`{"detail": {"code": "DAY_LOCKED", "lock_mode", "unlocks_at"}}`), or null
 * for any other error.
 */
export function dayLockFromError(error: unknown): DayLock | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return null
  const detail = (error.response.data as { detail?: DayLockedDetail } | null)?.detail
  if (detail?.code !== 'DAY_LOCKED') return null

  const unlocksAt =
    typeof detail.unlocks_at === 'string' ? new Date(detail.unlocks_at) : null
  const validUnlocksAt =
    unlocksAt && !Number.isNaN(unlocksAt.getTime()) ? unlocksAt : null

  // A LOCKED_UNTIL day with no time to open at reads as locked.
  if (detail.lock_mode === 'LOCKED_UNTIL' && validUnlocksAt) {
    return { lockMode: 'LOCKED_UNTIL', unlocksAt: validUnlocksAt }
  }
  return { lockMode: 'LOCKED', unlocksAt: null }
}
