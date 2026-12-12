import { useEffect } from 'react'

/** Keeps the screen on while mounted, so a phone in the hall does not go
 * dark mid-verse. A hidden page loses the lock, so it is asked for again. */
export function useWakeLock() {
  useEffect(() => {
    if (!navigator.wakeLock) return
    let stopped = false
    let lock: WakeLockSentinel | undefined
    const request = async () => {
      if (stopped || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (stopped) void lock.release()
      } catch {
        // Refused (battery saver, embed policy): the screen sleeps as usual.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
}
