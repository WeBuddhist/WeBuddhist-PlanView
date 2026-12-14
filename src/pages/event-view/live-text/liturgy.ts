import type { AnnotatedLine } from '@/services/library/annotated-lines'

export interface LiturgySegment {
  id: string
  content: string
  /** Every segment the verse joins, in order, where its version gives it in
   * more than one; `id` is the first. */
  ids?: string[]
}

/** Every segment id the segment goes by: one, or each of those it joins. */
export const segmentIdsOf = (segment: LiturgySegment): string[] => segment.ids ?? [segment.id]

/** One verse, in each language it comes in. */
export interface LiturgyRow {
  recitation?: Record<string, LiturgySegment>
  translations?: Record<string, LiturgySegment>
  transliterations?: Record<string, LiturgySegment>
  adaptations?: Record<string, LiturgySegment>
}

/** A text being recited, loaded and ready to show. */
export interface Liturgy {
  text_id: string
  title: string
  segments: LiturgyRow[]
  /** The language it is recited in. */
  language: string
}

/** The library's line breaks, by segment id. Not every segment has them. */
export type LineBreaks = ReadonlyMap<string, AnnotatedLine[]>

/** The ids of the recited segments, in order: the ones the library breaks
 * into lines. */
export const recitedSegmentIds = (liturgy: Pick<Liturgy, 'segments' | 'language'>): string[] =>
  liturgy.segments.flatMap((row) => recitedSegment(row, liturgy.language)?.id ?? [])

/** A verse as shown: lines of the recited text, and of its translation. */
export interface Verse {
  recited: AnnotatedLine[]
  translation: AnnotatedLine[] | null
}

/** Segment content is light markup. It is shown as text, never as HTML. */
function plainLines(content: string): AnnotatedLine[] {
  const parsed = new DOMParser().parseFromString(
    content.replace(/<br\s*\/?>/gi, '\n'),
    'text/html',
  )
  return (parsed.body.textContent ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => [{ text, small: false }])
}

/** The recited segment of a verse: in `language`, or the only one there is. */
export const recitedSegment = (
  row: LiturgyRow,
  language: string,
): LiturgySegment | undefined =>
  row.recitation?.[language] ?? Object.values(row.recitation ?? {})[0]

/** The languages the text has a translation in, other than its own. */
export function translationLanguagesOf(liturgy: Pick<Liturgy, 'segments' | 'language'>): string[] {
  const present = new Set(
    liturgy.segments.flatMap((row) =>
      Object.entries(row.translations ?? {})
        .filter(([, segment]) => segment?.content?.trim())
        .map(([code]) => code),
    ),
  )
  present.delete(liturgy.language)
  return [...present]
}

/** The reader's choice: a language, or no translation at all. */
export const NO_TRANSLATION = 'off'

/**
 * The translation to show: the one picked, if the text has it; else the
 * reader's own language, else English, else the only one there is. None for
 * a reader of the text's own language, until they pick one.
 */
export function translationFor(
  options: string[],
  textLanguage: string,
  reader: string,
  picked: string | null,
): string | null {
  if (picked === NO_TRANSLATION) return null
  if (picked && options.includes(picked)) return picked
  const base = reader.split('-')[0]
  if (base === textLanguage) return null
  return [base, 'en'].find((code) => options.includes(code)) ?? (options.length === 1 ? options[0] : null)
}

/** The translation shown, with the library's line breaks for it. */
export interface TranslationLines {
  language: string
  annotations: LineBreaks
}

/**
 * The verses as a library transliteration spells them out: `segments` holds
 * its lines by the id of the recited segment they render. A verse it does not
 * spell out is left as it was written, and every translation stays.
 */
export function spelledVerses(
  liturgy: Pick<Liturgy, 'segments' | 'language'>,
  verses: Verse[],
  segments: Record<string, string[]>,
): Verse[] {
  return verses.map((verse, index) => {
    const id = recitedSegment(liturgy.segments[index] ?? {}, liturgy.language)?.id
    const lines = id ? segments[id] : undefined
    if (!lines?.length) return verse
    return { ...verse, recited: lines.map((text) => [{ text, small: false }]) }
  })
}

/**
 * The verses to show, and which verse every segment id belongs to, in any
 * language: the operator may be driving the room from any edition. A verse
 * the library has no line breaks for (yet) - or, where it joins several
 * segments, not for all of them - is broken where its markup is.
 */
export function liturgyLines(
  liturgy: Liturgy | undefined,
  recited: LineBreaks,
  translated: TranslationLines | null,
): {
  verses: Verse[]
  verseBySegmentId: Map<string, number>
} {
  const verseBySegmentId = new Map<string, number>()
  if (!liturgy) return { verses: [], verseBySegmentId }

  const linesOf = (
    segment: LiturgySegment | undefined,
    annotations: LineBreaks,
  ): AnnotatedLine[] => {
    if (!segment) return []
    const annotated = segmentIdsOf(segment).map((id) => annotations.get(id))
    return annotated.every((lines) => lines?.length)
      ? annotated.flatMap((lines) => lines ?? [])
      : plainLines(segment.content)
  }

  const verses = liturgy.segments.map((row, index) => {
    const { recitation, translations, transliterations, adaptations } = row
    for (const bucket of [recitation, translations, transliterations, adaptations]) {
      for (const segment of Object.values(bucket ?? {})) {
        if (!segment?.id) continue
        for (const id of segmentIdsOf(segment)) {
          if (!verseBySegmentId.has(id)) verseBySegmentId.set(id, index)
        }
      }
    }
    const translation = translated
      ? linesOf(translations?.[translated.language], translated.annotations)
      : []
    return {
      recited: linesOf(recitedSegment(row, liturgy.language), recited),
      translation: translation.length ? translation : null,
    }
  })
  return { verses, verseBySegmentId }
}
