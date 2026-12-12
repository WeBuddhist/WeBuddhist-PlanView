import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { liturgyLines, translationFor, translationLanguagesOf } from './liturgy'
import {
  fetchAnnotations,
  fetchLiturgy,
  fetchOrderOfService,
  fetchRecitationSettings,
} from './liturgy-api'
import type { LivePosition } from './live-room'

/** How long the room may stay on a text the event does not list before the
 * page follows it there. Each move is sent once per edition, a fifth of a
 * second apart, and another edition of this text is not a new text. */
const UNLISTED_TEXT_MS = 1000

/**
 * The text the room is reciting, and the verse it is on.
 *
 * Follows the operator from one text to the next: the old one stays until
 * the new one has loaded. `read` opens the first text of the event before
 * the recitation has begun. The translation is the one `translationPick`
 * names, where the text has it (see `translationFor`).
 */
export function useLiturgy(
  eventId: string,
  reader: string,
  position: LivePosition | null,
  translationPick: string | null,
) {
  const setup = { staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: false } as const
  const service = useQuery({
    queryKey: ['recitationService', eventId],
    queryFn: () => fetchOrderOfService(eventId),
    ...setup,
  })
  const settings = useQuery({
    queryKey: ['recitationSettings', eventId],
    queryFn: () => fetchRecitationSettings(eventId),
    ...setup,
  })
  const setupSettled = !service.isPending && !settings.isPending

  const [textId, setTextId] = useState<string | null>(null)
  const listed = service.data?.find((item) => item.textId === textId)
  const text = useQuery({
    queryKey: ['liturgy', textId, reader, listed?.language ?? null, settings.data ?? null],
    queryFn: () => fetchLiturgy(textId!, reader, listed?.language ?? null, settings.data),
    enabled: !!textId && setupSettled,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: 1,
  })
  const liturgy = text.data

  const translationLanguages = useMemo(
    () => (liturgy ? translationLanguagesOf(liturgy) : []),
    [liturgy],
  )
  const translationLanguage = liturgy
    ? translationFor(translationLanguages, liturgy.language, reader, translationPick)
    : null
  const translationIds = useMemo(
    () =>
      translationLanguage
        ? (liturgy?.segments.flatMap((row) => row.translations?.[translationLanguage]?.id ?? []) ??
          [])
        : [],
    [liturgy, translationLanguage],
  )
  // Line breaks are a refinement: the translation shows as run-on text until
  // they come, and stays so if they do not.
  const translationBreaks = useQuery({
    queryKey: ['liturgyBreaks', liturgy?.text_id, translationLanguage],
    queryFn: () => fetchAnnotations([translationIds]),
    enabled: translationIds.length > 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const breaks = translationBreaks.data
  const { verses, verseBySegmentId } = useMemo(
    () =>
      liturgyLines(
        liturgy,
        translationLanguage
          ? { language: translationLanguage, annotations: breaks ?? new Map() }
          : null,
      ),
    [liturgy, translationLanguage, breaks],
  )
  const matched = position ? verseBySegmentId.get(position.segmentId) : undefined

  // The last verse found in this text: a segment it does not have leaves the
  // reader where they were.
  const [held, setHeld] = useState<{ liturgy: typeof liturgy; verse: number } | null>(null)
  if (matched !== undefined && (held?.liturgy !== liturgy || held?.verse !== matched)) {
    setHeld({ liturgy, verse: matched })
  }
  const verse =
    !position ? null : (matched ?? (held && held.liturgy === liturgy ? held.verse : null))

  const roomText = position && matched === undefined ? position.textId : null
  const order = service.data
  useEffect(() => {
    if (!roomText || roomText === textId) return
    const follow = !order?.length || order.some((item) => item.textId === roomText)
    const timer = window.setTimeout(() => setTextId(roomText), follow ? 0 : UNLISTED_TEXT_MS)
    return () => window.clearTimeout(timer)
  }, [roomText, textId, order])

  const first = order?.[0]?.textId
  return {
    /** The event's texts, in the order they are recited. */
    order: order ?? [],
    /** The text shown, by the id the event lists it under: the recitation
     * endpoint may answer with another id for the same text. */
    textId,
    verseBySegmentId,
    liturgy,
    verses,
    /** The languages the text can be translated into. */
    translationLanguages,
    translationLanguage,
    /** The verse being recited; null while nothing is. */
    verse,
    loading: !!textId && !liturgy && !text.isError,
    failed: text.isError,
    retry: () => void text.refetch(),
    read: first && !textId ? () => setTextId(first) : undefined,
    /** Opens one of the event's texts; only while the room is on none, as
     * the page follows the room wherever it goes. */
    open: position ? undefined : (id: string) => setTextId(id),
  }
}
