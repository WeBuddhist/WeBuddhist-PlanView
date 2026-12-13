import { describe, expect, it } from 'vitest'
import type { Transliteration } from '@/lib/transliterations'
import { ORIGINAL, transliterationFromParam, transliterationParam } from './language-params'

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
