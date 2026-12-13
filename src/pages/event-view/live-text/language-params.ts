import { transliterationKey, type Transliteration } from '@/lib/transliterations'

/** The choice of the text as it was written, over the library's transliterations. */
export const ORIGINAL = 'original'

/** `?translation=`: a language code, or `NO_TRANSLATION`. */
export const TRANSLATION_PARAM = 'translation'
/** `?transliteration=`: see `transliterationFromParam`. */
export const TRANSLITERATION_PARAM = 'transliteration'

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
