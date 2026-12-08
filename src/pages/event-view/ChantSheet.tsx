import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  BookOpen,
  Check,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
} from 'lucide-react'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import { track } from '@/lib/track'
import { pageShareUrl } from '@/lib/share-url'
import { auth } from '@/firebase'
import { showFloatingMantra } from './floating-mantra'
import { ShareFatIcon } from './ShareFatIcon'
import { showFallingFlowers } from './falling-flowers'
import { useWordedT } from './request-wording'
import { AnjaliIcon } from './AnjaliIcon'
import ChantRequestRows from './ChantRequestRows'
import ChantText from './ChantText'
import type { PrayerRequest } from '@/types/prayer-request'

type Origin = { x: number; y: number }
import type {
  PlayableChant,
  RecitationCollectionDetail,
} from '@/types/recitation-collection'
import { playableChants } from '@/types/recitation-collection'

/** Which paritta an Analytics event is about. Titles are cut to the 100
 * characters Analytics keeps. */
const chantParams = (chant: PlayableChant | null) => ({
  chant_id: chant?.itemId,
  chant_title: chant?.title ? chant.title.slice(0, 100) : undefined,
})

const fetchCollection = async (
  collectionId: string,
): Promise<RecitationCollectionDetail> => {
  const { data } = await api.get<RecitationCollectionDetail>(
    `/api/v1/author/groups/recitation-collections/${collectionId}`,
    // `text_details` left at its default: it is what fills each item's title
    // from the library. Turning it off only helps a client that can resolve
    // `text_id` against the library itself, which this one cannot.
  )
  return data
}

/** m:ss, or null when the length is unknown. */
function clock(ms: number | null | undefined): string | null {
  if (ms === null || ms === undefined || ms < 0 || !Number.isFinite(ms)) return null
  const total = Math.round(ms / 1000)
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`
}

/**
 * "Select a Paritta" and the chant that follows it (sample.md 8 to 11a).
 *
 * Two screens in one: the paritta list, with the requests being chanted for
 * above it, and — once a paritta is picked — the player, with those same
 * requests as collapsible rows above it.
 *
 * Audio comes from the event's chant collection and nowhere else: the
 * library serves chant texts but carries no recordings, so a paritta the
 * space never uploaded audio for cannot be offered here.
 *
 * Finishing a recording is what records the chant against every ticked
 * request — one call for all of them, which is what the prayers endpoint is
 * built for.
 */
function ChantSheet({
  eventId,
  collectionId,
  requests,
  onClose,
  onPrayersRecorded,
  onRequireIdentity,
  hasIdentity,
  mantraText,
}: {
  eventId: string
  collectionId: string
  /** The ticked requests, in the order they were ticked. */
  requests: PrayerRequest[]
  onClose: () => void
  onPrayersRecorded: () => void
  /** Runs `then` once the viewer has a name to chant under. */
  onRequireIdentity: (then: () => void) => void
  hasIdentity: boolean
  /** The words that float up on a Sādhu — the event's own, else the
   * built-in one for the UI language. */
  mantraText: string
}) {
  const t = useWordedT()
  const requestIds = useMemo(() => requests.map((r) => r.id), [requests])
  const [search, setSearch] = useState('')
  const [chant, setChant] = useState<PlayableChant | null>(null)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(0)
  const [done, setDone] = useState(false)
  const [view, setView] = useState<'requests' | 'text'>('requests')
  const recordedFor = useRef<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['eventChantCollection', collectionId],
    queryFn: () => fetchCollection(collectionId),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const chants = useMemo(() => playableChants(data), [data])
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return chants
    return chants.filter((row) => row.title.toLowerCase().includes(needle))
  }, [chants, search])

  const pray = useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post(`/api/v1/events/${eventId}/prayer-requests/prayers`, {
        message_ids: ids,
        count: 1,
      })
    },
    onSuccess: () => {
      track('prayer_bless', {
        wb_event_id: eventId,
        signed_in: !!auth.currentUser,
        surface: 'chant_sheet',
        count: 1,
      })
      onPrayersRecorded()
    },
  })

  const recordAll = useMutation({
    mutationFn: async () => {
      await api.post(`/api/v1/events/${eventId}/prayer-requests/prayers`, {
        message_ids: requestIds,
        count: 1,
      })
    },
    onSuccess: () => {
      setDone(true)
      track('chant_completed', {
        wb_event_id: eventId,
        requests: requestIds.length,
        ...chantParams(chant),
      })
      onPrayersRecorded()
    },
  })

  /**
   * The recording finished, which is the only thing that counts as having
   * chanted. Recorded once per paritta, so replaying the same one does not
   * add a second prayer to everybody.
   */
  const handleEnded = () => {
    setPlaying(false)
    if (!chant || requestIds.length === 0) return
    if (recordedFor.current === chant.itemId || recordAll.isPending) return
    recordedFor.current = chant.itemId
    if (!hasIdentity) {
      onRequireIdentity(() => recordAll.mutate())
      return
    }
    recordAll.mutate()
  }

  /** A new paritta starts from the top and is its own to finish. */
  const pick = (row: PlayableChant) => {
    // The player starts the recording as soon as it opens (`autoPlay`).
    track('chant_start', {
      wb_event_id: eventId,
      requests: requestIds.length,
      ...chantParams(row),
    })
    setChant(row)
    setElapsed(0)
    setDuration(0)
    setDone(false)
    setView('requests')
    recordedFor.current = null
  }

  const toggle = () => {
    const el = audioRef.current
    if (!el) return
    if (el.paused) void el.play()
    else el.pause()
  }

  const seek = (seconds: number) => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = Math.min(
      Math.max(el.currentTime + seconds, 0),
      el.duration || 0,
    )
  }

  /** The centre of the element that was tapped, for the mantra to rise from. */
  const centreOf = (el: HTMLElement) => {
    const box = el.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  const prayForOne = (request: PrayerRequest, origin: Origin) => {
    showFloatingMantra({
      origin,
      text: mantraText,
      accent: request.intention?.color,
    })
    showFallingFlowers(request.intention?.color)
    if (!hasIdentity) {
      onRequireIdentity(() => pray.mutate([request.id]))
      return
    }
    pray.mutate([request.id])
  }

  /**
   * The joined hands under the player (sample.md 10) is the requests view's
   * tab. Once that view is already showing — which it is for the whole
   * chant — the tab has nothing left to do, so it becomes the gesture the
   * card's own button makes: the mantra floats up out of it.
   *
   * It only offers the words. The prayers for everyone in the list are
   * recorded once, when the recording finishes, so counting a tap here too
   * would inflate them.
   */
  const handsTapped = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (view !== 'requests') {
      setView('requests')
      return
    }
    showFloatingMantra({ origin: centreOf(e.currentTarget), text: mantraText })
    showFallingFlowers()
  }

  const trackShare = (method: 'share_sheet' | 'copy_link') =>
    track('event_share', { wb_event_id: eventId, method, surface: 'chant_sheet' })

  const share = async () => {
    const url = pageShareUrl()
    try {
      if (navigator.share) {
        await navigator.share({ url })
        trackShare('share_sheet')
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        trackShare('copy_link')
      }
    } catch {
      /* dismissed, or refused by policy */
    }
  }

  const progress = duration > 0 ? (elapsed / duration) * 100 : 0

  // ---------------------------------------------------------------- player
  if (chant) {
    return (
      <div className="absolute inset-0 z-50 flex flex-col bg-background">
        <div className="flex shrink-0 justify-center pt-2 pb-1">
          <span aria-hidden className="h-1 w-10 rounded-full bg-[#d9d4cf]" />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          {view === 'requests' ? (
            <ChantRequestRows
              requests={requests}
              onPray={prayForOne}
              onAddOwn={onClose}
            />
          ) : (
            <ChantText editionId={chant.textId} />
          )}
        </div>

        <div className="shrink-0 border-t border-[#f0e4d2] bg-background px-4 pt-3 pb-4">
          <audio
            ref={audioRef}
            src={chant.audioUrl}
            autoPlay
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={handleEnded}
            onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          />

          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[22px] font-semibold text-[#222222]">
                {chant.title || t('chant.untitled')}
              </h2>
              <p className="truncate text-sm text-[#6b6560]">
                {[
                  chant.reciterName,
                  t('chant.forRequests', { count: requestIds.length }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChant(null)}
              aria-label={t('chant.selectTitle')}
              className="shrink-0 px-2 text-xl leading-none text-[#6b6560] hover:text-[#222222]"
            >
              •••
            </button>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#ece8e3]">
            <div
              className="h-full rounded-full bg-[#a9683f]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs tabular-nums text-[#6b6560]">
            <span>{clock(elapsed * 1000) ?? '0:00'}</span>
            <span>-{clock(Math.max(duration - elapsed, 0) * 1000) ?? '0:00'}</span>
          </div>

          <div className="mt-3 flex items-center justify-center gap-12">
            <button
              type="button"
              onClick={() => seek(-10)}
              aria-label={t('chant.back10')}
              className="text-[#222222] hover:text-[#a9683f]"
            >
              <RotateCcw className="size-7" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? t('chant.pause') : t('chant.play')}
              className="text-[#222222]"
            >
              {playing ? (
                <Pause className="size-9 fill-current" strokeWidth={0} />
              ) : (
                <Play className="size-9 fill-current" strokeWidth={0} />
              )}
            </button>
            <button
              type="button"
              onClick={() => seek(10)}
              aria-label={t('chant.forward10')}
              className="text-[#222222] hover:text-[#a9683f]"
            >
              <RotateCw className="size-7" strokeWidth={1.6} />
            </button>
          </div>

          {/* sample.md 10: book, joined hands, share. The current view sits
              in a dark circle. */}
          <div className="mt-4 flex items-center justify-around">
            <button
              type="button"
              onClick={() => setView('text')}
              aria-pressed={view === 'text'}
              aria-label={t('chant.textView')}
              className={cn(
                'flex size-11 items-center justify-center rounded-full transition-colors',
                view === 'text'
                  ? 'bg-[#2b2320] text-white'
                  : 'text-[#222222] hover:bg-[#f3f1ee]',
              )}
            >
              <BookOpen className="size-5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={handsTapped}
              aria-pressed={view === 'requests'}
              aria-label={
                view === 'requests' ? t('prayerRequests.pray') : t('chant.requestsView')
              }
              className={cn(
                'flex size-11 items-center justify-center rounded-full transition-colors',
                view === 'requests'
                  ? 'bg-[#2b2320] text-white'
                  : 'text-[#222222] hover:bg-[#f3f1ee]',
              )}
            >
              <AnjaliIcon className="size-5" />
            </button>
            <button
              type="button"
              onClick={share}
              aria-label={t('eventView.share')}
              className="flex size-11 items-center justify-center rounded-full text-[#222222] transition-colors hover:bg-[#f3f1ee]"
            >
              <ShareFatIcon className="size-5" />
            </button>
          </div>
        </div>

        {/* The chant is finished: say what it counted for, then let them go
            back with the ticks cleared. */}
        {done && (
          <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/40 p-4 sm:items-center">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-[360px] rounded-2xl bg-white p-6 text-center shadow-lg"
            >
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#f8ece4] text-[#a9683f]">
                <Check className="size-6" strokeWidth={3} />
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#222222]">
                {t('chant.doneTitle', { count: requestIds.length })}
              </h3>
              <p className="mt-1.5 text-sm text-[#6b6560]">
                {t('chant.doneBody', { count: requestIds.length })}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full rounded-full bg-[#a9683f] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#95592f]"
              >
                {t('chant.doneAction')}
              </button>
            </div>
          </div>
        )}

        {recordAll.isError && (
          <p className="absolute inset-x-0 bottom-2 px-4 text-center text-xs text-destructive">
            {t('chant.recordError')}
          </p>
        )}
      </div>
    )
  }

  // ---------------------------------------------------------------- picker
  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-background">
      <header className="flex shrink-0 items-center gap-3 border-b border-[#f0e4d2] px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#222222] hover:bg-[#fff4e3]"
        >
          <ArrowLeft className="size-5" />
        </button>
        <h2 className="text-base font-medium text-[#222222]">
          {t('chant.selectTitle')}
        </h2>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {requests.length > 0 && (
          <div className="pt-3">
            <p className="pb-2 text-sm font-medium text-[#222222]">
              {t('chant.prayingForPeople', { count: requests.length })}
            </p>
            <ChantRequestRows
              requests={requests}
              onPray={prayForOne}
              onAddOwn={onClose}
            />
          </div>
        )}

        <div className="sticky top-0 z-10 bg-background py-3">
          <div className="flex items-center gap-2 rounded-full border border-[#f0e4d2] bg-white px-3 py-2">
            <Search className="size-4 shrink-0 text-[#6b6560]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('chant.searchPlaceholder')}
              aria-label={t('chant.searchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent text-sm text-[#222222] outline-none"
            />
          </div>
        </div>

        {isLoading && (
          <p className="py-4 text-sm text-[#6b6560]">{t('common.loading')}</p>
        )}
        {isError && (
          <p className="py-4 text-sm text-[#6b6560]">{t('chant.loadError')}</p>
        )}
        {!isLoading && !isError && chants.length === 0 && (
          <p className="py-4 text-sm text-[#6b6560]">{t('chant.empty')}</p>
        )}
        {!isLoading && chants.length > 0 && shown.length === 0 && (
          <p className="py-4 text-sm text-[#6b6560]">{t('chant.noMatches')}</p>
        )}

        <ul className="flex flex-col gap-2">
          {shown.map((row) => {
            const length = clock(row.durationMs)
            return (
              <li key={row.itemId}>
                <button
                  type="button"
                  onClick={() => pick(row)}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#e8e6e3] bg-white px-4 py-3 text-left transition-colors hover:bg-[#fbfbfb]"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f8ece4] text-[#a9683f]">
                    <AnjaliIcon className="size-[18px]" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-[#222222]">
                      {row.title || t('chant.untitled')}
                    </span>
                    {(row.reciterName || length) && (
                      <span className="truncate text-xs text-[#6b6560]">
                        {[row.reciterName, length].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </span>
                  <Play
                    className="size-4 shrink-0 fill-current text-[#a9683f]"
                    strokeWidth={0}
                  />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export default ChantSheet
