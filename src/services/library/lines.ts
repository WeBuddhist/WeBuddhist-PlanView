import { fetchEditionContent, fetchSegmentationSegments } from "./api.ts"
import type { LibrarySegmentSpan } from "./types.ts"

/** Code points, not UTF-16 units: the library counts characters the way a
 * reader does, and Tibetan and Devanagari would be cut mid-glyph otherwise. */
export const sliceByCodePoints = (
  value: string,
  start: number,
  end: number,
): string => Array.from(value).slice(start, end).join("")

/**
 * A segment's own lines, joined with newlines.
 *
 * Each line is a separate span of the edition, with gaps between them.
 * Joining the slices with "" collapses a four-line verse into one run-on
 * line, so join with a newline and let the caller present it.
 */
const joinSegmentLines = (
  span: LibrarySegmentSpan,
  content: string,
  contentStart: number,
): string =>
  (span.lines ?? [])
    .map((line) =>
      sliceByCodePoints(content, line.start - contentStart, line.end - contentStart),
    )
    .join("\n")

const PAGE = 500

export type EditionSegment = { id: string; lines: string[] }

/**
 * An edition's text as its segments' lines, ready to chant along to.
 *
 * Two calls, as webuddhist.com makes them: the segmentation gives each
 * segment's character spans, then one content read covers the whole range
 * and the spans slice it up.
 */
export async function fetchEditionSegments(
  editionId: string,
): Promise<EditionSegment[]> {
  const spans: LibrarySegmentSpan[] = []
  for (let offset = 0; ; offset += PAGE) {
    const page = await fetchSegmentationSegments(editionId, PAGE, offset)
    spans.push(...page.items)
    if (!page.has_more || page.items.length === 0) break
  }

  const withLines = spans.filter((span) => (span.lines ?? []).length > 0)
  if (withLines.length === 0) return []

  const starts = withLines.flatMap((s) => s.lines.map((l) => l.start))
  const ends = withLines.flatMap((s) => s.lines.map((l) => l.end))
  const spanStart = Math.min(...starts)
  const spanEnd = Math.max(...ends)

  const content = await fetchEditionContent(editionId, spanStart, spanEnd)

  return withLines.map((span) => ({
    id: span.id,
    lines: joinSegmentLines(span, content, spanStart)
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  }))
}
