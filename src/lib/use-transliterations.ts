import { useQueries } from '@tanstack/react-query'
import { useLocale } from '@/i18n/use-locale'
import {
  defaultTransliteration,
  transliterationKey,
  transliterationsOf,
  transliterationsQuery,
  type Transliteration,
} from './transliterations'

/** Part of a library text on the page. */
export type Passage = {
  textId: string | null
  segmentIds: string[] | null
}

/**
 * The library's transliterations of what is on the page: the ones to offer,
 * and the key of the one to show until the reader picks. Both are empty while
 * loading, and for texts with none.
 */
export function useTransliterations(passages: Passage[]): {
  options: Transliteration[]
  automatic: string | null
  /** The passage spelled out as `key` picks; null where it has no such one. */
  find: (passage: Passage, key: string) => Transliteration | null
} {
  const { current: reader } = useLocale()
  const textIds = [
    ...new Set(passages.flatMap(({ textId }) => textId ?? [])),
  ]
  const results = useQueries({ queries: textIds.map(transliterationsQuery) })

  const textOf = ({ textId }: Passage) =>
    textId ? results[textIds.indexOf(textId)].data : undefined
  const transliterationsFor = (passage: Passage) =>
    transliterationsOf(
      textOf(passage)?.transliterations ?? [],
      passage.segmentIds,
    )

  const options = new Map<string, Transliteration>()
  let automatic: string | null = null
  for (const passage of passages) {
    const found = transliterationsFor(passage)
    for (const transliteration of found) {
      const key = transliterationKey(transliteration)
      if (!options.has(key)) options.set(key, transliteration)
    }
    const first = defaultTransliteration(found, {
      language: textOf(passage)?.language ?? null,
      reader,
    })
    if (automatic === null && first) automatic = transliterationKey(first)
  }

  return {
    options: [...options.values()],
    automatic,
    find: (passage, key) =>
      transliterationsFor(passage).find(
        (transliteration) => transliterationKey(transliteration) === key,
      ) ?? null,
  }
}
