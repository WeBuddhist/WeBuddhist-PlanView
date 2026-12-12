import { beforeEach, describe, expect, it, vi } from 'vitest'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/library/transliterations', () => ({
  fetchLibraryTransliterations: get,
}))

import {
  defaultTransliteration,
  fetchTransliterations,
  transliteratedRows,
  transliterationKey,
  transliterationsOf,
  type Transliteration,
} from './transliterations'

const french: Transliteration = {
  id: 'fr',
  script: 'Latn',
  phonetics_for: 'fr',
  source: 'Tsadra',
  stale: false,
  segments: { s1: ['om mani'], s2: ['pémé houng', 'svaha'] },
}
const english: Transliteration = { ...french, id: 'en', phonetics_for: 'en' }

describe('fetchTransliterations', () => {
  beforeEach(() => {
    get.mockReset()
  })

  it('has none when the library cannot say', async () => {
    get.mockRejectedValue(new Error('502'))

    expect((await fetchTransliterations('t1')).transliterations).toEqual([])
  })
})

describe('transliterationsOf', () => {
  it('leaves out one that spells out none of the segments shown', () => {
    expect(transliterationsOf([french], ['s2'])).toEqual([french])
    expect(transliterationsOf([french], ['s9'])).toEqual([])
    expect(transliterationsOf([french], null)).toEqual([])
  })
})

describe('defaultTransliteration', () => {
  const all = [french, english]

  it("is the reader's language", () => {
    expect(defaultTransliteration(all, { language: 'bo', reader: 'fr-FR' })).toBe(french)
  })

  it('is the English when the reader has none', () => {
    expect(defaultTransliteration(all, { language: 'bo', reader: 'hi' })).toBe(english)
  })

  it('is whichever there is without an English one', () => {
    expect(defaultTransliteration([french], { language: 'bo', reader: 'hi' })).toBe(french)
  })

  it("is none for a reader of the text's own language", () => {
    expect(defaultTransliteration(all, { language: 'bo', reader: 'bo' })).toBeNull()
  })

  it('is one an editor has confirmed over one that may be out of date', () => {
    const old = { ...french, id: 'old', source: 'Old', stale: true }
    expect(defaultTransliteration([old, french], { language: 'bo', reader: 'fr' })).toBe(french)
  })
})

describe('transliterationKey', () => {
  it('tells apart two made for the same readers by their source', () => {
    expect(transliterationKey(french)).not.toBe(
      transliterationKey({ ...french, source: 'Padmakara' }),
    )
  })
})

describe('transliteratedRows', () => {
  it('spells out each row by its segment', () => {
    expect(transliteratedRows(french, ['s1', 's2'], 2)).toEqual([
      ['om mani'],
      ['pémé houng', 'svaha'],
    ])
  })

  it('keeps the original of a row it does not have', () => {
    expect(transliteratedRows(french, ['s9', 's1'], 2)).toEqual([null, ['om mani']])
  })

  it('goes line by line when a segment takes more than one row', () => {
    expect(transliteratedRows(french, ['s1', 's2'], 3)).toEqual([
      ['om mani'],
      ['pémé houng'],
      ['svaha'],
    ])
  })

  it('gives up when rows and segments cannot be matched', () => {
    expect(transliteratedRows(french, ['s1', 's9'], 5)).toBeNull()
    expect(transliteratedRows(french, null, 2)).toBeNull()
  })
})
