import { fetchSegmentationSegments } from './api.ts'
import { isNotFound, libraryGet, libraryGetOrNull } from './client.ts'
import type {
  LibraryEdition,
  LibrarySegmentSpan,
  LibraryTransliterationEdition,
} from './types.ts'
import type {
  TextTransliterations,
  Transliteration,
} from '@/lib/transliterations'

const PAGE = 500

const NONE: TextTransliterations = { language: null, transliterations: [] }

/** The edition the id names: itself, or the text's first critical edition. */
async function rootEditionOf(id: string): Promise<LibraryEdition | null> {
  const edition = await libraryGetOrNull<LibraryEdition>(
    `/v2/editions/${id}`,
    undefined,
    'edition',
  )
  if (edition) return edition
  const critical = await libraryGetOrNull<LibraryEdition[]>(
    `/v2/texts/${id}/editions`,
    { edition_type: 'critical' },
    'text editions',
  )
  return critical?.[0] ?? null
}

/** Every segment of the edition; none for one not segmented yet. */
async function segmentsOf(editionId: string): Promise<LibrarySegmentSpan[]> {
  const segments: LibrarySegmentSpan[] = []
  for (;;) {
    try {
      const page = await fetchSegmentationSegments(editionId, PAGE, segments.length)
      segments.push(...page.items)
      if (!page.has_more || page.items.length === 0) return segments
    } catch (error) {
      if (isNotFound(error)) return segments
      throw error
    }
  }
}

/**
 * The transliteration's lines by the root segment they render: the two
 * editions' segments share a `reference`. A root segment it does not render is
 * left out, and so is any reference the root does not have.
 */
async function linesByRootSegment(
  editionId: string,
  root: LibrarySegmentSpan[],
): Promise<Record<string, string[]>> {
  const [segments, content] = await Promise.all([
    segmentsOf(editionId),
    libraryGet<string>(`/v2/editions/${editionId}/content`, undefined, 'edition content'),
  ])
  // The library counts code points, as a reader counts characters.
  const characters = Array.from(content ?? '')
  const byReference = new Map<string, string[]>()
  for (const { reference, lines } of segments) {
    const text = (lines ?? [])
      .map(({ start, end }) => characters.slice(start, end).join('').trim())
      .filter(Boolean)
    if (reference && text.length) byReference.set(reference, text)
  }
  const aligned: Record<string, string[]> = {}
  for (const { id, reference } of root) {
    const lines = reference ? byReference.get(reference) : undefined
    if (lines) aligned[id] = lines
  }
  return aligned
}

/**
 * The library's transliterations of a text, by its text or edition id, each
 * with its lines keyed by the ids of the segments they spell out, and the
 * text's own language. Most texts have none.
 */
export async function fetchLibraryTransliterations(
  textOrEditionId: string,
): Promise<TextTransliterations> {
  const root = await rootEditionOf(textOrEditionId)
  if (!root) return NONE
  const editions =
    (await libraryGetOrNull<LibraryTransliterationEdition[]>(
      `/v2/editions/${root.id}/transliterations`,
      undefined,
      'transliterations',
    )) ?? []
  if (editions.length === 0) return NONE

  const [text, rootSegments] = await Promise.all([
    libraryGetOrNull<{ language?: string | null }>(
      `/v2/texts/${root.text_id}`,
      undefined,
      'text',
    ),
    segmentsOf(root.id),
  ])
  const found = await Promise.all(
    editions.map(
      async (edition): Promise<Transliteration> => ({
        id: edition.id,
        script: edition.script,
        phonetics_for: edition.phonetics_for ?? null,
        source: edition.source ?? null,
        stale: Boolean(edition.transliteration_of?.stale),
        segments: await linesByRootSegment(edition.id, rootSegments),
      }),
    ),
  )
  return {
    language: text?.language ?? null,
    transliterations: found.filter(({ segments }) => Object.keys(segments).length > 0),
  }
}
