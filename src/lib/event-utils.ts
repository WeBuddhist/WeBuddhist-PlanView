import { format, parseISO } from 'date-fns'
import type { Locale } from 'date-fns/locale'
import { getImageUrl } from '@/types/image'
import type { EventDetail, EventMetadataItem, EventSummary } from '@/types/event'

// The backend returns language codes uppercase (e.g. "EN").
export const sameLang = (a: string | undefined, b: string) =>
  (a ?? '').toLowerCase() === b.toLowerCase()

/** The event's name and description in `language`, else English, else
 * whatever the event has — a title has to render. */
export function pickEventMetadata(
  metadata: EventDetail['metadata'],
  language: string,
): EventMetadataItem | undefined {
  if (!metadata) return undefined
  if (!Array.isArray(metadata)) return metadata
  return (
    metadata.find((m) => sameLang(m.language, language)) ??
    metadata.find((m) => sameLang(m.language, 'en')) ??
    metadata[0]
  )
}

type EventScheduleFields = Pick<
  EventDetail,
  | 'is_one_day'
  | 'occurrence_date'
  | 'start_date'
  | 'end_date'
  | 'start_time'
  | 'end_time'
  | 'timezone'
>

/**
 * When the event runs, worded for people. A one-day event is dated by this
 * occurrence's day (`occurrence_date`, for a recurring one); a longer event
 * by its first and last days. `time` is null when no start time is set.
 */
export function formatEventSchedule(
  event: EventScheduleFields,
  dateLocale?: Locale,
): { date: string; time: string | null } {
  const day = (iso: string) => format(parseISO(iso), 'PPP', { locale: dateLocale })
  const date = event.is_one_day
    ? day(event.occurrence_date ?? event.start_date)
    : `${day(event.start_date)} – ${day(event.end_date)}`
  const time = event.start_time
    ? [event.start_time, event.end_time].filter(Boolean).join(' – ') +
      (event.timezone ? ` (${event.timezone})` : '')
    : null
  return { date, time }
}

type EventLiveFields = Pick<
  EventDetail,
  'start_date' | 'end_date' | 'timezone' | 'start_time' | 'end_time'
>

/** "HH:mm" as minutes past midnight; null when unset or unreadable. */
function minutesOfDay(value: string | null | undefined): number | null {
  const [hour, minute] = (value ?? '').split(':').map(Number)
  if (!value || Number.isNaN(hour) || Number.isNaN(minute)) return null
  return hour * 60 + minute
}

/** Minutes past midnight at `now` on the event's clock. */
function minutesNowIn(timezone: string | null | undefined, now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone || undefined,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: 'hour' | 'minute') => Number(parts.find((p) => p.type === type)?.value)
  return part('hour') * 60 + part('minute')
}

/**
 * Whether the event is on at `now`: inside its days and, each day, inside
 * its hours (`start_time`–`end_time` on the event's own clock). The same rule
 * as the app's (`event_live_window.dart`).
 */
export function isEventLive(event: EventLiveFields, now: Date = new Date()): boolean {
  const at = now.getTime()
  if (at < Date.parse(event.start_date) || at > Date.parse(event.end_date)) return false

  const start = minutesOfDay(event.start_time)
  const end = minutesOfDay(event.end_time)
  if (start === null || end === null || start === end) return true
  const current = minutesNowIn(event.timezone, now)
  return start < end ? current >= start && current < end : current >= start || current < end
}

/** What a listed event's card shows. */
export interface EventCardView {
  title: string
  /** The language the title is actually in, for its font and `lang`. */
  titleLanguage: string
  /** The event page. It takes the viewer's language from the app, so the
   * link carries none of its own. */
  href: string
  /** The space hosting the event; null when the backend names none. */
  space: { name: string; avatarUrl: string | null } | null
  /** The event's image, else its series' artwork. */
  imageUrl: string | null
  date: string
  time: string | null
  /** On right now (see `isEventLive`). */
  isLive: boolean
}

export function toEventCard(
  event: EventSummary,
  language: string,
  { dateLocale, now = new Date() }: { dateLocale?: Locale; now?: Date } = {},
): EventCardView {
  const meta = pickEventMetadata(event.metadata, language)
  const spaceName = event.group_name?.trim()
  return {
    title: meta?.name ?? '',
    titleLanguage: (meta?.language ?? language).toLowerCase(),
    href: `/event/${event.id}`,
    space: spaceName
      ? { name: spaceName, avatarUrl: event.group_avatar_url || null }
      : null,
    // `image_url` on the event is a raw storage key; only the presigned
    // `image` set, or the series' presigned artwork, can be shown.
    imageUrl: getImageUrl(event.image, 'medium') ?? event.series?.image_url ?? null,
    ...formatEventSchedule(event, dateLocale),
    isLive: isEventLive(event, now),
  }
}
