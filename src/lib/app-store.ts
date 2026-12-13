/**
 * Where to send someone who wants the WeBuddhist app.
 *
 * `/open` is the site's own landing page for that: it opens the app when it
 * is installed and otherwise sends the visitor to the right store, so a
 * download link needs no device detection of its own.
 */
export const APP_OPEN_URL = 'https://webuddhist.com/open'

/**
 * The same, for one event: someone who already has the app lands on this
 * event inside it rather than on the home screen, and someone who does not
 * still gets the store.
 *
 * Falls back to the bare landing page when there is no event to point at.
 */
export function eventOpenUrl(eventId: string | null | undefined): string {
  const id = eventId?.trim()
  return id ? `${APP_OPEN_URL}/events/${encodeURIComponent(id)}` : APP_OPEN_URL
}

/**
 * The stores directly, for a page that names both and lets the visitor
 * choose. Region-neutral links: each store redirects to the visitor's own
 * storefront, so one URL works everywhere.
 */
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=org.pecha.app'
export const APP_STORE_URL = 'https://apps.apple.com/app/webuddhist/id6745810914'

/**
 * Whether the event page offers the app: the header's "Get the app" button,
 * the phone's third tab and the web view's pane above the requests. Off unless
 * `VITE_SHOW_GET_APP=true`, so a deployment opts in.
 */
export const SHOW_GET_APP = import.meta.env.VITE_SHOW_GET_APP === 'true'
