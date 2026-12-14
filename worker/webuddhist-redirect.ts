/**
 * Where a page of this site now lives on webuddhist.com.
 *
 * The plan viewer's pages have moved to webuddhist.com; a visit here is sent
 * on to the same page there, with the link's choices (language, date,
 * translation, ...) carried over. Null for a path that has no page there.
 */

const WEBUDDHIST = 'https://webuddhist.com'

/** `?mode=` value that shows the event's text to recite along with. */
const IN_PERSON = 'in-person'

/** What every page there reads: the page language, and the embedding site. */
const SHARED = ['lang', 'source']

/**
 * `path` there, with `given` first and then whichever of the link's params
 * are in `kept`, in the link's order.
 */
function there(url: URL, path: string, given: [string, string][], kept: string[]): string {
  const params = new URLSearchParams(given)
  for (const [name, value] of url.searchParams) {
    if (kept.includes(name)) params.append(name, value)
  }
  const query = params.toString()
  return `${WEBUDDHIST}${path}${query ? `?${query}` : ''}`
}

/** One path segment: an id, not a file such as /favicon.ico. */
const ID = '([^/.]+)'

export function webuddhistLocation(url: URL): string | null {
  const path = url.pathname.replace(/(.)\/$/, '$1')
  let match: RegExpMatchArray | null

  if ((match = path.match(new RegExp(`^/event/${ID}$`)))) {
    const page =
      url.searchParams.get('mode') === IN_PERSON ? `/live/${match[1]}/recitation` : `/live/${match[1]}`
    return there(url, page, [], [...SHARED, 'translation', 'transliteration'])
  }
  if (path === '/events') return there(url, '/live', [], SHARED)

  if ((match = path.match(new RegExp(`^/series/${ID}/plan-day$`)))) {
    return there(url, '/plans', [['series', match[1]]], ['date', ...SHARED])
  }
  if (path === '/series' || path === '/series/plans' || path === '/') {
    return there(url, '/plans', [], SHARED)
  }
  if ((match = path.match(new RegExp(`^/series/${ID}$`)))) {
    return there(url, '/plans', [['series', match[1]], ['view', 'list']], SHARED)
  }
  if ((match = path.match(new RegExp(`^(?:/plan)?/${ID}$`)))) {
    return there(url, '/plans', [['plan', match[1]]], ['date', ...SHARED])
  }
  return null
}
