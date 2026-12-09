import api from '@/lib/api'
import type { EventSummariesResponse } from '@/types/event'

/**
 * Upcoming and ongoing events, soonest first, each with the space hosting
 * it. `include_unfollowed` lists every public space's events, not only the
 * spaces a signed-in viewer has joined.
 */
export async function fetchEventsPage(
  skip: number,
  limit: number,
  language: string,
): Promise<EventSummariesResponse> {
  const { data } = await api.get<EventSummariesResponse>('/api/v1/events', {
    params: { skip, limit, language, include_unfollowed: true },
  })
  return data
}
