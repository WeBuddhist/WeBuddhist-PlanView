import api from '@/lib/api'
import { isNotFound } from '@/services/library/client'
import { fetchLibraryRecitation } from '@/services/library/recitation'
import type { Liturgy } from './liturgy'

/** A stalled request for the event's setup must not hold the text back. */
const SETUP_TIMEOUT_MS = 5000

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

/**
 * A text, with its verses aligned across languages, read from the library.
 *
 * Asked for in its own language first — the edition the operator drives, so
 * its segment ids are the ones the room sends — then the event's, then the
 * reader's, since a text has no version in some languages.
 * Every language the event follows is asked for as a translation, with the
 * reader's and English: the operator may be clicking through any of them,
 * and these are what the reader can pick from. Not every language the app
 * speaks: each one is a whole edition to download. The library's
 * line breaks are not waited for here: they take several seconds of their own
 * (see `useLiturgy`).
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
      const text = await fetchLibraryRecitation(textId, {
        language,
        recitation: [language],
        translations: translations.filter((code) => code !== language),
      })
      return { ...text, language }
    } catch (error) {
      if (!isNotFound(error)) throw error
      notFound = error
    }
  }
  throw notFound
}
