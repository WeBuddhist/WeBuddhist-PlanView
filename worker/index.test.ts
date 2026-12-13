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
