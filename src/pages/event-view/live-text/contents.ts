import type { OutlineEntry } from '@/services/library/outline'
import { shortTitle } from './short-title'

/** A heading of the text being recited, at the verse it begins on. */
export interface ContentsSection {
  id: string
  title: string
  depth: number
  /** Null for a heading no verse of the loaded text falls under. */
  verse: number | null
}

/**
 * The text's headings as the contents list them: by the short name the
 * organizer gave each, or its title without the formula a Tibetan title
 * page wraps it in, at the verse it begins on.
 */
export function sectionsOf(
  outline: OutlineEntry[],
  shortTitles: ReadonlyMap<string, string>,
  verseBySegmentId: ReadonlyMap<string, number>,
): ContentsSection[] {
  return outline.map((entry) => ({
    id: entry.id,
    title: shortTitles.get(entry.id) ?? shortTitle(entry.title),
    depth: entry.depth,
    verse: entry.segmentId ? (verseBySegmentId.get(entry.segmentId) ?? null) : null,
  }))
}

/** The section being recited: the last that begins at or before the verse. */
export function currentSection(sections: ContentsSection[], verse: number | null): string | null {
  if (verse === null) return null
  let found: string | null = null
  for (const section of sections) {
    if (section.verse !== null && section.verse <= verse) found = section.id
  }
  return found
}
