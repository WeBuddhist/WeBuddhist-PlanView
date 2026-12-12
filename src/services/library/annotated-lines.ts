import {
  fetchEditionContent,
  fetchSegmentDetail,
  fetchSegmentationSegments,
  fetchYigchungSpans,
} from './api.ts'
import type { LibrarySegmentSpan, SegmentLine } from './types.ts'

const PAGE = 500

/** A stretch of a line; `small` is the edition's small script (yigchung): an
 * instruction or a gloss, printed smaller than the words recited. */
export type LineRun = { text: string; small: boolean }

export type AnnotatedLine = LineRun[]

/** Every segment of an edition, with where its lines fall in the text. */
export async function fetchSegmentSpans(editionId: string): Promise<LibrarySegmentSpan[]> {
  const spans: LibrarySegmentSpan[] = []
  for (let offset = 0; ; offset += PAGE) {
    const page = await fetchSegmentationSegments(editionId, PAGE, offset)
    spans.push(...page.items)
    if (!page.has_more || page.items.length === 0) return spans
  }
}

/** A line cut wherever the small script starts or stops. */
function cutLine(line: SegmentLine, small: SegmentLine[]): (SegmentLine & { small: boolean })[] {
  const cuts = new Set([line.start, line.end])
  for (const { start, end } of small) {
    for (const at of [start, end]) if (at > line.start && at < line.end) cuts.add(at)
  }
  const sorted = [...cuts].sort((a, b) => a - b)
  return sorted.slice(0, -1).map((start, index) => ({
    start,
    end: sorted[index + 1],
    small: small.some((mark) => mark.start <= start && mark.end > start),
  }))
}

/**
 * Segments of one edition, by id, broken into the lines the library records.
 *
 * The recitation endpoint runs a verse's lines together; the library's spans
 * are the only record of where they break. A segment it cannot place is left
 * out, and the caller keeps its own text for it.
 */
export async function fetchAnnotatedLines(
  segmentIds: string[],
): Promise<Map<string, AnnotatedLine[]>> {
  const annotated = new Map<string, AnnotatedLine[]>()
  if (segmentIds.length === 0) return annotated
  const editionId = (await fetchSegmentDetail(segmentIds[0]))?.edition_id
  if (!editionId) return annotated

  const wanted = new Set(segmentIds)
  const [spans, small] = await Promise.all([
    fetchSegmentSpans(editionId),
    fetchYigchungSpans(editionId).catch(() => []),
  ])
  const known = spans.filter((span) => wanted.has(span.id) && span.lines?.length)
  if (known.length === 0) return annotated

  const lines = known.flatMap((span) => span.lines)
  const start = Math.min(...lines.map((line) => line.start))
  const end = Math.max(...lines.map((line) => line.end))
  // Split once: spans count code points, and splitting per line would walk
  // the whole text each time.
  const points = Array.from(await fetchEditionContent(editionId, start, end))

  for (const span of known) {
    annotated.set(
      span.id,
      [...span.lines]
        .sort((a, b) => a.start - b.start)
        .map((line) =>
          cutLine(line, small)
            .map((run, index, runs) => {
              let text = points.slice(run.start - start, run.end - start).join('')
              if (index === 0) text = text.trimStart()
              if (index === runs.length - 1) text = text.trimEnd()
              return { text, small: run.small }
            })
            .filter((run) => run.text),
        )
        .filter((line) => line.length > 0),
    )
  }
  return annotated
}
