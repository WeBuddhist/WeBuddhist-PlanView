import { libraryGet, libraryGetOrNull } from "./client.ts"
import type {
  LibraryAlignmentPair,
  LibraryEdition,
  LibraryPage,
  LibraryRecording,
  LibrarySegmentSpan,
  LibraryTextKin,
  SegmentLine,
} from "./types.ts"

/** Thin, unopinionated wrappers over the library's /v2 endpoints, as
 * webuddhist.com has them. */

export const fetchSegmentationSegments = (
  editionId: string,
  limit: number,
  offset: number,
) =>
  libraryGet<LibraryPage<LibrarySegmentSpan>>(
    `/v2/editions/${editionId}/segmentation/segments`,
    { limit, offset },
    "segmentation segments",
  )

/**
 * Edition content. `spanStart`/`spanEnd` fetch only that slice of the text —
 * without them the whole edition comes down.
 */
export const fetchEditionContent = (
  editionId: string,
  spanStart?: number,
  spanEnd?: number,
) =>
  libraryGet<string>(
    `/v2/editions/${editionId}/content`,
    spanStart === undefined || spanEnd === undefined
      ? undefined
      : { span_start: spanStart, span_end: spanEnd },
    "edition content",
  )

export const fetchEditionRecordings = async (
  editionId: string,
): Promise<LibraryRecording[]> => {
  const recordings = await libraryGetOrNull<LibraryRecording[]>(
    `/v2/editions/${editionId}/recordings`,
    undefined,
    "edition recordings",
  )
  return recordings ?? []
}

/** Same-origin URL the browser can hand straight to an `<audio>` element. */
export const recordingAudioUrl = (recordingId: string) =>
  `/library/v2/recordings/${recordingId}/audio`

/** A text, as far as alignments need it; null when the library has no such text. */
export const fetchTextById = (textId: string) =>
  libraryGetOrNull<LibraryTextKin>(`/v2/texts/${textId}`, undefined, "text")

export const fetchTextEditions = (textId: string) =>
  libraryGet<LibraryEdition[]>(
    `/v2/texts/${textId}/editions`,
    { edition_type: "critical" },
    "text editions",
  )

/** The pairs aligning one edition's segments to another's; null when the
 * library has not aligned them in this direction. */
export const fetchAlignmentPairs = (
  sourceEditionId: string,
  targetEditionId: string,
  limit: number,
  offset: number,
) =>
  libraryGetOrNull<LibraryPage<LibraryAlignmentPair>>(
    `/v2/editions/${sourceEditionId}/alignments/${targetEditionId}`,
    { limit, offset },
    "edition alignments",
  )

/** A segment's text; null when the library has no such segment. */
export const fetchSegmentContent = (segmentId: string) =>
  libraryGetOrNull<string>(
    `/v2/segments/${segmentId}/content`,
    undefined,
    "segment content",
  )

/** Which edition a segment belongs to; null when the library has no such segment. */
export const fetchSegmentDetail = (segmentId: string) =>
  libraryGetOrNull<{ edition_id?: string }>(
    `/v2/segments/${segmentId}`,
    undefined,
    "segment",
  )

/** Where an edition is printed in small script (yigchung). */
export const fetchYigchungSpans = async (
  editionId: string,
): Promise<SegmentLine[]> => {
  const marks = await libraryGet<{ span: SegmentLine }[]>(
    `/v2/editions/${editionId}/yigchungs`,
    undefined,
    "yigchungs",
  )
  return (marks ?? []).map((mark) => mark.span)
}
