import { isAxiosError } from 'axios'
import api from '@/lib/api'
import { fetchAnnotatedLines, type AnnotatedLine } from '@/services/library/annotated-lines'
import { recitedSegment, type Liturgy, type LiturgyRow } from './liturgy'

/** A stalled request for the event's setup must not hold the text back. */
const SETUP_TIMEOUT_MS = 5000
/** Line breaks are a refinement: given up on rather than waited for. */
const ANNOTATION_TIMEOUT_MS = 6000

/** One text of the event's order of service. */
export interface ServiceText {
  textId: string
  title: string
  language: string | null
}

/** The event's texts, in the order they are recited. */
export async function fetchOrderOfService(eventId: string): Promise<ServiceText[]> {
  const { data } = await api.get<{
    texts?: {
      text_id: string
      title?: string | null
      language?: string | null
      display_order: number
    }[]
  }>(`/api/v1/events/${eventId}/recitation/texts`, { timeout: SETUP_TIMEOUT_MS })
  return [...(data.texts ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((item) => ({
      textId: item.text_id,
      title: item.title?.trim() ?? '',
      language: item.language ?? null,
    }))
}

/** The short names the organizer gave a text's sections, by section id. */
export async function fetchShortTitles(textId: string): Promise<Map<string, string>> {
  const { data } = await api.get<{
    short_titles?: { section_id?: string | null; title?: string | null }[]
  }>(`/api/v1/events/recitation/editions/${encodeURIComponent(textId)}/settings`, {
    timeout: SETUP_TIMEOUT_MS,
  })
  const titles = new Map<string, string>()
  for (const item of data?.short_titles ?? []) {
    const title = item.title?.trim()
    if (item.section_id && title) titles.set(item.section_id, title)
  }
  return titles
}

export interface RecitationSettings {
  followed_languages: string[]
  fallback_language?: string | null
}

const DEFAULT_SETTINGS: RecitationSettings = {
  followed_languages: ['bo', 'en', 'zh'],
  fallback_language: 'bo',
}

/** The languages the organizer set the event up in. */
export async function fetchRecitationSettings(eventId: string): Promise<RecitationSettings> {
  const { data } = await api.get<RecitationSettings>(
    `/api/v1/events/${eventId}/recitation/settings`,
    { timeout: SETUP_TIMEOUT_MS },
  )
  return data
}

/** The library's line breaks for these segments, by segment id; those it has
 * none for, or does not answer for in time, are left out. */
export async function fetchAnnotations(
  editions: string[][],
): Promise<Map<string, AnnotatedLine[]>> {
  let timer: number | undefined
  const deadline = new Promise<null>((resolve) => {
    timer = window.setTimeout(() => resolve(null), ANNOTATION_TIMEOUT_MS)
  })
  const found = await Promise.all(
    editions.map((ids) =>
      Promise.race([fetchAnnotatedLines(ids).catch(() => null), deadline]),
    ),
  )
  window.clearTimeout(timer)
  return new Map(found.flatMap((edition) => [...(edition ?? [])]))
}

/**
 * A text, with its verses aligned across languages and broken into lines.
 *
 * Asked for in its own language first — the edition the operator drives, so
 * its segment ids are the ones the room sends — then the event's, then the
 * reader's, since the endpoint answers 404 for a language the text lacks.
 * Every language the event follows is asked for as a translation, with the
 * reader's and English: the operator may be clicking through any of them,
 * and these are what the reader can pick from. Not every language the app
 * speaks: each one costs the backend seconds on a long text. Line breaks
 * come for the recited text only; the translation's follow once it is picked.
 */
export async function fetchLiturgy(
  textId: string,
  reader: string,
  textLanguage: string | null,
  settings: RecitationSettings = DEFAULT_SETTINGS,
): Promise<Liturgy> {
  const eventLanguage = settings.fallback_language || 'bo'
  const languages = [...new Set([textLanguage || eventLanguage, eventLanguage, reader, 'en'])]
  const translations = [
    ...new Set([
      ...(settings.followed_languages?.length
        ? settings.followed_languages
        : DEFAULT_SETTINGS.followed_languages),
      eventLanguage,
      reader,
      'en',
    ]),
  ]

  let notFound: unknown
  for (const language of languages) {
    try {
      const { data } = await api.post<{
        text_id: string
        title: string
        segments: LiturgyRow[]
      }>(`/api/v1/recitations/${encodeURIComponent(textId)}`, {
        language,
        recitation: [language],
        translations: translations.filter((code) => code !== language),
      })
      const text = { ...data, language }
      const annotations = await fetchAnnotations([
        text.segments.flatMap((row) => recitedSegment(row, language)?.id ?? []),
      ])
      return { ...text, annotations }
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error
      notFound = error
    }
  }
  throw notFound
}
