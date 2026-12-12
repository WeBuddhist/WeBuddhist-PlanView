import { useState, type CSSProperties } from 'react'

/** Dark for a hall with the lights down, and as the default; light for day. */
const THEMES = {
  dark: {
    '--lt-stage': '#1d1813',
    '--lt-veil': 'rgba(18, 14, 10, 0.74)',
    '--lt-fg': '#ffffff',
    '--lt-glass': 'rgba(255, 255, 255, 0.13)',
    '--lt-glass-hover': 'rgba(255, 255, 255, 0.2)',
    '--lt-rim': 'rgba(255, 255, 255, 0.15)',
    '--lt-solid': '#ffffff',
    '--lt-on-solid': '#1f1a16',
    // Read by AttendanceSwitch.
    '--lt-ink': '#ffffff',
    '--lt-lens': 'rgba(255, 255, 255, 0.14)',
  },
  light: {
    '--lt-stage': '#f4ede3',
    '--lt-veil': 'rgba(251, 247, 241, 0.8)',
    '--lt-fg': '#1f1a16',
    '--lt-glass': 'rgba(255, 255, 255, 0.6)',
    '--lt-glass-hover': 'rgba(255, 255, 255, 0.85)',
    '--lt-rim': 'rgba(31, 26, 22, 0.12)',
    '--lt-solid': '#1f1a16',
    '--lt-on-solid': '#ffffff',
    '--lt-ink': '#1f1a16',
    '--lt-lens': 'rgba(31, 26, 22, 0.08)',
  },
}

export type ReadingTheme = keyof typeof THEMES

export const READING_THEMES = Object.keys(THEMES) as ReadingTheme[]

export const themeStyle = (theme: ReadingTheme) => THEMES[theme] as CSSProperties

/** The verses' size as a multiple of their usual size, smallest to largest,
 * as the web app's live recitation offers them. */
export const TEXT_SIZES = [0.8, 0.9, 1, 1.15, 1.32, 1.55]
export const TEXT_SIZE_LABELS = ['A−−', 'A−', 'A', 'A+', 'A++', 'A+++']
/** The usual size, until the reader picks another. */
export const DEFAULT_TEXT_SIZE = 2

const isTextSize = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < TEXT_SIZES.length

export interface ReadingPrefs {
  theme: ReadingTheme
  /** A language code, `NO_TRANSLATION`, or null until the reader picks. */
  translation: string | null
  /** An index into `TEXT_SIZES`. */
  textSize: number
}

const STORAGE_KEY = 'webuddhist-live-text'

/** The reader's prefs as this device last kept them; the defaults for any
 * that are missing or not valid. */
export function loadReadingPrefs(): ReadingPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<ReadingPrefs>
    return {
      theme: stored.theme === 'light' ? 'light' : 'dark',
      translation: typeof stored.translation === 'string' ? stored.translation : null,
      textSize: isTextSize(stored.textSize) ? stored.textSize : DEFAULT_TEXT_SIZE,
    }
  } catch {
    return { theme: 'dark', translation: null, textSize: DEFAULT_TEXT_SIZE }
  }
}

/** How this reader likes the live text shown, kept on this device. */
export function useReadingPrefs() {
  const [prefs, setPrefs] = useState(loadReadingPrefs)
  const change = (changes: Partial<ReadingPrefs>) => {
    const next = { ...prefs, ...changes }
    setPrefs(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Blocked storage: the choice lasts for this visit.
    }
  }
  return [prefs, change] as const
}
