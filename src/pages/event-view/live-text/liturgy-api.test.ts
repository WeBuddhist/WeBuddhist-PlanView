import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/library/client', async (importOriginal) => {
  const { LibraryError, isNotFound } =
    await importOriginal<typeof import('@/services/library/client')>()
  // The library, served by path; a path it does not serve answers 404.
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
    libraryGetOrNull: vi.fn(async (path: string, params?: Record<string, unknown>) => {
      try {
        return serve(path, params)
      } catch {
        return null
      }
    }),
  }
})
const post = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api', () => ({ default: { post } }))

import * as client from '@/services/library/client'
import { fetchLiturgy } from './liturgy-api'

const routes = (client as unknown as { routes: Map<string, unknown> }).routes
const page = (items: unknown[], has_more = false) => ({ items, has_more })

/** A text in the library, read through its first critical edition. */
function text(
  id: string,
  language: string,
  verses: string[],
  more: Record<string, unknown> = {},
) {
  const edition = `${id}-ed`
  routes.set(`/v2/texts/${id}`, { id, language, title: { [language]: `${id} title` }, ...more })
  routes.set(`/v2/texts/${id}/editions`, [{ id: edition, text_id: id }])
  routes.set(`/v2/editions/${edition}`, { id: edition, text_id: id })
  let at = 0
  const spans = verses.map((verse, index) => {
    const span = { id: `${id}-${index + 1}`, lines: [{ start: at, end: at + Array.from(verse).length }] }
    at += Array.from(verse).length + 1
    return span
  })
  routes.set(`/v2/editions/${edition}/segmentation/segments`, page(spans))
  routes.set(`/v2/editions/${edition}/content`, verses.join('\n'))
}

beforeEach(() => {
  routes.clear()
  vi.clearAllMocks()
})

describe('fetchLiturgy', () => {
  it('lines up the text and its translations verse by verse, from the library', async () => {
    text('TARA', 'bo', ['ཨོཾ་ཏཱ་རེ།', 'ཏུཏྟཱ་རེ།'], { translations: ['TARA-EN'] })
    text('TARA-EN', 'en', ['Om Tare', 'Tuttare'], { translation_of: 'TARA' })

    const liturgy = await fetchLiturgy('TARA', 'en', 'bo')

    expect(liturgy).toEqual({
      text_id: 'TARA',
      title: 'TARA title',
      language: 'bo',
      segments: [
        {
          recitation: { bo: { id: 'TARA-1', content: 'ཨོཾ་ཏཱ་རེ།' } },
          translations: { en: { id: 'TARA-EN-1', content: 'Om Tare' } },
          transliterations: {},
          adaptations: {},
        },
        {
          recitation: { bo: { id: 'TARA-2', content: 'ཏུཏྟཱ་རེ།' } },
          translations: { en: { id: 'TARA-EN-2', content: 'Tuttare' } },
          transliterations: {},
          adaptations: {},
        },
      ],
    })
    expect(post).not.toHaveBeenCalled()
  })

  it('gives every translation the library has, whatever languages the event follows', async () => {
    text('TARA', 'bo', ['ཨོཾ།'], { translations: ['TARA-EN', 'TARA-FR', 'TARA-IT'] })
    text('TARA-EN', 'en', ['Om'], { translation_of: 'TARA' })
    text('TARA-FR', 'fr', ['Om (fr)'], { translation_of: 'TARA' })
    text('TARA-IT', 'it', ['Om (it)'], { translation_of: 'TARA' })

    const liturgy = await fetchLiturgy('TARA', 'en', 'bo', {
      followed_languages: ['bo', 'en', 'zh'],
      fallback_language: 'bo',
    })

    expect(liturgy.segments[0].translations).toEqual({
      en: { id: 'TARA-EN-1', content: 'Om' },
      fr: { id: 'TARA-FR-1', content: 'Om (fr)' },
      it: { id: 'TARA-IT-1', content: 'Om (it)' },
    })
  })

  it("recites in the event's language when the text has none of its own given", async () => {
    text('PALI', 'pi', ['namo tassa'], { translations: ['PALI-BO'] })
    text('PALI-BO', 'bo', ['ན་མོ།'], { translation_of: 'PALI' })

    const liturgy = await fetchLiturgy('PALI', 'en', 'zh', {
      followed_languages: ['pi'],
      fallback_language: 'bo',
    })

    expect(liturgy.language).toBe('bo')
    expect(liturgy.segments[0].recitation).toEqual({ bo: { id: 'PALI-BO-1', content: 'ན་མོ།' } })
    expect(liturgy.segments[0].translations).toEqual({ pi: { id: 'PALI-1', content: 'namo tassa' } })
  })

  it('fails as not found when the text has no version in any language tried', async () => {
    text('PALI', 'pi', ['namo tassa'])

    await expect(fetchLiturgy('PALI', 'en', 'bo')).rejects.toMatchObject({ status: 404 })
  })

  it('takes an edition id for its text', async () => {
    text('TARA', 'bo', ['ཨོཾ།'])

    const liturgy = await fetchLiturgy('TARA-ed', 'en', 'bo')

    expect(liturgy.text_id).toBe('TARA')
    expect(liturgy.segments[0].recitation?.bo?.id).toBe('TARA-1')
  })

  it('gives an edition not segmented yet as one verse, named by the edition', async () => {
    text('TARA', 'bo', ['ཨོཾ།'])
    routes.delete('/v2/editions/TARA-ed/segmentation/segments')

    const liturgy = await fetchLiturgy('TARA', 'en', 'bo')

    expect(liturgy.segments).toEqual([
      {
        recitation: { bo: { id: 'TARA-ed', content: 'ཨོཾ།' } },
        translations: {},
        transliterations: {},
        adaptations: {},
      },
    ])
  })

  it('reads a translation with the other translations of its original', async () => {
    routes.set('/v2/texts/ROOT', { id: 'ROOT', language: 'sa', translations: ['TARA', 'TARA-EN'] })
    text('TARA', 'bo', ['ཨོཾ།'], { translation_of: 'ROOT' })
    text('TARA-EN', 'en', ['Om'], { translation_of: 'ROOT' })

    const liturgy = await fetchLiturgy('TARA', 'en', 'bo')

    expect(liturgy.segments[0].translations).toEqual({ en: { id: 'TARA-EN-1', content: 'Om' } })
  })

  it('keeps the lines of a verse on lines of their own', async () => {
    text('TARA', 'bo', ['ཨོཾ།'])
    routes.set('/v2/editions/TARA-ed/content', 'ཨོཾ་ཏཱ་རེ།ཏུཏྟཱ་རེ།')
    routes.set(
      '/v2/editions/TARA-ed/segmentation/segments',
      page([{ id: 'TARA-1', lines: [{ start: 0, end: 10 }, { start: 10, end: 19 }] }]),
    )

    const liturgy = await fetchLiturgy('TARA', 'en', 'bo')

    expect(liturgy.segments[0].recitation?.bo?.content).toBe('ཨོཾ་ཏཱ་རེ།\nཏུཏྟཱ་རེ།')
  })

  it('leaves out a translation the library cannot give, keeping the text', async () => {
    text('TARA', 'bo', ['ཨོཾ།'], { translations: ['TARA-EN'] })
    text('TARA-EN', 'en', ['Om'])
    routes.delete('/v2/texts/TARA-EN/editions')

    const liturgy = await fetchLiturgy('TARA', 'en', 'bo')

    expect(liturgy.segments[0].translations).toEqual({})
  })
})
