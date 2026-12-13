/**
 * The site's Worker: the built page, and the library behind our own origin.
 *
 * The page asks the library for its line breaks and transliterations at
 * /library, as webuddhist.com does. There nginx forwards them upstream and
 * adds the X-Application and X-API-Key headers; here this Worker does, so the
 * key stays a Worker secret and never reaches the bundle. In development
 * vite.config.ts proxies /library the same way: the two must stay in step.
 */

const LIBRARY_PREFIX = /^\/library(?=\/)/

/** Nothing the library serves is the reader's: their credentials stay here,
 * and only the secret may vouch for the site. */
const NOT_FORWARDED = ['Cookie', 'Authorization', 'X-API-Key']

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  /** The library's origin, without a trailing slash. */
  LIBRARY_BASE_URL: string
  LIBRARY_APP_NAME: string
  /** A secret: `wrangler secret put LIBRARY_API_KEY`. */
  LIBRARY_API_KEY?: string
}

function forwardToLibrary(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const forwarded = new Request(
    `${env.LIBRARY_BASE_URL}${url.pathname.replace(LIBRARY_PREFIX, '')}${url.search}`,
    request,
  )
  for (const header of NOT_FORWARDED) forwarded.headers.delete(header)
  forwarded.headers.set('X-Application', env.LIBRARY_APP_NAME)
  if (env.LIBRARY_API_KEY) forwarded.headers.set('X-API-Key', env.LIBRARY_API_KEY)
  return fetch(forwarded)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (LIBRARY_PREFIX.test(new URL(request.url).pathname)) {
      return forwardToLibrary(request, env)
    }
    // wrangler.jsonc sends only /library here; should that list ever widen,
    // every other path is still the site.
    return env.ASSETS.fetch(request)
  },
}
