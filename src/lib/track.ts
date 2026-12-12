import { logEvent } from 'firebase/analytics'
import { analytics } from '@/firebase'
import { capture } from '@/lib/posthog'

type Value = string | number | boolean | undefined

/**
 * gtag takes over some parameter names instead of sending them as event
 * data: `event_id` becomes its deduplication id and `language` overwrites
 * the browser language. Use `wb_event_id` and `stream_language` instead;
 * the type rejects the reserved names so they cannot slip back in.
 */
type Params = Record<string, Value> & {
  event_id?: never
  language?: never
}

/**
 * Sends an event to Firebase Analytics and to PostHog. Never throws:
 * tracking must not break the page.
 *
 * `is_embedded` and `embed_host` are added to every event, in `firebase.ts`
 * and `posthog.ts`. Page views are left to PostHog's own `$pageview`, which
 * it already sends on every route change.
 */
export function track(name: string, params: Params = {}) {
  if (name !== 'page_view') capture(name, params)
  if (!analytics) return
  try {
    logEvent(analytics, name, params)
  } catch {
    // Ignore: blocked by an ad blocker or not ready.
  }
}
