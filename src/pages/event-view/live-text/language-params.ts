import { transliterationKey, type Transliteration } from '@/lib/transliterations'
import { SCRIPTS } from 'pali_script_convertor'
import { spellingFor, type Spelling } from './spelling'

/** The choice of the text as it was written, over the library's transliterations. */
export const ORIGINAL = 'original'

/** `?translation=`: a language code, or `NO_TRANSLATION`. */
export const TRANSLATION_PARAM = 'translation'
/** `?transliteration=`: see `transliterationFromParam`. */
export const TRANSLITERATION_PARAM = 'transliteration'

/** A way the app spells a text out by itself, named by its ISO 15924 script. */
export interface SpellingChoice {
  value: string
  spelling: Spelling
}

const AS_WRITTEN: SpellingChoice = { value: ORIGINAL, spelling: { kind: 'original' } }

/** The scripts the app writes Roman Pali in, by ISO 15924 code. */
const PALI_SCRIPTS: [string, string][] = [
  ['Sinh', SCRIPTS.SI],
  ['Deva', SCRIPTS.HI],
  ['Thai', SCRIPTS.THAI],
  ['Mymr', SCRIPTS.MY],
  ['Beng', SCRIPTS.BENG],
  ['Tibt', SCRIPTS.TIBT],
  ['Cyrl', SCRIPTS.CYRL],
]

/**
 * What a text in `textLanguage` can be read as when the library has no
 * transliteration of it: as written, or spelled out by the app. Only
 * choices that change the text.
 */
export function spellingChoices(textLanguage: string): SpellingChoice[] {
  if (textLanguage === 'bo') {
    return [AS_WRITTEN, { value: 'Latn', spelling: { kind: 'tibetan-phonetics' } }]
  }
  if (textLanguage === 'pi') {
    return [
      AS_WRITTEN,
      ...PALI_SCRIPTS.map(([value, script]) => ({
        value,
        spelling: { kind: 'pali', script } as const,
      })),
    ]
  }
  return [AS_WRITTEN]
}

/** A script's name in `language`; in English where it has none for it. */
export function scriptName(script: string, language: string): string {
  const named = (locale: string) => {
    try {
      return new Intl.DisplayNames([locale], { type: 'script' }).of(script)
    } catch {
      return undefined
    }
  }
  const own = named(language)
  return own && own !== script ? own : (named('en') ?? script)
}

/**
 * The spelling a link's `?transliteration=` picks, as one of
 * `spellingChoices`: the one named, else the one the reader's own language
 * reads the text in (see `spellingFor`).
 */
export function spellingFromParam(
  value: string | null,
  textLanguage: string,
  reader: string,
): string {
  const choices = spellingChoices(textLanguage)
  const named = choices.find((choice) => choice.value.toLowerCase() === value?.toLowerCase())
  if (named) return named.value
  const own = JSON.stringify(spellingFor(textLanguage, reader))
  return (choices.find(({ spelling }) => JSON.stringify(spelling) === own) ?? AS_WRITTEN).value
}

const base = (code: string | null | undefined): string =>
  (code ?? '').trim().toLowerCase().split(/[-_]/)[0]

/**
 * The transliteration a link's `?transliteration=` picks, by key: the
 * original, the language one is for (a confirmed one first), or a key.
 * Null for none given, or one the text does not have.
 */
export function transliterationFromParam(
  value: string | null,
  options: Transliteration[],
): string | null {
  if (!value) return null
  if (value === ORIGINAL) return ORIGINAL
  const keyed = options.find((option) => transliterationKey(option) === value)
  if (keyed) return value
  const forLanguage = options
    .filter((option) => base(option.phonetics_for) === base(value))
    .sort((a, b) => Number(a.stale) - Number(b.stale))[0]
  return forLanguage ? transliterationKey(forLanguage) : null
}

/**
 * How a link names the transliteration picked by `key`: by the language it
 * is for, or by its key where another is for the same readers.
 */
export function transliterationParam(key: string, options: Transliteration[]): string {
  const picked = options.find((option) => transliterationKey(option) === key)
  const language = base(picked?.phonetics_for)
  if (!picked || !language) return key
  const shared = options.filter((option) => base(option.phonetics_for) === language)
  return shared.length > 1 ? key : language
}
