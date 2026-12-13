import { describe, expect, it } from 'vitest'
import type { Transliteration } from '@/lib/transliterations'
import {
  ORIGINAL,
  scriptName,
  spellingChoices,
  spellingFromParam,
  transliterationFromParam,
  transliterationParam,
} from './language-params'

const values = (textLanguage: string) => spellingChoices(textLanguage).map(({ value }) => value)

describe('spellingChoices', () => {
  it('offers Tibetan as written or said in Latin letters', () => {
    expect(values('bo')).toEqual([ORIGINAL, 'Latn'])
    expect(spellingChoices('bo')[1].spelling).toEqual({ kind: 'tibetan-phonetics' })
  })

  it('offers Pali as written or in each script the app writes it in', () => {
    expect(values('pi')).toEqual([ORIGINAL, 'Sinh', 'Deva', 'Thai', 'Mymr', 'Beng', 'Tibt', 'Cyrl'])
    expect(spellingChoices('pi')[2].spelling).toEqual({ kind: 'pali', script: 'hi' })
  })

  it('offers any other text only as written', () => {
    expect(values('zh')).toEqual([ORIGINAL])
  })
})

describe('scriptName', () => {
  it("names a script in the page's language", () => {
    expect(scriptName('Deva', 'en')).toBe('Devanagari')
  })

  it('names it in English where the language has no name for it', () => {
    expect(scriptName('Deva', 'bo')).toBe('Devanagari')
  })
})

describe('spellingFromParam', () => {
  it("reads a script the text can be written in", () => {
    expect(spellingFromParam('Deva', 'pi', 'en')).toBe('Deva')
    expect(spellingFromParam('original', 'bo', 'en')).toBe(ORIGINAL)
  })

  it("falls back to the reader's own spelling for none or one the text lacks", () => {
    expect(spellingFromParam(null, 'pi', 'si')).toBe('Sinh')
    expect(spellingFromParam('Deva', 'bo', 'en')).toBe('Latn')
    expect(spellingFromParam(null, 'bo', 'bo')).toBe(ORIGINAL)
  })
})

const english: Transliteration = {
  id: 'en-1',
  script: 'Latn',
  phonetics_for: 'en',
  source: 'Lotsawa House',
  stale: false,
  segments: {},
}
const chinese: Transliteration = { ...english, id: 'zh-1', phonetics_for: 'zh', source: null }
const options = [english, chinese]

describe('transliterationFromParam', () => {
  it('reads the original', () => {
    expect(transliterationFromParam('original', options)).toBe(ORIGINAL)
  })

  it('reads the language a transliteration is for', () => {
    expect(transliterationFromParam('zh', options)).toBe('zh|Latn|')
  })

  it('reads none for a language the text has no transliteration for', () => {
    expect(transliterationFromParam('fr', options)).toBeNull()
    expect(transliterationFromParam(null, options)).toBeNull()
  })

  it('takes the confirmed one of two for the same readers', () => {
    const stale = { ...english, id: 'en-0', source: 'Old', stale: true }
    expect(transliterationFromParam('en', [stale, english])).toBe('en|Latn|Lotsawa House')
  })

  it('reads a key, for the second of two for the same readers', () => {
    const other = { ...english, id: 'en-2', source: 'Tsadra' }
    expect(transliterationFromParam('en|Latn|Tsadra', [english, other])).toBe('en|Latn|Tsadra')
  })
})

describe('transliterationParam', () => {
  it('writes the original', () => {
    expect(transliterationParam(ORIGINAL, options)).toBe('original')
  })

  it('writes the language a transliteration is for', () => {
    expect(transliterationParam('en|Latn|Lotsawa House', options)).toBe('en')
  })

  it('writes the key where another is for the same readers', () => {
    const other = { ...english, id: 'en-2', source: 'Tsadra' }
    expect(transliterationParam('en|Latn|Tsadra', [english, other])).toBe('en|Latn|Tsadra')
  })
})
