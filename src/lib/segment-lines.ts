import { useQuery } from '@tanstack/react-query'
import { fetchAnnotatedLines, type AnnotatedLine } from '@/services/library/annotated-lines'

/** The library's line breaks, by segment id. Not every segment has them. */
export type SegmentLines = ReadonlyMap<string, AnnotatedLine[]>

const NONE: SegmentLines = new Map()

/**
 * The library's lines for each of a passage's `rowCount` rows, null for a row
 * to leave as written. Only a passage with a row per segment can take them.
 */
export function segmentLineRows(
  segmentIds: string[] | null,
  rowCount: number,
  breaks: SegmentLines,
): (AnnotatedLine[] | null)[] {
  if (segmentIds?.length !== rowCount) return Array.from({ length: rowCount }, () => null)
  return segmentIds.map((id) => (breaks.get(id)?.length ? breaks.get(id)! : null))
}

/**
 * Where the library breaks these segments into lines. The plan's text runs a
 * verse's lines together, so it shows as written until these come.
 */
export function useSegmentLines(segmentIds: string[] | null): SegmentLines {
  const ids = segmentIds ?? []
  const { data } = useQuery({
    queryKey: ['segmentLines', ...ids],
    queryFn: () => fetchAnnotatedLines(ids),
    enabled: ids.length > 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: 2,
  })
  return data ?? NONE
}
