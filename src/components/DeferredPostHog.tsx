import { useEffect } from 'react'
import { setPostHog } from '@/lib/posthog'

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
  cancelIdleCallback?: (handle: number) => void
}

/**
 * Starts PostHog once the page has settled, instead of before it draws.
 *
 * `PostHogProvider` from `@posthog/react` was imported at the top of the
 * entry module, so its 187 kB — the largest single dependency here, and 62 kB
 * of the gzipped first load — had to arrive and run before anything could be
 * rendered. No component needs PostHog while it renders (no `usePostHog`),
 * so the provider existed only to start it, which does not need to be the
 * first thing that happens.
 *
 * This loads the library itself in idle time and initialises it with the same
 * options. Autocapture and the initial page view still happen, a beat later.
 * Named events (`track`) wait in `lib/posthog.ts` until then.
 */
export function DeferredPostHog() {
  useEffect(() => {
    const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN
    if (!token) return

    let cancelled = false
    const start = () => {
      if (cancelled) return
      void import('posthog-js').then(({ default: posthog }) => {
        if (cancelled) return
        posthog.init(token, {
          api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
          defaults: '2026-01-30',
        })
        setPostHog(posthog)
      })
    }

    // Idle if the browser offers it, with a timeout so a page that never
    // goes idle still reports; a short delay otherwise.
    const w = window as IdleWindow
    const idle = w.requestIdleCallback
    const usedIdle = typeof idle === 'function'
    const handle = usedIdle
      ? idle.call(w, start, { timeout: 3000 })
      : window.setTimeout(start, 1500)

    return () => {
      cancelled = true
      if (usedIdle && w.cancelIdleCallback) w.cancelIdleCallback(handle)
      else if (!usedIdle) window.clearTimeout(handle)
    }
  }, [])

  return null
}
