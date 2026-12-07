import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlanDay } from '@/client_details/get_details'
import { dayLockFromError, type DayLock } from '@/lib/day-lock'
import type { PlanDay } from '@/types/plan'

// setTimeout fires at once past this (about 24.8 days); wake then and look again.
const MAX_TIMEOUT_MS = 2_147_483_647
// Asked a moment after the time, so the server's clock has passed it too.
const UNLOCK_GRACE_MS = 1000

/**
 * A day the API refused as locked, and what to frame it with.
 *
 * A refused day carries no plan, so the title, calendar and day-to-day
 * navigation come from the plan's default day (today's, or day 1 outside its
 * dates). A day locked until a time is asked for again at that time through
 * `refetch`, so it opens without a refresh.
 */
export function useLockedDay({
  planId,
  language,
  error,
  refetch,
}: {
  planId: string | undefined
  language: string
  error: unknown
  refetch: () => unknown
}): { lock: DayLock | null; frame: PlanDay | undefined; isFrameLoading: boolean } {
  const lock = dayLockFromError(error)

  const { data: frame, isLoading: isFrameLoading } = useQuery<PlanDay>({
    queryKey: ['planDayFrame', planId, language],
    queryFn: () => getPlanDay(planId!, undefined, language),
    enabled: !!planId && !!lock,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const unlocksAt = lock?.unlocksAt?.getTime() ?? null
  // Bumped when a capped wait ends before the time, to wait again.
  const [wake, setWake] = useState(0)
  useEffect(() => {
    if (unlocksAt === null) return
    const wait = Math.min(
      Math.max(unlocksAt - Date.now(), 0) + UNLOCK_GRACE_MS,
      MAX_TIMEOUT_MS,
    )
    const timer = setTimeout(() => {
      if (Date.now() >= unlocksAt) refetch()
      else setWake((n) => n + 1)
    }, wait)
    return () => clearTimeout(timer)
  }, [unlocksAt, refetch, wake])

  return { lock, frame: lock ? frame : undefined, isFrameLoading: !!lock && isFrameLoading }
}
