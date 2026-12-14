/** The slice of the library's /v2 shapes this page uses. */

export type LibraryPage<T> = {
  items: T[]
  has_more: boolean
}

export type SegmentLine = {
  start: number
  end: number
}

export type LibrarySegmentSpan = {
  id: string
  lines: SegmentLine[]
  type?: string
  reference?: string | null
}

export type LibraryEdition = {
  id: string
  text_id: string
}

/** One segment of an edition aligned to one of another's. */
export type LibraryAlignmentPair = {
  source_segment: { id: string }
  target_segment: { id: string }
}

/** A library text, as far as alignments need it. */
export type LibraryTextKin = {
  id: string
  translation_of?: string | null
}

/** An edition spelling the root out in another script, as the library lists it. */
export type LibraryTransliterationEdition = {
  id: string
  type?: string
  /** ISO 15924, e.g. "Latn". */
  script: string
  /** The language whose readers it is for; the library does not check it. */
  phonetics_for?: string | null
  source?: string | null
  transliteration_of?: { edition_id: string; stale?: boolean } | null
}

export type LocalizedTitle = Record<string, string> | string | null

export type LibraryRecording = {
  id: string
  edition_id: string
  text_id: string
  title?: LocalizedTitle | null
  language?: string | null
  duration_ms?: number | null
  format?: string
}
