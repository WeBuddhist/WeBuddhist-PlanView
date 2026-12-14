import { fetchEditionContent } from './api.ts'
import { LibraryError, isNotFound, libraryGet, libraryGetOrNull } from './client.ts'
import { sliceByCodePoints } from './lines.ts'
import type { LibraryEdition, LibraryPage, LibrarySegmentSpan, LocalizedTitle } from './types.ts'

const PAGE = 500

/** One segment of a version of the text. */
export type RecitationSegment = { id: string; content: string }

/** One verse, in each language asked for that has it. */
export type RecitationRow = {
  recitation: Record<string, RecitationSegment>
  translations: Record<string, RecitationSegment>
  transliterations: Record<string, RecitationSegment>
  adaptations: Record<string, RecitationSegment>
}

export type RecitationRequest = {
  /** The language whose version sets the verses. */
  language: string
  recitation: string[]
  /** Languages to translate into; `'all'` for every version the library has
   * in a language other than `language`. */
  translations: string[] | 'all'
  transliterations?: string[]
  adaptations?: string[]
}

export type Recitation = {
  text_id: string
  title: string
  segments: RecitationRow[]
}

type LibraryText = {
  id: string
  language?: string | null
  title?: LocalizedTitle
  translations?: string[] | null
  translation_of?: string | null
  commentaries?: string[] | null
  commentary_of?: string | null
}

const fetchText = (id: string) =>
  libraryGetOrNull<LibraryText>(`/v2/texts/${id}`, undefined, 'text')

/** The text an id names: an edition's text, or the id itself. */
async function textIdOf(id: string): Promise<string> {
  const edition = await libraryGetOrNull<LibraryEdition>(`/v2/editions/${id}`, undefined, 'edition')
  return edition?.text_id ?? id
}

function titleOf(title: LocalizedTitle | undefined, language: string | null | undefined): string {
  if (typeof title === 'string') return title.trim()
  if (!title) return ''
  if (language && title[language]) return title[language]
  return Object.values(title).find((value) => value?.trim()) ?? ''
}

/** Texts by id, leaving out any the library cannot give. */
async function textsOf(ids: string[]): Promise<LibraryText[]> {
  const found = await Promise.all(ids.map((id) => fetchText(id).catch(() => null)))
  return found.filter((text): text is LibraryText => Boolean(text))
}

/** The other versions of a text named by `relatedId`: its translations, or
 * those of the text it translates. */
async function versionsThrough(relatedId: string, selfId: string): Promise<LibraryText[]> {
  const related = await fetchText(relatedId).catch(() => null)
  if (!related) return []
  if (related.translation_of) return versionsOfParent(related.translation_of, selfId)
  return (await textsOf(related.translations ?? [])).filter(({ id }) => id !== selfId)
}

async function versionsOfParent(parentId: string, selfId: string): Promise<LibraryText[]> {
  const parent = await fetchText(parentId).catch(() => null)
  return (await textsOf(parent?.translations ?? [])).filter(({ id }) => id !== selfId)
}

/**
 * The text's versions in other languages: its own translations; else, for a
 * translation, its siblings; else those of its first commentary.
 */
async function versionsOf(text: LibraryText): Promise<LibraryText[]> {
  const own = text.translations ?? []
  if (own.length) return (await textsOf(own)).filter(({ id }) => id !== text.id)
  if (text.translation_of) return versionsOfParent(text.translation_of, text.id)
  const commentary = text.commentaries?.[0]
  if (!text.commentary_of && commentary) return versionsThrough(commentary, text.id)
  return []
}

/** Every segment of the edition's segmentation; none when it has none. */
async function spansOf(editionId: string): Promise<LibrarySegmentSpan[]> {
  const spans: LibrarySegmentSpan[] = []
  for (;;) {
    try {
      const page = await libraryGet<LibraryPage<LibrarySegmentSpan>>(
        `/v2/editions/${editionId}/segmentation/segments`,
        { limit: PAGE, offset: spans.length },
        'segmentation segments',
      )
      spans.push(...page.items)
      if (!page.has_more || page.items.length === 0) return spans
    } catch (error) {
      if (isNotFound(error)) return spans
      throw error
    }
  }
}

/**
 * A version's segments, in order, from its first critical edition. An
 * edition not segmented yet is one segment, named by the edition.
 */
async function segmentsOf(textId: string): Promise<RecitationSegment[]> {
  const editions = await libraryGet<LibraryEdition[]>(
    `/v2/texts/${textId}/editions`,
    { edition_type: 'critical' },
    'text editions',
  )
  const edition = editions?.[0]
  if (!edition) return []
  const spans = await spansOf(edition.id)
  const content = (await fetchEditionContent(edition.id)) ?? ''
  if (spans.length === 0) return content ? [{ id: edition.id, content }] : []
  return spans.map((span) => ({
    id: span.id,
    content: (span.lines ?? [])
      .map(({ start, end }) => sliceByCodePoints(content, start, end))
      .join('\n'),
  }))
}

/**
 * A text read for reciting, straight from the library: its versions in the
 * languages asked for, lined up verse by verse - the nth segment of each is
 * the nth verse. As the backend's /recitations endpoint gives it.
 *
 * Fails with a 404 when the text has no version in `request.language`.
 */
export async function fetchLibraryRecitation(
  textOrEditionId: string,
  request: RecitationRequest,
): Promise<Recitation> {
  const textId = await textIdOf(textOrEditionId)
  const text = await fetchText(textId)
  if (!text) throw new LibraryError('text not found', 404)

  const candidates = [text, ...(await versionsOf(text))]
  const byLanguage = new Map<string, string>()
  for (const { id, language } of candidates) {
    if (language && !byLanguage.has(language)) byLanguage.set(language, id)
  }
  if (!byLanguage.has(request.language)) {
    throw new LibraryError(`no ${request.language} version`, 404)
  }

  const buckets = {
    recitation: request.recitation,
    translations:
      request.translations === 'all'
        ? [...byLanguage.keys()].filter((language) => language !== request.language)
        : request.translations,
    transliterations: request.transliterations ?? [],
    adaptations: request.adaptations ?? [],
  }
  const languages = [
    ...new Set([request.language, ...Object.values(buckets).flat()]),
  ].filter((language) => byLanguage.has(language))
  const segments = new Map(
    await Promise.all(
      languages.map(
        async (language) =>
          [language, await segmentsOf(byLanguage.get(language)!).catch(() => [])] as const,
      ),
    ),
  )

  const pick = (wanted: string[], index: number) =>
    Object.fromEntries(
      wanted.flatMap((language) => {
        const segment = segments.get(language)?.[index]
        return segment ? [[language, segment]] : []
      }),
    )
  return {
    text_id: text.id,
    title: titleOf(text.title, text.language),
    segments: (segments.get(request.language) ?? []).map((_, index) => ({
      recitation: pick(buckets.recitation, index),
      translations: pick(buckets.translations, index),
      transliterations: pick(buckets.transliterations, index),
      adaptations: pick(buckets.adaptations, index),
    })),
  }
}
