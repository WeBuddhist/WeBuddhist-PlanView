import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import api from '@/lib/api'
import { fetchEventsPage } from '@/lib/events-api'
import { toEventCard } from '@/lib/event-utils'
import { LANG_QUERY_PARAM } from '@/i18n/locale-utils'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useNow } from '@/lib/use-now'
import HorizontalRow from '@/components/ui/molecules/HorizontalRow'
import SeriesCard from '@/components/ui/molecules/cards/series-card'
import EventCard from '@/components/ui/molecules/cards/event-card'
import logo from '@/assets/icon/logo-mark.svg'
import type { SeriesListResponse } from '@/types/series'

/** How many of each the home page samples; "See all" has the rest. */
const ROW_SIZE = 12

const CARD_SLOT = 'w-[80vw] shrink-0 snap-start sm:w-72 lg:w-80'

async function fetchSeriesPage(
  skip: number,
  limit: number,
  language = 'en',
): Promise<SeriesListResponse> {
  const { data } = await api.get<SeriesListResponse>('/api/v1/series', {
    params: { skip, limit, language },
  })
  return data
}

/** Card-shaped placeholders while a row loads, so the page keeps its shape. */
function RowSkeleton() {
  return Array.from({ length: 4 }, (_, i) => (
    <div key={i} className={`${CARD_SLOT} h-80 animate-pulse rounded-xl bg-white/70`} />
  ))
}

function RowMessage({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'error' }) {
  return (
    <p
      className={`${CARD_SLOT} flex h-40 items-center justify-center rounded-xl border border-dashed border-[#e3dbd0] bg-white/50 px-6 text-center text-sm ${
        tone === 'error' ? 'text-destructive' : 'text-muted-foreground'
      }`}
    >
      {text}
    </p>
  )
}

const Homepage = () => {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  // Live labels follow the clock while the page stays open.
  const now = useNow()
  const [searchParams] = useSearchParams()
  const langParam = searchParams.get(LANG_QUERY_PARAM)
  const language = langParam || 'en'
  // "See all" keeps a language picked by link.
  const withLang = (path: string) =>
    langParam ? `${path}?${LANG_QUERY_PARAM}=${encodeURIComponent(langParam)}` : path

  const eventsQuery = useQuery({
    queryKey: ['dashboard-events', language, 1],
    queryFn: () => fetchEventsPage(0, ROW_SIZE, language),
  })
  const eventCards = (eventsQuery.data?.events ?? [])
    .map((event) => toEventCard(event, language, { dateLocale, now }))
    .filter((card) => card.title)

  const seriesQuery = useQuery({
    queryKey: ['dashboard-series', language, 1],
    queryFn: () => fetchSeriesPage(0, ROW_SIZE, language),
  })
  const series = seriesQuery.data?.series ?? []

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#fbf8f3]">
      {/* The home page's own backdrop: a warm saffron glow at the top and the
          WeBuddhist mark, faint, behind the heading. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-140 bg-[radial-gradient(55%_75%_at_10%_0%,#f6dcc4_0%,transparent_70%),radial-gradient(45%_65%_at_95%_5%,#f1e3cc_0%,transparent_70%)]"
      />
      <img
        src={logo}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-105 rotate-12 opacity-[0.07] select-none md:size-140"
      />

      <main className="relative flex flex-col gap-10 pt-10 pb-16 md:gap-14 md:pt-16">
        <header className="flex items-center gap-3 px-4 md:px-8 lg:px-12">
          <img src={logo} alt="" aria-hidden="true" className="size-10 md:size-12" />
          <h1 className="text-3xl font-semibold tracking-tight text-[#2b2320] md:text-4xl">
            {t('homepage.dashboard')}
          </h1>
        </header>

        <HorizontalRow title={t('homepage.events')} seeAllHref={withLang('/events')}>
          {eventsQuery.isLoading && <RowSkeleton />}
          {eventsQuery.error && <RowMessage text={t('homepage.couldNotLoadEvents')} tone="error" />}
          {eventsQuery.isSuccess && eventCards.length === 0 && (
            <RowMessage text={t('homepage.noEventsFound')} />
          )}
          {eventCards.map((card) => (
            <div key={card.href} className={CARD_SLOT}>
              <EventCard card={card} />
            </div>
          ))}
        </HorizontalRow>

        <HorizontalRow title={t('homepage.practicePlans')} seeAllHref={withLang('/series')}>
          {seriesQuery.isLoading && <RowSkeleton />}
          {seriesQuery.error && <RowMessage text={t('homepage.couldNotLoadSeries')} tone="error" />}
          {seriesQuery.isSuccess && series.length === 0 && (
            <RowMessage text={t('homepage.noSeriesFound')} />
          )}
          {series.map((item) => (
            // A series without metadata in this language renders nothing;
            // `empty:hidden` drops its slot instead of leaving a gap.
            <div key={item.id} className={`${CARD_SLOT} empty:hidden`}>
              <SeriesCard series={item} language={language} />
            </div>
          ))}
        </HorizontalRow>
      </main>
    </div>
  )
}

export default Homepage
