import { fetchSegmentDetail } from './api.ts'
import { fetchSegmentSpans } from './annotated-lines.ts'
import { libraryGetOrNull } from './client.ts'
import type { LibrarySegmentSpan, LocalizedTitle } from './types.ts'

type Span = { start: number; end: number }

type TocSection = {
  id: string
  title: LocalizedTitle
  span?: Span | null
  subsections?: TocSection[]
}

/** One heading of an edition's outline, flattened for a list. */
export type OutlineEntry = {
  id: string
  title: string
  /** How deep the heading nests: 0 for the outermost. */
  depth: number
  /** The segment the heading is recited from; null when none could be placed. */
  segmentId: string | null
}

/** A title in `language`, or in whichever language it has. */
function titleIn(title: LocalizedTitle, language: string): string {
  if (typeof title === 'string') return title.trim()
  if (!title) return ''
  return (title[language] || Object.values(title).find((value) => value?.trim()) || '').trim()
}

/**
 * The segment a heading is recited from: the one its span begins inside, or
 * else the first that begins within it. An empty span marks a position, as
 * the library writes a heading with no text of its own, so it takes the first
 * segment at or after it.
 */
function segmentStarting(spans: LibrarySegmentSpan[], span: Span | null | undefined) {
  if (!span) return null
  const match = spans.find(({ lines }) => {
    if (!lines?.length) return false
    const start = Math.min(...lines.map((line) => line.start))
    const end = Math.max(...lines.map((line) => line.end))
    if (start <= span.start && end > span.start) return true
    return span.start === span.end
      ? start >= span.start
      : start >= span.start && start < span.end
  })
  return match?.id ?? null
}

/** A heading's own segment, or the first any heading under it found. */
function anchorOf(section: TocSection, spans: LibrarySegmentSpan[]): string | null {
  return (
    segmentStarting(spans, section.span) ??
    (section.subsections ?? []).reduce<string | null>(
      (found, sub) => found ?? anchorOf(sub, spans),
      null,
    )
  )
}

function flatten(
  sections: TocSection[],
  spans: LibrarySegmentSpan[],
  language: string,
  depth: number,
  into: OutlineEntry[],
): OutlineEntry[] {
  for (const section of sections) {
    const title = titleIn(section.title, language)
    if (title) into.push({ id: section.id, title, depth, segmentId: anchorOf(section, spans) })
    flatten(section.subsections ?? [], spans, language, title ? depth + 1 : depth, into)
  }
  return into
}

/**
 * The outline of the edition `segmentId` belongs to: its headings in the
 * order they nest and are recited, titled in `language` where the library
 * has it. Most of the library has no outline yet; then it is empty, and
 * costs no segment scan.
 */
export async function fetchOutline(segmentId: string, language: string): Promise<OutlineEntry[]> {
  const editionId = (await fetchSegmentDetail(segmentId))?.edition_id
  if (!editionId) return []
  const tocs = await libraryGetOrNull<{ sections?: TocSection[] }[]>(
    `/v2/editions/${editionId}/table-of-contents`,
    undefined,
    'table of contents',
  )
  const sections = (tocs ?? []).flatMap((toc) => toc.sections ?? [])
  if (sections.length === 0) return []
  return flatten(sections, await fetchSegmentSpans(editionId), language, 0, [])
}
