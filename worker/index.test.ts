// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, { type Env } from './index'

const assets = { fetch: vi.fn(async () => new Response('<!doctype html>')) }

const env: Env = {
  ASSETS: assets,
  LIBRARY_BASE_URL: 'https://library.test',
  LIBRARY_APP_NAME: 'webuddhist',
  LIBRARY_API_KEY: 'secret',
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('worker', () => {
  it('forwards /library to the library, with its key', async () => {
    const upstream = vi.fn<typeof fetch>(async () => Response.json({ edition_id: 'ed' }))
    vi.stubGlobal('fetch', upstream)

    const response = await worker.fetch(
      new Request('https://practice.webuddhist.com/library/v2/segments/a?limit=5'),
      env,
    )

    expect(await response.json()).toEqual({ edition_id: 'ed' })
    const sent = upstream.mock.calls[0][0] as Request
    expect(sent.url).toBe('https://library.test/v2/segments/a?limit=5')
    expect(sent.headers.get('X-API-Key')).toBe('secret')
    expect(sent.headers.get('X-Application')).toBe('webuddhist')
    expect(assets.fetch).not.toHaveBeenCalled()
  })

  it("keeps the reader's credentials from the library", async () => {
    const upstream = vi.fn<typeof fetch>(async () => Response.json({}))
    vi.stubGlobal('fetch', upstream)

    await worker.fetch(
      new Request('https://practice.webuddhist.com/library/v2/texts', {
        headers: { Cookie: 'session=1', Authorization: 'Bearer reader', 'X-API-Key': 'forged' },
      }),
      { ...env, LIBRARY_API_KEY: undefined },
    )

    const sent = upstream.mock.calls[0][0] as Request
    expect(sent.headers.get('Cookie')).toBeNull()
    expect(sent.headers.get('Authorization')).toBeNull()
    expect(sent.headers.get('X-API-Key')).toBeNull()
  })

  describe('a visit to a page', () => {
    /** The browser opening `path` as the page, not inside another site's frame. */
    const visit = (path: string) =>
      worker.fetch(
        new Request(`https://practice.webuddhist.com${path}`, {
          headers: { 'Sec-Fetch-Dest': 'document' },
        }),
        env,
      )

    it('goes to the event on webuddhist.com', async () => {
      const response = await visit('/event/aca119ee-4fb8-4c50-a99d-982cb2d3da6d')

      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toBe(
        'https://webuddhist.com/live/aca119ee-4fb8-4c50-a99d-982cb2d3da6d',
      )
      expect(assets.fetch).not.toHaveBeenCalled()
    })

    it.each([
      [
        '/event/e1?mode=in-person&translation=fr&transliteration=french&lang=bo',
        'https://webuddhist.com/live/e1/recitation?translation=fr&transliteration=french&lang=bo',
      ],
      ['/event/e1?mode=online&lang=zh&source=itcc.com', 'https://webuddhist.com/live/e1?lang=zh&source=itcc.com'],
    ])('carries the event link %s over', async (path, location) => {
      const response = await visit(path)

      expect(response.headers.get('Location')).toBe(location)
    })

    it.each([
      ['/events?page=2&lang=bo', 'https://webuddhist.com/live?lang=bo'],
      ['/plan/p1?date=2026-05-10&lang=zh', 'https://webuddhist.com/plans?plan=p1&date=2026-05-10&lang=zh'],
      ['/p1?date=2026-05-10&source=itcc.com', 'https://webuddhist.com/plans?plan=p1&date=2026-05-10&source=itcc.com'],
      ['/series/s1?lang=bo', 'https://webuddhist.com/plans?series=s1&view=list&lang=bo'],
      ['/series/s1/plan-day?date=2026-05-10', 'https://webuddhist.com/plans?series=s1&date=2026-05-10'],
      ['/series/plans?language=bo&tag=t1', 'https://webuddhist.com/plans'],
      ['/series', 'https://webuddhist.com/plans'],
      ['/?lang=hi', 'https://webuddhist.com/plans?lang=hi'],
    ])('sends %s to the same page there', async (path, location) => {
      const response = await visit(path)

      expect(response.headers.get('Location')).toBe(location)
    })

    it('leaves files that are no page alone', async () => {
      const response = await visit('/favicon.ico')

      expect(await response.text()).toBe('<!doctype html>')
    })

    it("stays here inside another site's frame, which webuddhist.com refuses", async () => {
      const response = await worker.fetch(
        new Request('https://practice.webuddhist.com/event/abc?source=itcc.com', {
          headers: { 'Sec-Fetch-Dest': 'iframe' },
        }),
        env,
      )

      expect(await response.text()).toBe('<!doctype html>')
    })
  })

  it('serves every other path from the built site', async () => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)

    for (const path of ['/event/abc', '/library-notes']) {
      const response = await worker.fetch(new Request(`https://practice.webuddhist.com${path}`), env)
      expect(await response.text()).toBe('<!doctype html>')
    }
    expect(assets.fetch).toHaveBeenCalledTimes(2)
    expect(upstream).not.toHaveBeenCalled()
  })
})
