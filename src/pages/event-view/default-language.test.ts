import { describe, expect, it } from 'vitest'
import { defaultLanguageForTradition } from './default-language'

describe('defaultLanguageForTradition', () => {
  it('opens a Theravada space in Hindi', () => {
    expect(defaultLanguageForTradition('pali')).toBe('hi')
    expect(defaultLanguageForTradition('Theravada')).toBe('hi')
  })

  it('opens every other space in English', () => {
    expect(defaultLanguageForTradition('vajrayana')).toBe('en')
    expect(defaultLanguageForTradition('mahayana')).toBe('en')
  })

  it('opens a space with no tradition in English', () => {
    expect(defaultLanguageForTradition(null)).toBe('en')
    expect(defaultLanguageForTradition(undefined)).toBe('en')
  })
})
