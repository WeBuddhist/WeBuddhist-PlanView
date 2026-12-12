import { fetchLibraryTransliterations } from '@/services/library/transliterations'

/** An edition of the library spelling a text out for readers of another script. */
export type Transliteration = {
  id: string
  /** ISO 15924, e.g. "Latn". */
  script: string
  /** The language whose readers it is for; the library does not check it. */
  phonetics_for: string | null
  source: string | null
  /** The text has changed since, and no editor has confirmed it yet. */
  stale: boolean
  /** Lines by the id of the text's segment they spell out. */
  segments: Record<string, string[]>
}

export type TextTransliterations = {
  /** The text's own language; null when it has no transliterations. */
  language: string | null
  transliterations: Transliteration[]
}

const base = (code: string | null | undefined): string =>
  (code ?? '').trim().toLowerCase().split(/[-_]/)[0]

/**
 * The library's transliterations of a text, by text or edition id. Most texts
 * have none, and one the library cannot answer for is shown as if it had none.
 */
export const fetchTransliterations = (
  textId: string,
): Promise<TextTransliterations> =>
  fetchLibraryTransliterations(textId).catch(() => ({
    language: null,
    transliterations: [],
  }))

export const transliterationsQuery = (textId: string) => ({
  queryKey: ['transliterations', textId],
  queryFn: () => fetchTransliterations(textId),
  staleTime: 60 * 60 * 1000,
  refetchOnWindowFocus: false,
})

/**
 * What a transliteration is picked by. Not its id, which is one text's alone:
 * a task may hold several texts, each with that publisher's phonetics.
 */
export const transliterationKey = ({
  phonetics_for,
  script,
  source,
}: Transliteration): string =>
  [base(phonetics_for), script, source ?? ''].join('|')

/** Those that spell out any of the segments shown. */
export const transliterationsOf = (
  transliterations: Transliteration[],
  segmentIds: string[] | null,
): Transliteration[] =>
  transliterations.filter(({ segments }) =>
    segmentIds?.some((id) => segments[id]?.length),
  )

/**
 * The one shown until the reader picks: for their language, else the English,
 * else any. None for a reader of the text's own language.
 */
export function defaultTransliteration(
  transliterations: Transliteration[],
  { language, reader }: { language: string | null; reader: string },
): Transliteration | null {
  if (base(reader) === base(language)) return null
  const confirmedFirst = [...transliterations].sort(
    (a, b) => Number(a.stale) - Number(b.stale),
  )
  const madeFor = (code: string) =>
    confirmedFirst.find((t) => base(t.phonetics_for) === base(code))
  return madeFor(reader) ?? madeFor('en') ?? confirmedFirst[0] ?? null
}

/**
 * The lines to show in place of each of a passage's `rowCount` rows, null for
 * a row to leave as it is. The passage has a row per segment, or, where its
 * segments run over several, a row per line. Null when it fits neither.
 */
export function transliteratedRows(
  { segments }: Transliteration,
  segmentIds: string[] | null,
  rowCount: number,
): (string[] | null)[] | null {
  if (!segmentIds?.length) return null
  if (segmentIds.length === rowCount) {
    return segmentIds.map((id) => (segments[id]?.length ? segments[id] : null))
  }
  return segmentIds.every((id) => segments[id]?.length)
    ? segmentIds.flatMap((id) => segments[id].map((line) => [line]))
    : null
}
