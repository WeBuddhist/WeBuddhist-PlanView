import type { TFunction } from 'i18next'
import { nativeLanguageName } from '@/i18n/language-names'
import type { Transliteration } from './transliterations'

/** Named by the readers it is for, as the library names no transliteration. */
const nameOf = ({ phonetics_for, source, script }: Transliteration): string =>
  phonetics_for?.trim()
    ? nativeLanguageName(phonetics_for.trim())
    : source || script

/**
 * What a transliteration is called among `options`: the readers it is for,
 * with its source where another is for the same readers, and a warning when
 * the text has changed since it was made.
 */
export function transliterationLabel(
  option: Transliteration,
  options: Transliteration[],
  t: TFunction,
): string {
  const name = nameOf(option)
  const shared = options.filter((other) => nameOf(other) === name).length > 1
  return [
    name,
    shared && option.source !== name ? option.source : null,
    option.stale ? t('transliteration.stale') : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
