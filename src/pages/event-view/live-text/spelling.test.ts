import { describe, expect, it } from 'vitest'
import { spellLines, spellingFor } from './spelling'

const line = (text: string) => [{ text, small: false }]

describe('spellingFor', () => {
  it('leaves Tibetan as it is for a Tibetan reader', () => {
    expect(spellingFor('bo', 'bo')).toEqual({ kind: 'original' })
  })

  it('says Tibetan in Roman letters for anyone else', () => {
    expect(spellingFor('bo', 'en')).toEqual({ kind: 'tibetan-phonetics' })
    expect(spellingFor('bo', 'hi')).toEqual({ kind: 'tibetan-phonetics' })
  })

  it("writes Pali in the reader's own script", () => {
    expect(spellingFor('pi', 'si')).toEqual({ kind: 'pali', script: 'si' })
    expect(spellingFor('pi', 'th')).toEqual({ kind: 'pali', script: 'th' })
    expect(spellingFor('pi', 'mr')).toEqual({ kind: 'pali', script: 'hi' })
    expect(spellingFor('pi', 'bo')).toEqual({ kind: 'pali', script: 'tb' })
  })

  it('keeps Pali in Roman letters for a reader of a Roman or Chinese script', () => {
    expect(spellingFor('pi', 'en')).toEqual({ kind: 'original' })
    expect(spellingFor('pi', 'zh-hans')).toEqual({ kind: 'original' })
  })

  it('leaves any other language as it is', () => {
    expect(spellingFor('zh', 'en')).toEqual({ kind: 'original' })
  })
})

describe('spellLines', () => {
  it('writes Roman Pali in another script, line for line', () => {
    const [spelled] = spellLines([line('namo')], { kind: 'pali', script: 'si' })
    expect(spelled[0].text).toBe('නමො')
  })

  it('says Tibetan in Roman letters', () => {
    const [spelled] = spellLines([line('ཨོཾ་མ་ཎི་པདྨེ་ཧཱུྃ།')], { kind: 'tibetan-phonetics' })
    expect(spelled[0].text).toMatch(/^om ma ni/)
  })

  it('leaves the original alone', () => {
    const lines = [line('namo')]
    expect(spellLines(lines, { kind: 'original' })).toBe(lines)
  })
})
