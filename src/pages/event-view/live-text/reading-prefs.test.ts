import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_TEXT_SIZE, TEXT_SIZES, loadReadingPrefs } from './reading-prefs'

const STORAGE_KEY = 'webuddhist-live-text'

describe('the reader’s text size', () => {
  afterEach(() => localStorage.clear())

  it('starts at the usual size', () => {
    expect(TEXT_SIZES[loadReadingPrefs().textSize]).toBe(1)
  })

  it('keeps the size the reader picked last time', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ textSize: 4 }))
    expect(TEXT_SIZES[loadReadingPrefs().textSize]).toBe(1.32)
  })

  it('falls back to the usual size when the stored one is not a size', () => {
    for (const textSize of [TEXT_SIZES.length, -1, 1.5, '3']) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ textSize }))
      expect(loadReadingPrefs().textSize).toBe(DEFAULT_TEXT_SIZE)
    }
  })

  it('keeps the theme and translation stored before there was a size', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'light', translation: 'en' }))
    expect(loadReadingPrefs()).toEqual({
      theme: 'light',
      translation: 'en',
      textSize: DEFAULT_TEXT_SIZE,
    })
  })
})
