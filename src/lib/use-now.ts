import { useEffect, useState } from 'react'

/** The current time, refreshed every `intervalMs`, for what changes with the
 * clock while a page stays open (an event going live, or ending). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
