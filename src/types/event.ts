import type { ImageSet } from './image'

/** Mirrors `EventDTO` from GET /api/v1/events/{event_id}. */

export interface EventMetadataItem {
  id: string
  name: string
  description?: string | null
  language: string
}

/** The space's tradition, as `GET /traditions` codes them (e.g. "pali"). */
export interface GroupTradition {
  id: string
  code: string
  /** Localized to the requested language, falling back to English. */
  name?: string | null
}

export interface LinkedResource {
  id: string
  name?: string | null
  image_url?: string | null
}

export interface EventLocation {
  id: string
  group_id: string
  name: string
  latitude?: number | null
  longitude?: number | null
}

export interface EventLink {
  id: string
  type: string
  url: string
  label?: string | null
  language: string
  display_order: number
}

export interface EventYoutube {
  id: string
  url: string
  label?: string | null
  language: string
  display_order: number
}

export type EventFormat = 'online' | 'offline' | 'hybrid'

export interface EventDetail {
  id: string
  plan_id?: string | null
  plan?: LinkedResource | null
  series_id?: string | null
  series?: LinkedResource | null
  group_id: string
  group_name?: string | null
  group_avatar_url?: string | null
  /** The space's sub-title; the in-app pane names the space by it. */
  group_sub_title?: string | null
  /** The tradition the space practises; the page words prayer vs blessing
   * requests from it. Older backends leave it out. */
  group_tradition?: GroupTradition | null
  location?: EventLocation | null
  start_date: string
  end_date: string
  timezone?: string | null
  start_time?: string | null
  end_time?: string | null
  is_one_day: boolean
  featured: boolean
  is_recurring?: boolean
  occurrence_date?: string | null
  event_format?: EventFormat
  /** Single item when `language` is passed, otherwise all translations. */
  metadata?: EventMetadataItem | EventMetadataItem[] | null
  youtube?: EventYoutube[]
  links?: EventLink[]
  image?: ImageSet | null
  image_url?: string | null
  participant_count?: number
  /** The space's chant collection linked to this event; the parittas people
   * can chant for the requests they tick. */
  group_recitation_collection_id?: string | null
  group_recitation_collection?: LinkedResource | null
}

/** Mirrors `EventSummaryDTO` from GET /api/v1/events: an event as list
 * screens show it, with its space's name and avatar. */
export type EventSummary = Pick<
  EventDetail,
  | 'id'
  | 'series_id'
  | 'series'
  | 'group_id'
  | 'group_name'
  | 'group_avatar_url'
  | 'location'
  | 'start_date'
  | 'end_date'
  | 'timezone'
  | 'start_time'
  | 'end_time'
  | 'is_one_day'
  | 'is_recurring'
  | 'occurrence_date'
  | 'event_format'
  | 'metadata'
  | 'image'
  | 'participant_count'
>

export interface EventSummariesResponse {
  events: EventSummary[]
  total: number
  skip: number
  limit: number
}
