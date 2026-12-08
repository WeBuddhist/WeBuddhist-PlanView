import { afterEach, describe, expect, it, vi } from 'vitest'
import { postClip } from './use-voice-input'

const URL = 'https://worker.example/api/v1/stt/transcribe'

function stubFetch() {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ text: 'om mani' })))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('sending a clip to be transcribed', () => {
  afterEach(() => vi.unstubAllGlobals())

  it("goes with the viewer's backend token, so the worker keeps it for them", async () => {
    const fetchMock = stubFetch()

    await postClip(URL, new Blob(['audio']), 'backend-access')

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(URL)
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer backend-access')
    expect((init.body as FormData).get('audio')).toBeInstanceOf(Blob)
  })

  it('goes without a token for a viewer who has none, and is only transcribed', async () => {
    const fetchMock = stubFetch()

    await postClip(URL, new Blob(['audio']), null)

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(new Headers(init.headers).has('Authorization')).toBe(false)
  })
})
