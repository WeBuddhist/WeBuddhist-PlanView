import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Calendar, CalendarDays, Check, Clock, ExternalLink, Loader2, MapPin, Play, Users } from 'lucide-react'
import api from '@/lib/api'
import { formatEventSchedule, pickEventMetadata, sameLang } from '@/lib/event-utils'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/atom/badge'
import { contentLanguageFontClass } from '@/components/ui/molecules/ContentLanguageSelect'
import { ErrorState } from '@/pages/plan-view/micro-components/Error'
import { track } from '@/lib/track'
import EventLiveVideo from './EventLiveVideo'
import StreamMenu, { type StreamMenuItem } from './StreamMenu'
import { LANG_QUERY_PARAM, parseAppLanguage, readLocalePick } from '@/i18n/locale-utils'
import { APP_LANGUAGES, APP_LANGUAGE_CODES } from '@/i18n'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useLocale } from '@/i18n/use-locale'
import { getImageUrl } from '@/types/image'
import type { EventDetail, EventYoutube } from '@/types/event'
import type { PrayerLanguage } from '@/types/prayer-request'
import PrayerRequests from './PrayerRequests'
import SpacePosts from './SpacePosts'
import RequestBar from './RequestBar'
import { BottomSheet } from '@/components/ui/atom/bottom-sheet'
import { useMediaQuery } from '@/lib/use-media-query'
import InAppPane from './InAppPane'
import parittaOffering from '@/assets/images/paritta-offering.webp'
import { SHOW_GET_APP, eventOpenUrl } from '@/lib/app-store'
import { ENABLE_REQUEST_CHANT } from '@/lib/feature-flags'
import UserMenu from './UserMenu'
import EventShareButton from './EventShareButton'
import { ShareFatIcon } from './ShareFatIcon'
import { useEventShare, type EventShare } from './use-event-share'
import ChantSheet from './ChantSheet'
import AttendanceSwitch from './live-text/AttendanceSwitch'
import LiveTextView from './live-text/LiveTextView'
import {
  ATTENDANCE_QUERY_PARAM,
  attendanceFor,
  attendanceOptions,
  type Attendance,
} from './live-text/attendance'
import type {
  PrayerRequest,
  PrayerRequestsResponse,
} from '@/types/prayer-request'
import type { InfiniteData } from '@tanstack/react-query'
import { fallbackMantra } from './floating-mantra'
import IdentityDialog from './IdentityDialog'
import { useAuth } from '@/auth/AuthContext'
import { useVisibleFrame } from './use-visible-frame'
import {
  RequestWordingProvider,
  useWordedT,
  wordingForTradition,
} from './request-wording'
import { defaultLanguageForTradition } from './default-language'

// Fetched without `language`: passing it makes the backend drop videos in
// other languages, which the live-video language picker needs. Metadata and
// links are localized client-side instead.
const fetchEventById = async (eventId: string): Promise<EventDetail> => {
  const { data } = await api.get<EventDetail>(`/api/v1/events/${eventId}`)
  return data
}

/** A phone with a download arrow on its screen (lucide has none). */
function PhoneDownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="M12 7v6m0 0-2.5-2.5M12 13l2.5-2.5" />
      <path d="M10.5 18.5h3" />
    </svg>
  )
}

function byLanguage<T extends { language: string; display_order: number }>(
  items: T[] | undefined,
  language: string,
): T[] {
  if (!items?.length) return []
  const matching = items.filter((i) => sameLang(i.language, language))
  return [...(matching.length ? matching : items)].sort(
    (a, b) => a.display_order - b.display_order,
  )
}

const markdownClassName =
  'text-[#3D3D3A] leading-relaxed [&_p:not(:last-child)]:mb-4 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:font-semibold [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[#ECECEC] [&_blockquote]:pl-4 [&_blockquote]:italic [&_pre]:mb-4 [&_pre]:overflow-x-auto [&_pre]:rounded-sm [&_pre]:bg-[#fbfbfb] [&_pre]:p-3 [&_code]:rounded-sm [&_code]:bg-[#fbfbfb] [&_code]:px-1 [&_hr]:my-4 [&_img]:rounded-lg'

const MarkdownDescription = lazy(() => import('./EventDescription'))

/**
 * The description, as Markdown once the renderer has arrived and as plain
 * text until then.
 *
 * The fallback is the same words in the same place, so nothing moves when
 * the renderer lands — only the headings and lists take their shape.
 */
function EventDescription({
  text,
  fontClass,
  lang,
}: {
  text: string
  fontClass: string
  lang?: string
}) {
  const className = `${markdownClassName} ${fontClass}`
  return (
    <Suspense
      fallback={
        <div lang={lang} className={className}>
          <p className="whitespace-pre-line">{text}</p>
        </div>
      }
    >
      <MarkdownDescription text={text} className={className} lang={lang} />
    </Suspense>
  )
}

/** Distinct video languages in display order, lowercased (backend sends "EN"). */
function videoLanguages(videos: EventYoutube[] | undefined): string[] {
  return [...new Set(
    [...(videos ?? [])]
      .sort((a, b) => a.display_order - b.display_order)
      .map((v) => v.language.toLowerCase()),
  )]
}

/**
 * The stream language shown without a pick: the space's default (Hindi in a
 * Theravada space, else English; see `defaultLanguageForTradition`), else
 * the first stream the event has. A viewer's own pick overrides it (see
 * `videoLanguage` in `EventView`), and otherwise the page follows the
 * stream, not the other way round (see `handleVideoLanguageChange`).
 */
function resolveVideoLanguage(
  languages: string[],
  preferred: string,
): string | undefined {
  return languages.includes(preferred) ? preferred : languages[0]
}

/**
 * Whether `event` is a press the browser counts as the viewer's own — the
 * only kind after which it lets a video play out loud.
 *
 * Not every touch: a finger fires `pointerdown` the moment it lands, scroll
 * or not, and unmuting on that stops the video on most phones, since the
 * browser has not yet decided it was a tap. A tap ends in `pointerup` (a
 * scroll ends in `pointercancel` instead), and then a `click`. Where the
 * browser can say for itself (`navigator.userActivation`), it is asked.
 */
function isUserActivation(event: Event): boolean {
  const activation = (navigator as { userActivation?: { isActive: boolean } }).userActivation
  if (activation) return activation.isActive
  switch (event.type) {
    case 'keydown':
      return (event as KeyboardEvent).key !== 'Escape'
    case 'pointerdown':
      return (event as PointerEvent).pointerType === 'mouse'
    case 'pointerup':
    case 'click':
      return true
    default:
      return false
  }
}

/** Prayer requests are translated into every site language; the backend reads
 * a code it has no translations for as English. */
function toPrayerLanguage(language: string | undefined): PrayerLanguage {
  return (language ?? '').trim().toUpperCase() || 'EN'
}

/** Each stream numbered within its own language, for a stream with no label
 * of its own. */
function labelledVideos(videos: EventYoutube[]) {
  const ordered = [...videos].sort((a, b) => a.display_order - b.display_order)
  const seen = new Map<string, number>()
  return ordered.map((video) => {
    const language = video.language.toLowerCase()
    const index = (seen.get(language) ?? 0) + 1
    seen.set(language, index)
    return { video, language, index }
  })
}

/**
 * The live player and the bar under it: the globe menu ("🌐 English ▾") on
 * the left, on a phone "Detail" in the middle, and "Download app" on the
 * right.
 *
 * On a phone the two are pinned to the top of the shell with the tabs under
 * them, so the ceremony keeps playing while the requests scroll below.
 */
function LiveVideo({
  eventId,
  videos,
  selectedLanguage,
  defaultLanguage: spaceLanguage,
  pageLanguage,
  onLanguageChange,
  soundOn,
  onSoundRefused,
  onUserMuted,
  fallback,
  onDetails,
  detailsOpen,
  share,
}: {
  /** The wide screen's Share button, beside "Download app". */
  share: EventShare
  eventId: string
  videos: EventYoutube[]
  /** "Detail": open the event's details, or go back to the requests. */
  onDetails: () => void
  detailsOpen: boolean
  /** Shown in place of the player while no language has a stream. */
  fallback?: ReactNode
  selectedLanguage: string | undefined
  /** The stream to open on without a pick: the space's default language. */
  defaultLanguage: string
  /** What the menu shows when the event has no stream to start on. */
  pageLanguage: string
  onLanguageChange: (language: string) => void
  /** The viewer has joined, so the stream plays out loud. */
  soundOn: boolean
  /** The browser stopped the video rather than let it play out loud. */
  onSoundRefused: () => void
  /** The viewer muted the stream after the page had turned it up. */
  onUserMuted: () => void
}) {
  const { t } = useTranslation()

  const languages = videoLanguages(videos)
  const defaultLanguage = resolveVideoLanguage(languages, spaceLanguage)
  const [selectedVideoId, setSelectedVideoId] = useState<string>()

  // Any listed language can be picked, stream or not: the page below follows
  // the pick. Without a pick (or a pick outside the list) the default is the
  // stream-based one.
  const language =
    (selectedLanguage &&
    (APP_LANGUAGE_CODES.includes(selectedLanguage) ||
      languages.includes(selectedLanguage))
      ? selectedLanguage
      : defaultLanguage) ?? pageLanguage
  const entries = labelledVideos(videos)
  // The viewer's own pick stands; otherwise the first stream in the language.
  // A language with no stream of its own still plays one: the stream already
  // on, so picking it does not cut the ceremony off, else the default one
  // (the space's language, else the first). The fallback shows only when the event has no
  // stream at all.
  const current =
    entries.find(
      (e) => e.video.id === selectedVideoId && e.language === language,
    ) ??
    entries.find((e) => e.language === language) ??
    entries.find((e) => e.video.id === selectedVideoId) ??
    entries.find((e) => e.language === defaultLanguage)

  // One entry per language, not one per stream: a language with more than
  // one stream behind it is still a single choice here, its first stream by
  // display order. Every language Studio offers for a stream is listed,
  // stream or not: the ones with a video (marked live) first, in the event's
  // order, then the rest in the platform's order.
  const menuItems: StreamMenuItem[] = (() => {
    const live = [...new Set(entries.map((e) => e.language))]
    return [
      ...live.map((code) => ({ language: code, live: true })),
      ...APP_LANGUAGES.filter(({ code }) => !live.includes(code)).map(({ code }) => ({
        language: code,
        live: false,
      })),
    ]
  })()

  /** Play the language's first stream, and take the page's language with it.
   * A language with no stream keeps the one that is playing. */
  const pickStream = (lng: string) => {
    if (lng !== language) {
      track('stream_language_change', {
        wb_event_id: eventId,
        stream_language: lng,
        previous_language: language,
      })
    }
    setSelectedVideoId(
      entries.find((e) => e.language === lng)?.video.id ?? current?.video.id,
    )
    onLanguageChange(lng)
  }

  return (
    <div className="flex flex-col lg:gap-3">
      {current ? (
        <EventLiveVideo
          key={current.video.id}
          url={current.video.url}
          eventId={eventId}
          language={current.language}
          autoPlay
          soundOn={soundOn}
          onSoundRefused={onSoundRefused}
          onUserMuted={onUserMuted}
        />
      ) : (
        fallback
      )}

      {/* The design's bar under the player: the language menu on the left,
          on a phone "Detail" in the middle and "Download app" on the
          right. On a phone it is a white strip across the screen; from `lg`
          up, a plain row under the rounded player with "Download app" and
          "Share" at its right, where the details are already on screen. */}
      <div className="flex h-12 items-center gap-2 border-b border-[#ECECEC] bg-white px-3 lg:h-auto lg:gap-3 lg:border-0 lg:bg-transparent lg:px-0">
        <StreamMenu
          items={menuItems}
          value={language}
          onPick={pickStream}
        />
        <div className="flex min-w-0 flex-1 justify-center lg:hidden">
          <button
            type="button"
            onClick={onDetails}
            aria-pressed={detailsOpen}
            style={detailsOpen ? { color: '#87152b' } : undefined}
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-1 text-sm transition-colors lg:hidden',
              detailsOpen ? 'font-semibold' : 'text-[#222222] hover:text-[#6b6560]',
            )}
          >
            <CalendarDays className="size-5" strokeWidth={1.5} aria-hidden="true" />
            {t('eventView.detail')}
          </button>
        </div>
        <div className="flex min-w-0 shrink-0 items-center gap-2 lg:flex-1 lg:justify-end">
          {/* This event's app link: it opens the app on this event when it
              is installed and sends the visitor to their store when it is
              not. A new tab, so the ceremony keeps playing here. */}
          {SHOW_GET_APP && (
            <a
              href={eventOpenUrl(eventId)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('download_app_click', { wb_event_id: eventId })}
              className="flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-[#a9683f] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#95592f] active:translate-y-px"
            >
              <PhoneDownloadIcon className="size-5 shrink-0" />
              <span className="truncate">{t('eventView.downloadApp')}</span>
            </a>
          )}
          {/* Wide screens only: a phone shares from its tab. */}
          <button
            type="button"
            onClick={share.share}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#d9d4cf] bg-white px-3.5 text-sm font-medium text-[#222222] transition-colors hover:bg-[#f3f1ee] active:translate-y-px max-lg:hidden"
          >
            {share.copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <ShareFatIcon className="size-4" />
            )}
            {share.copied ? t('eventView.linkCopied') : t('eventView.share')}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * "Chant for N requests", the way out of a set of ticked requests.
 *
 * Rendered in two places, because the foot of the requests differs by
 * breakpoint: on a phone the requests fill the shell and the bar belongs in
 * the shell's bottom stack, above the nav; on a wide screen the requests are
 * a column of their own beside the event, and a bar across the whole shell
 * would be a control sitting under the event it has nothing to do with.
 */
function ChantButton({
  count,
  onClick,
}: {
  count: number
  onClick: () => void
}) {
  // Worded by the space's tradition: a paritta space chants, everywhere
  // else prays. Rendered inside the provider, so the context is in reach.
  const t = useWordedT()
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-auto flex w-full max-w-[420px] items-center justify-center gap-2 rounded-full bg-[#a9683f] px-6 py-3.5 text-[17px] font-semibold text-white transition-colors hover:bg-[#95592f] active:translate-y-px"
    >
      <Play className="size-5 fill-current" strokeWidth={0} />
      {t('prayerRequests.chantForRequests', { count })}
    </button>
  )
}

const EventView = () => {
  const { t, i18n } = useTranslation()
  const { eventId } = useParams<{ eventId: string }>()
  const [params, setParams] = useSearchParams()
  /**
   * The language this page is read in: what the event's own text is asked
   * for, and what the requests are translated into.
   *
   * A link's `?lang=` wins — a shared link shows what it was shared as. With
   * none, the viewer's last pick stands: i18next's detector already stores
   * it under `webuddhist-lang-pick` (see `src/i18n/index.ts`, `caches:
   * ['localStorage']`) and has read it back into `i18n.language` by the time
   * this renders, so the globes' choice survives closing the tab without a
   * second copy of it kept here. With neither, the space's own default
   * (see `defaultLanguageForTradition`), set once the event has loaded.
   */
  const language =
    parseAppLanguage(params.get(LANG_QUERY_PARAM)) ??
    parseAppLanguage(i18n.language) ??
    'en'
  const dateLocale = useDateLocale()
  const { setLocale } = useLocale()
  // The page language and the stream picker are one choice. A viewer with a
  // language of their own — a pick kept from an earlier visit, or a link's
  // `?lang=` — finds the picker already on it, so a language changed once is
  // still the one selected next time. A first visit has neither and leaves
  // it unset: the picker opens on the space's default, else the first stream.
  const [videoLanguage, setVideoLanguage] = useState<string | undefined>(() =>
    parseAppLanguage(params.get(LANG_QUERY_PARAM)) || readLocalePick()
      ? language
      : undefined,
  )
  // A change made elsewhere (a `?lang=` link followed in place) moves the
  // picker too.
  const previousLanguage = useRef(language)
  useEffect(() => {
    if (previousLanguage.current === language) return
    previousLanguage.current = language
    setVideoLanguage(language)
  }, [language])
  // Narrow screens pin the live player to the top and show one pane under
  // it at a time, switched from the tabs below the player; from `lg` up
  // every pane is on screen and this is ignored. The requests are the base
  // page and open first — the ceremony plays above them whichever tab is
  // open, so no tab has to be "the stream".
  //
  // The pane is in the URL (`?tab=details`) so the phone's back button steps
  // from the details to the requests instead of leaving the event; on the
  // requests it behaves as usual. Older links (`?tab=paritta`, or none,
  // which used to open on the stream) land on the requests.
  /** The event's details, in a drawer on a phone (on the page from `lg` up). */
  const [detailsOpen, setDetailsOpen] = useState(false)
  /** The request drawer, opened from the bar under the player. */
  const [composerOpen, setComposerOpen] = useState(false)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  /** In person on a phone: the requests, in a drawer over the live text. */
  const [requestsOpen, setRequestsOpen] = useState(false)
  /** In person on a wide screen, the live text's request button writes here. */
  const requestsAside = useRef<HTMLElement>(null)
  // State, not a ref: the drawers need the shell element to render into.
  const [shell, setShell] = useState<HTMLElement | null>(null)

  /**
   * Requests ticked for a chant (sample.md 2 and 6).
   *
   * Held here rather than in PrayerRequests because the "Chant for N
   * requests" bar belongs in the shell's flow, at its foot. Positioned
   * inside the requests panel it landed against whichever ancestor happened
   * to be positioned — the sticky aside on a wide screen, the panel itself
   * on a phone — so it was clipped or pushed off-screen entirely.
   */
  const [chantSelection, setChantSelection] = useState<Map<string, PrayerRequest>>(
    new Map(),
  )
  /** "Select a Paritta" is open over the page. */
  const [chantOpen, setChantOpen] = useState(false)

  /**
   * The viewer has pressed something on the page, so the stream may play out
   * loud. There is no join screen: the first tap or key press anywhere is
   * the gesture the browser wants before it allows sound. Starts false on
   * every visit, since a reload does not inherit the permission.
   */
  const [joined, setJoined] = useState(false)
  /**
   * The browser stopped the video rather than let it play out loud, even
   * after a press (some in-app browsers allow sound only for a tap inside
   * the player). The player went back to muted, and the page stops asking:
   * the player's own unmute button is the way to sound there.
   */
  const [soundRefused, setSoundRefused] = useState(false)
  /**
   * The viewer muted the stream after the page turned it up. The page turns
   * the sound on once per visit, so from here it never unmutes again — not
   * on another tap, and not when a new stream or language mounts a fresh
   * player. Kept in memory only: a reload turns the sound on again.
   */
  const [userMuted, setUserMuted] = useState(false)
  const joinTracked = useRef(false)
  const scrollTried = useRef(false)
  const joinedByScroll = useRef(false)
  /** A refusal after a scroll is no verdict on a real tap: step back to
   * waiting for one. Only a refusal after a press ends the asking. */
  const handleSoundRefused = () => {
    if (joinedByScroll.current) {
      joinedByScroll.current = false
      setJoined(false)
      return
    }
    setSoundRefused(true)
  }

  const { hasIdentity } = useAuth()
  const queryClient = useQueryClient()

  /**
   * The words that float up on a Sādhu, the same ones the request cards
   * use: the event's own mantra, else the built-in one for the UI language.
   *
   * Read from the cache the requests list already filled rather than
   * fetched again — that query is keyed by viewer, which only the list
   * knows. Called while the chant screen is rendering, by which point the
   * list has long since loaded; a plain read, so it needs no memo.
   */
  const resolveMantraText = () => {
    const cached = queryClient.getQueriesData<InfiniteData<PrayerRequestsResponse>>(
      { queryKey: ['eventPrayerRequests', eventId] },
    )
    const mantra = cached
      .map(([, value]) => value?.pages?.[0]?.mantra)
      .find((entry) => entry?.pronunciation?.trim() || entry?.mantra?.trim())
    return (
      mantra?.pronunciation?.trim() ||
      mantra?.mantra?.trim() ||
      fallbackMantra(i18n.language)
    )
  }
  /**
   * Phone only: the request bar and Share slide away under the language bar
   * as the prayers scroll up, and come back on the way down. Scroll events
   * do not bubble, so the pane listens in the capture phase and reads
   * whichever list inside it is scrolling. Changes are ignored while the bar
   * is still moving, since resizing the list can itself nudge its scroll.
   */
  const [barHidden, setBarHidden] = useState(false)
  const lastScrollTop = useRef(0)
  const barLockedUntil = useRef(0)
  const handlePaneScroll = (event: React.UIEvent<HTMLElement>) => {
    const top = (event.target as HTMLElement).scrollTop
    if (Date.now() < barLockedUntil.current) {
      lastScrollTop.current = top
      return
    }
    const delta = top - lastScrollTop.current
    let next = barHidden
    if (top <= 0) next = false
    else if (delta > 8) next = true
    else if (delta < -8) next = false
    else return
    lastScrollTop.current = top
    if (next !== barHidden) {
      barLockedUntil.current = Date.now() + 350
      setBarHidden(next)
    }
  }
  const [identityOpen, setIdentityOpen] = useState(false)
  const afterIdentity = useRef<(() => void) | null>(null)
  const requireIdentity = (then: () => void) => {
    afterIdentity.current = then
    setIdentityOpen(true)
  }
  const toggleChantSelection = (request: PrayerRequest) =>
    setChantSelection((current) => {
      const next = new Map(current)
      if (!next.delete(request.id)) next.set(request.id, request)
      return next
    })

  const openChant = () => {
    track('chant_sheet_open', {
      wb_event_id: eventId,
      requests: chantSelection.size,
    })
    setChantOpen(true)
  }

  /** Leaving the chant flow drops the ticks, so the page is back to rest. */
  const closeChant = () => {
    setChantOpen(false)
    setChantSelection(new Map())
  }

  // Pinned to the whole frame and never moved, so it measures the frame
  // rather than the shell that follows the measurement.
  const frameRef = useRef<HTMLDivElement>(null)
  const visible = useVisibleFrame(frameRef)

  /**
   * Picking a stream language switches the whole page into it, so the viewer
   * reads the event — and posts prayer requests — in the language they are
   * listening in. Only an explicit pick syncs: the stream the page opens on
   * already prefers the interface language, and falling back to English
   * there must not drag the interface along with it.
   *
   * A stream language the platform does not serve leaves the interface where
   * it is, since there is nothing to switch it to.
   */
  const handleVideoLanguageChange = (streamLanguage: string) => {
    setVideoLanguage(streamLanguage)
    const uiLanguage = parseAppLanguage(streamLanguage)
    if (uiLanguage) setLocale(uiLanguage)
  }

  const { data, isLoading, error } = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => fetchEventById(eventId!),
    enabled: !!eventId,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const spaceLanguage = defaultLanguageForTradition(data?.group_tradition?.code)
  // A first visit (no `?lang=`, no earlier pick) opens in the space's
  // language rather than the detector's Hindi. Not kept as a pick, so it
  // follows the space on the next event. The stream picker stays unset, so
  // it is not mistaken for a pick either (see `previousLanguage`).
  useEffect(() => {
    if (!data || parseAppLanguage(params.get(LANG_QUERY_PARAM)) || readLocalePick()) return
    if (parseAppLanguage(i18n.language) === spaceLanguage) return
    previousLanguage.current = spaceLanguage
    void i18n.changeLanguage(spaceLanguage)
  }, [data, params, i18n, spaceLanguage])

  // Online, the stream; in person, the text being recited. The choice is in
  // the URL, so a reload keeps it and a QR code in the hall can set it.
  const attendances = data ? attendanceOptions(data) : []
  const attendance = data ? attendanceFor(data, params.get(ATTENDANCE_QUERY_PARAM)) : null
  const inPerson = attendance === 'in-person'
  const handleAttendanceChange = (next: Attendance) => {
    track('attendance_change', { wb_event_id: eventId, attendance: next })
    setRequestsOpen(false)
    setDetailsOpen(false)
    setParams(
      (current) => {
        const changed = new URLSearchParams(current)
        changed.set(ATTENDANCE_QUERY_PARAM, next)
        return changed
      },
      { replace: true },
    )
  }
  const attendanceSwitch =
    attendance && attendances.length > 1 ? (
      <AttendanceSwitch
        options={attendances}
        value={attendance}
        onChange={handleAttendanceChange}
      />
    ) : null

  // The first tap or key press anywhere turns the stream's sound on. Not a
  // scroll: the browser does not count one as a press, and unmuting on it
  // makes the browser stop the video instead (see `isUserActivation`). A tap
  // inside the YouTube frame never reaches the page, but it moves focus into
  // the frame, which shows up as the window losing focus to an iframe.
  useEffect(() => {
    if (joined || inPerson || !data?.youtube?.length) return
    const join = () => {
      setJoined(true)
      if (!joinTracked.current) {
        joinTracked.current = true
        track('event_join', { wb_event_id: data.id })
      }
    }
    const onPress = (event: Event) => {
      if (isUserActivation(event)) join()
    }
    // Scrolling the prayers also tries to turn the sound on, but only when the
    // browser will allow it. A scroll is never a press to the browser, so
    // unmuting on one is allowed only if the page was already pressed
    // (`navigator.userActivation.hasBeenActive`). Without that, phones
    // answer the unmute by pausing the stream, so the scroll leaves it alone
    // and the first real tap turns the sound on. A browser without the API
    // (Safari before 16.4) is never asked on a scroll. Tried once, so a
    // refusing browser is not asked again on every scroll.
    const onScroll = () => {
      if (scrollTried.current) return
      if (!navigator.userActivation?.hasBeenActive) return
      scrollTried.current = true
      joinedByScroll.current = true
      join()
    }
    const onBlur = () => {
      setTimeout(() => {
        if (document.activeElement?.tagName === 'IFRAME') join()
      }, 0)
    }
    // Not `once`: a press that does not count (a scroll's first touch) must
    // leave the listener for the tap that follows. Joining removes them all.
    const presses = ['pointerdown', 'pointerup', 'click', 'keydown'] as const
    // Scroll events do not bubble, so they are caught on the way down.
    const scrolls = ['scroll', 'wheel'] as const
    for (const type of presses) window.addEventListener(type, onPress, { capture: true })
    for (const type of scrolls) {
      window.addEventListener(type, onScroll, { capture: true, passive: true })
    }
    window.addEventListener('blur', onBlur)
    return () => {
      for (const type of presses) window.removeEventListener(type, onPress, { capture: true })
      for (const type of scrolls) window.removeEventListener(type, onScroll, { capture: true })
      window.removeEventListener('blur', onBlur)
    }
  }, [joined, inPerson, data])

  /**
   * The event has a chant collection, so requests can be ticked and chanted
   * for. Without one there is nothing to play, so the ticks, the bar and the
   * picker are all withheld instead of leading to an empty screen.
   */
  const canChant = ENABLE_REQUEST_CHANT && Boolean(data?.group_recitation_collection_id)

  // The event's own content — title, description, prayer requests — follows
  // the interface language, which a stream pick also moves: someone
  // switching to the Tibetan stream reads the page in Tibetan too.
  const contentLanguage = language
  const prayerLanguage = toPrayerLanguage(contentLanguage)

  const meta = data ? pickEventMetadata(data.metadata, contentLanguage) : undefined
  // The font and the `lang` attribute follow the text that is actually shown:
  // a Tibetan stream whose metadata exists only in English must not be set in
  // the Tibetan face.
  const metaLang = (meta?.language ?? contentLanguage).toLowerCase()
  const fontClass = contentLanguageFontClass(metaLang)
  // `image_url` is a raw storage key, so only the presigned `image` set is usable.
  const imageSrc = getImageUrl(data?.image, 'original')
  const links = byLanguage(data?.links, language)

  // The phone's Share tab and the wide screen's floating button share
  // through one controller.
  const shareController = useEventShare(data?.id, meta?.name)

  const schedule = data ? formatEventSchedule(data, dateLocale) : undefined
  const dateRange = schedule?.date ?? ''
  const timeRange = schedule?.time

  /** The event's details: one body, shown on the page or in the phone's drawer. */
  const detailsBody = data ? (
    <>
    <div className="flex flex-col gap-3">
      {/* The viewer's avatar is in the request drawer on a phone; from `lg`
          up it is in the shell's top right. */}
      <h1
        lang={metaLang}
        className={`min-w-0 text-2xl font-semibold text-[#3D3D3A] ${fontClass}`}
      >
        {meta?.name}
      </h1>

      {meta?.description && (
        <EventDescription
          text={meta.description}
          fontClass={fontClass}
          lang={metaLang}
        />
      )}

      {data.is_recurring && (
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{t('eventView.recurring')}</Badge>
        </div>
      )}

      <ul className="flex flex-col gap-2 text-sm text-[#3D3D3A]">
        <li className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span>{dateRange}</span>
        </li>
        {timeRange && (
          <li className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span>{timeRange}</span>
          </li>
        )}
        {data.location?.name && (
          <li className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            {data.location.latitude != null && data.location.longitude != null ? (
              <a
                href={`https://www.google.com/maps?q=${data.location.latitude},${data.location.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {data.location.name}
              </a>
            ) : (
              <span>{data.location.name}</span>
            )}
          </li>
        )}
        {!!data.participant_count && (
          <li className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>
              {t('eventView.participants', { count: data.participant_count })}
            </span>
          </li>
        )}
      </ul>
    </div>

    {links.length > 0 && (
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-medium text-[#3D3D3A]">
          {t('eventView.links')}
        </h2>
        {links.map((link) => (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm underline underline-offset-4 break-all"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            {link.label ?? link.url}
          </a>
        ))}
      </div>
    )}

    {/* The space's own posts, under the event itself. */}
    <SpacePosts groupId={data.group_id} groupName={data.group_name} />
    </>
  ) : null

  const requestsPanel = data ? (
    <PrayerRequests
      eventId={data.id}
      language={prayerLanguage}
      selectedIds={new Set(chantSelection.keys())}
      onToggleSelected={toggleChantSelection}
      selectable={canChant}
      composerOpen={composerOpen}
      onComposerOpenChange={setComposerOpen}
      sheetContainer={shell}
    />
  ) : null

  return (
    <>
      {/* Measures where the viewer's screen falls inside the frame. Fixed to
          the frame, never moved, invisible and untouchable. */}
      <div
        ref={frameRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
      />

      {/**
       * An app shell, not a page that grows: exactly the height it is given,
       * with the content scrolling inside it, so the tab bar is its bottom
       * row rather than something pinned to a page of unknown length.
       *
       * `100dvh` is that height — the frame's, embedded, or the window's
       * standing alone. Where the host gives the frame a flat height taller
       * than the screen, though, `100dvh` is taller than the screen too, and
       * the bottom row is below the fold with no way to scroll to it: the
       * host page scrolls, not this one. `useVisibleFrame` reports which
       * slice of the frame is really on screen, and the shell takes exactly
       * that, following it as the host scrolls. The frame's own box clips the
       * result, so the app slides away with the frame at either end.
       */}
      <main
        ref={setShell}
        style={visible ? { top: visible.top, height: visible.height } : undefined}
        className="fixed inset-x-0 top-0 max-w-[720px] lg:max-w-[1120px] mx-auto flex h-[100dvh] flex-col overflow-hidden bg-background"
      >
        <RequestWordingProvider
          value={wordingForTradition(data?.group_tradition?.code)}
        >
          {/* The viewer's avatar, from `lg` up, pinned to the page's own top
              right corner (the shell is `fixed`, so this is its corner) and
              kept there as the content scrolls. On a phone the player owns
              the top of the screen, so the avatar rides the bar under it
              (see LiveVideo). */}
          {data && (
            <UserMenu
              className={cn(
                'z-30 max-lg:hidden',
                // A paritta space has the banner over its requests, which
                // carries the avatar instead.
                wordingForTradition(data.group_tradition?.code) === 'paritta' && 'hidden',
              )}
            />
          )}
          {/* From `lg` up, the one scrolling region: `min-h-0` so it yields
              to the bar below instead of pushing it off the shell. `pt-10`
              stands in for the header, which draws nothing: as a row of the
              shell it held 40px of empty screen open for the whole visit,
              where as padding the same gap scrolls away with the content.

              On a phone it does not scroll itself: it is a column holding
              the pinned player and tabs, and the open tab's pane under them
              is what scrolls. */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:block lg:overflow-y-auto lg:pb-6 lg:pt-10">
            {isLoading && (
              // A spinner alone, centred on the page, rather than a line of
              // text at its top: the page is still deciding what it is, so
              // nothing has earned a place in the flow yet.
              <div
                role="status"
                aria-label={t('eventView.loading')}
                className="flex h-full min-h-[50vh] items-center justify-center"
              >
                <Loader2
                  className="size-8 animate-spin text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            )}

            {error && (
              <div className="px-4 py-8">
                <ErrorState error={error as Error} />
              </div>
            )}

            {data && (
            /* Desktop: the player and the details left, the requests in a
               sticky sidebar on the right.
               Mobile: one column — the player and the tabs pinned at the
               top (`order-1`, `order-2`), and under them the open tab's
               pane (`order-3`), the only part that scrolls. The DOM order
               serves the desktop grid; `order` rearranges it for the phone. */
            <div className="flex min-h-0 flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8 lg:px-4">
              {/* The left column from `lg` up. On a phone it is `contents`,
                  so its two parts join the column above on their own: the
                  player pinned at the top, the details as a tab's pane. */}
              <section className="contents lg:flex lg:flex-col lg:gap-6">
                {inPerson ? (
                  // The text being recited takes the stream's place, with
                  // the requests in the column beside it or, on a phone, a
                  // tab away.
                  <div className="flex min-h-0 flex-1 max-lg:order-1 lg:h-[calc(100dvh-5rem)] lg:flex-none">
                    <LiveTextView
                      key={data.id}
                      eventId={data.id}
                      spaceName={data.group_sub_title || data.group_name || meta?.name || ''}
                      spaceLogo={data.group_avatar_url ?? null}
                      language={language}
                      onLanguageChange={handleVideoLanguageChange}
                      switcher={attendanceSwitch}
                      onRequest={
                        isDesktop
                          ? () => requestsAside.current?.querySelector('textarea')?.focus()
                          : () => setRequestsOpen(true)
                      }
                      onShare={shareController.share}
                      shared={shareController.copied}
                      onOpenDetails={() => setDetailsOpen(true)}
                      container={shell}
                    />
                  </div>
                ) : (
                  <>
                    {/* The live video, which appears here and nowhere else; the
                        event image is the fallback. On a phone it runs to the
                        screen's top, left and right edges. */}
                    <div className="shrink-0 max-lg:order-1">
                      {attendanceSwitch && (
                        <div className="flex justify-center bg-white px-3 py-1.5 lg:justify-start lg:px-0 lg:pb-3 lg:pt-0">
                          {attendanceSwitch}
                        </div>
                      )}
                      <LiveVideo
                        eventId={data.id}
                        videos={data.youtube ?? []}
                        selectedLanguage={videoLanguage}
                        defaultLanguage={spaceLanguage}
                        pageLanguage={language}
                        onLanguageChange={handleVideoLanguageChange}
                        soundOn={joined && !soundRefused && !userMuted}
                        onSoundRefused={handleSoundRefused}
                        onUserMuted={() => setUserMuted(true)}
                        share={shareController}
                        detailsOpen={detailsOpen}
                        onDetails={() => setDetailsOpen((open) => !open)}
                        fallback={
                          imageSrc ? (
                            <div className="w-full h-48 md:h-72 overflow-hidden lg:rounded-lg">
                              <img
                                src={imageSrc}
                                alt={meta?.name ?? ''}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : null
                        }
                      />
                    </div>

                    {/* "Event details": on the page from `lg` up. On a phone they
                        open in a drawer from the bar under the player. */}
                    {isDesktop && (
                      <div className="flex flex-col gap-6">{detailsBody}</div>
                    )}
                  </>
                )}
              </section>

              {/* On a phone, under the player: the way into the request
                  drawer, and Share. In person they are in the drawer. */}
              {!inPerson && (
                <div
                  aria-hidden={barHidden || undefined}
                  inert={barHidden || undefined}
                  className={cn(
                    'grid shrink-0 transition-[grid-template-rows,opacity] duration-300 ease-out max-lg:order-2 lg:hidden',
                    barHidden ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100',
                  )}
                >
                  <div className="min-h-0 overflow-hidden">
                    <RequestBar
                      onOpen={() => setComposerOpen(true)}
                      onShare={shareController.share}
                      shared={shareController.copied}
                    />
                  </div>
                </div>
              )}

              {/* Prayer or paritta requests, whichever the space's tradition
                  asks for. On a phone, the "Paritta requests" tab's pane. */}
              {(isDesktop || !inPerson) && (
                <aside
                  ref={requestsAside}
                  onScrollCapture={handlePaneScroll}
                  className={cn(
                    // A column of its own height on a wide screen, capped to
                    // the screen: the requests take what is left after the
                    // chant bar, so the bar stays directly under them instead
                    // of being pushed past the fold by a long list.
                    // The cap the panel used to carry alone, now over the
                    // column: it is measured from the shell's height less the
                    // header, so the panel and the bar together fit the screen
                    // rather than the panel alone.
                    // `top-0`, not a few rem down: inside this scroll region's
                    // own padding, any positive offset here is also a gap
                    // sticky opens up below the top the moment the page loads
                    // (confirmed against the live page) — its banner would
                    // start that many pixels lower than the video beside it,
                    // the two sharing one grid row though they are.
                    'lg:sticky lg:top-0 lg:flex lg:max-h-[calc(100dvh-5rem)] lg:flex-col lg:gap-3',
                    // On a phone, the pane under the tabs that scrolls; the
                    // foot padding lets the last request clear the floating
                    // share button.
                    'max-lg:order-3 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:pb-24',
                  )}
                >
                  {/* Web view only: the app pane above the requests. A phone
                      has it as its own tab instead. */}
                  {SHOW_GET_APP && (
                    <div className="shrink-0 max-lg:hidden">
                      <InAppPane
                        compact
                        eventId={data.id}
                        spaceName={data.group_sub_title || data.group_name}
                        avatarUrl={data.group_avatar_url}
                      />
                    </div>
                  )}

                  {/* Pali-tradition (Theravada) spaces only, from `lg` up: the
                      offering of paritta, above where the requests are made.
                      Not on a phone, where the pinned player is the top of
                      the screen and the requests start right under the tabs. */}
                  {wordingForTradition(data.group_tradition?.code) === 'paritta' && (
                    <div className="relative shrink-0 max-lg:hidden">
                    {/* The viewer's avatar, over the banner's top right. */}
                    <UserMenu />
                    <img
                      src={parittaOffering}
                      alt=""
                      // A fixed 5:2 banner, the art's own proportions (a crowd
                      // either side of the family and the monks), so nothing
                      // is cropped; the background colour is a fallback while
                      // the image loads. The same frame as the live video
                      // beside it — same corner radius, same hairline border —
                      // so the two read as a matched pair.
                      className="block aspect-[5/2] w-full shrink-0 rounded-xl border border-[#ECECEC] bg-[#fcf0db] object-cover"
                    />
                    </div>
                  )}

                  {requestsPanel}

                  {/* Directly under the requests, from `lg` up. Below that the
                      bar in the shell's bottom stack has it. */}
                  {canChant && chantSelection.size > 0 && (
                    <div className="shrink-0 max-lg:hidden">
                      <ChantButton
                        count={chantSelection.size}
                        onClick={openChant}
                      />
                    </div>
                  )}
                </aside>
              )}
            </div>
            )}
          </div>

          {/* The shell's bottom stack, outside the scroll region and in the
              shell's flow, so it sits at the foot of the shell whatever the
              content does: the chant bar when something is ticked, and the
              share button floating clear of it. `relative` is what the
              button anchors to — it clears this stack by measuring it
              (`bottom-full`) rather than by a guessed offset from the
              shell's foot, which the chant bar, the breakpoint and the
              device's safe-area inset all change. */}
          {data && (
            <div
              className={cn(
                'relative shrink-0 pb-[env(safe-area-inset-bottom)]',
                // From `lg` up this stack holds nothing — the chant bar is
                // `lg:hidden` there — so it is taken out of the flow and
                // pinned to the foot of the shell. The share button hangs
                // off its top edge, which makes that edge the shell's own
                // bottom: the button is then at the shell's bottom-left by
                // construction, not because the stack happens to measure
                // zero.
                'lg:absolute lg:inset-x-0 lg:bottom-0 lg:z-40 lg:pb-0',
              )}
            >
              {/* sample.md 6: a long card at the foot of the shell, once
                  something is ticked. In the flow, so nothing can clip it.
                  Hidden along with the requests panel on a phone showing
                  another tab, and from `lg` up, where it sits under the
                  requests column instead. */}
              {canChant && chantSelection.size > 0 && (
                <div
                  className="border-t border-[#f0e4d2] bg-background px-4 py-3 lg:hidden"
                >
                  <ChantButton
                    count={chantSelection.size}
                    onClick={openChant}
                  />
                </div>
              )}

              <EventShareButton share={shareController} />
            </div>
          )}

          {data && chantOpen && canChant && data.group_recitation_collection_id && (
            <ChantSheet
              eventId={data.id}
              collectionId={data.group_recitation_collection_id}
              requests={[...chantSelection.values()]}
              hasIdentity={hasIdentity}
              mantraText={resolveMantraText()}
              onRequireIdentity={requireIdentity}
              onClose={closeChant}
              onPrayersRecorded={() => {
                queryClient.invalidateQueries({
                  queryKey: ['eventPrayerRequests', data.id],
                })
              }}
            />
          )}

          {/* The details drawer, where they are not on the page: on a phone,
              and in person. Mounted only while open. */}
          {(!isDesktop || inPerson) && (
            <BottomSheet
              open={detailsOpen}
              onOpenChange={setDetailsOpen}
              title={t('eventView.tabs.details')}
              container={shell}
            >
              <div className="flex flex-col gap-6 px-4 pb-4 pt-2">{detailsBody}</div>
            </BottomSheet>
          )}

          {/* In person on a phone: the requests over the live text, which
              keeps moving with the room behind them. */}
          {!isDesktop && inPerson && (
            <BottomSheet
              open={requestsOpen}
              onOpenChange={setRequestsOpen}
              title={t('prayerRequests.title', {
                context:
                  wordingForTradition(data?.group_tradition?.code) === 'paritta'
                    ? 'paritta'
                    : undefined,
              })}
              container={shell}
              className="h-[85%]"
            >
              <RequestBar
                className="sticky top-0 z-10"
                onOpen={() => setComposerOpen(true)}
                onShare={shareController.share}
                shared={shareController.copied}
              />
              <div className="pt-3">{requestsPanel}</div>
              {canChant && chantSelection.size > 0 && (
                <div className="sticky bottom-0 border-t border-[#f0e4d2] bg-background px-4 py-3">
                  <ChantButton
                    count={chantSelection.size}
                    onClick={() => {
                      setRequestsOpen(false)
                      openChant()
                    }}
                  />
                </div>
              )}
            </BottomSheet>
          )}

          <IdentityDialog
            open={identityOpen}
            onOpenChange={(open) => {
              setIdentityOpen(open)
              if (!open) afterIdentity.current = null
            }}
            onDone={() => {
              const action = afterIdentity.current
              afterIdentity.current = null
              action?.()
            }}
          />
        </RequestWordingProvider>
      </main>
    </>
  )
}

export default EventView
