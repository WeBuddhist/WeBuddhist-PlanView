import { libraryGet, libraryGetOrNull } from "./client.ts"
import type {
  LibraryPage,
  LibraryRecording,
  LibrarySegmentSpan,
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
