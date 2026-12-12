import type { PostHog } from 'posthog-js'
import { embedEventParams } from '@/lib/embed-context'

type Props = Record<string, string | number | boolean | undefined>

/**
 * PostHog starts a moment after the page draws (`DeferredPostHog`), so the
 * events of the first second or two wait here and go out once it has.
 * Without a token it never starts; the wait is capped so that costs nothing.
 */
const MAX_WAITING = 50
const waiting: Array<[string, Props]> = []
let client: PostHog | null = null

function send(name: string, props: Props) {
  try {
    client?.capture(name, props)
  } catch {
    // Tracking must not break the page.
  }
}

/** Called by DeferredPostHog once PostHog has started. */
export function setPostHog(instance: PostHog) {
  client = instance
  // On every event, page views included, as in Firebase: traffic from the
  // lbdfi.org embed can then be split out here too.
  instance.register(embedEventParams)
  for (const [name, props] of waiting.splice(0)) send(name, props)
}

/** Sends an event to PostHog, or keeps it until PostHog has started. */
export function capture(name: string, props: Props = {}) {
  if (client) send(name, props)
  else if (waiting.length < MAX_WAITING) waiting.push([name, props])
}

/** For tests: forget the client and anything waiting. */
export function resetPostHogForTests() {
  client = null
  waiting.length = 0
}
