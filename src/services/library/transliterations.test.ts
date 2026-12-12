import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('./client.ts', async (importOriginal) => {
  const { LibraryError, isNotFound } =
    await importOriginal<typeof import('./client.ts')>()
  // A library with a Tibetan text and its English phonetics, served by path.
  const routes = new Map<string, unknown>()
  const serve = (path: string, params?: Record<string, unknown>) => {
    const key = params?.offset ? `${path}?offset=${params.offset}` : path
    if (!routes.has(key)) throw new LibraryError('not found', 404)
    return routes.get(key)
  }
  return {
    LibraryError,
    isNotFound,
    routes,
    libraryGet: vi.fn(async (path: string, params?: Record<string, unknown>) =>
      serve(path, params),
    ),
    libraryGetOrNull: vi.fn(async (path: string) => {
      try {
        return serve(path)
      } catch {
        return null
      }
    }),
  }
})

import * as client from './client.ts'
import { fetchLibraryTransliterations } from './transliterations.ts'

const routes = (client as unknown as { routes: Map<string, unknown> }).routes
const page = (items: unknown[], has_more = false) => ({ items, has_more })

const english = {
  id: 'PHON',
  type: 'transliteration',
  script: 'Latn',
  phonetics_for: 'en',
  source: 'Lotsawa House',
  transliteration_of: { edition_id: 'ROOT', stale: false },
}

beforeEach(() => {
  routes.clear()
  vi.clearAllMocks()
  routes.set('/v2/texts/TEXT/editions', [{ id: 'ROOT', text_id: 'TEXT' }])
  routes.set('/v2/editions/ROOT', { id: 'ROOT', text_id: 'TEXT' })
  routes.set('/v2/texts/TEXT', { id: 'TEXT', language: 'bo' })
  routes.set('/v2/editions/ROOT/transliterations', [english])
  routes.set(
    '/v2/editions/ROOT/segmentation/segments',
    page([
      { id: 's1', reference: '1', lines: [{ start: 0, end: 4 }] },
      { id: 's2', reference: '2', lines: [{ start: 5, end: 9 }] },
    ]),
  )
  routes.set(
    '/v2/editions/PHON/segmentation/segments',
    page([
      { id: 'p1', reference: '1', lines: [{ start: 0, end: 9 }] },
      { id: 'p9', reference: '9', lines: [{ start: 10, end: 14 }] },
    ]),
  )
  routes.set('/v2/editions/PHON/content', 'chaktsal  drolma')
})

describe('fetchLibraryTransliterations', () => {
  test("lines a transliteration up with the text's segments by reference", async () => {
    expect(await fetchLibraryTransliterations('TEXT')).toEqual({
      language: 'bo',
      transliterations: [
        {
          id: 'PHON',
          script: 'Latn',
          phonetics_for: 'en',
          source: 'Lotsawa House',
          stale: false,
          segments: { s1: ['chaktsal'] },
        },
      ],
    })
  })

  test('takes an edition id as well as a text id', async () => {
    const found = await fetchLibraryTransliterations('ROOT')
    expect(found.transliterations).toHaveLength(1)
  })

  test('slices by code points, as the library counts', async () => {
    routes.set('/v2/editions/PHON/content', '𝄞om ah')
    routes.set(
      '/v2/editions/PHON/segmentation/segments',
      page([{ id: 'p1', reference: '1', lines: [{ start: 1, end: 3 }] }]),
    )

    const { transliterations } = await fetchLibraryTransliterations('TEXT')

    expect(transliterations[0].segments).toEqual({ s1: ['om'] })
  })

  test('reads every page of segments', async () => {
    routes.set(
      '/v2/editions/ROOT/segmentation/segments',
      page([{ id: 's0', reference: '0', lines: [] }], true),
    )
    routes.set(
      '/v2/editions/ROOT/segmentation/segments?offset=1',
      page([{ id: 's1', reference: '1', lines: [] }]),
    )

    const { transliterations } = await fetchLibraryTransliterations('TEXT')

    expect(transliterations[0].segments).toEqual({ s1: ['chaktsal'] })
  })

  test('marks one whose text has changed since', async () => {
    routes.set('/v2/editions/ROOT/transliterations', [
      { ...english, transliteration_of: { edition_id: 'ROOT', stale: true } },
    ])

    const { transliterations } = await fetchLibraryTransliterations('TEXT')

    expect(transliterations[0].stale).toBe(true)
  })

  test('leaves out one that renders none of the text', async () => {
    routes.set(
      '/v2/editions/PHON/segmentation/segments',
      page([{ id: 'p9', reference: '9', lines: [{ start: 0, end: 4 }] }]),
    )

    const found = await fetchLibraryTransliterations('TEXT')
    expect(found.transliterations).toEqual([])
  })

  test('has none for a text the library has not transliterated', async () => {
    routes.delete('/v2/editions/ROOT/transliterations')

    expect(await fetchLibraryTransliterations('TEXT')).toEqual({
      language: null,
      transliterations: [],
    })
  })
})
