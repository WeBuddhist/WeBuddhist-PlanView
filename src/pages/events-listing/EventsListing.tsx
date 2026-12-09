import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/atom/button'
import EventCard from '@/components/ui/molecules/cards/event-card'
import { fetchEventsPage } from '@/lib/events-api'
import { toEventCard } from '@/lib/event-utils'
import { LANG_QUERY_PARAM } from '@/i18n/locale-utils'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useNow } from '@/lib/use-now'

const PAGE_SIZE = 24

/** Every upcoming and ongoing event, a page at a time: where the home page's
 * events row leads with "See all". */
const EventsListing = () => {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  // Live labels follow the clock while the page stays open.
  const now = useNow()
  const [searchParams, setSearchParams] = useSearchParams()
  const langParam = searchParams.get(LANG_QUERY_PARAM)
  const language = langParam || 'en'
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1)

  const setPage = (nextPage: number) => {
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev)
      p.set('page', String(nextPage))
      return p
    })
  }

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-events', language, page, PAGE_SIZE],
    queryFn: () => fetchEventsPage((page - 1) * PAGE_SIZE, PAGE_SIZE, language),
  })
  const cards = (data?.events ?? [])
    .map((event) => toEventCard(event, language, { dateLocale, now }))
    .filter((card) => card.title)
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-10 pb-16 md:px-8">
      <div className="flex flex-col gap-2">
        <Link
          to={langParam ? `/?${LANG_QUERY_PARAM}=${encodeURIComponent(langParam)}` : '/'}
          className="flex w-fit items-center gap-1 text-sm font-medium text-[#a9683f] underline-offset-4 hover:underline"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t('common.back')}
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight text-[#2b2320]">
          {t('homepage.events')}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {isLoading && <p className="col-span-full text-muted-foreground">{t('common.loading')}</p>}
        {error && (
          <p className="col-span-full text-destructive">{t('homepage.couldNotLoadEvents')}</p>
        )}
        {data && cards.length === 0 && (
          <p className="col-span-full py-8 text-center text-muted-foreground">
            {t('homepage.noEventsFound')}
          </p>
        )}
        {cards.map((card) => (
          <EventCard key={card.href} card={card} />
        ))}
      </div>

      {data && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            {t('common.previous')}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t('homepage.pageOf', { page, totalPages })}
            <span className="ml-1">{t('homepage.totalCount', { total: data.total })}</span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            {t('common.next')}
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      )}
    </main>
  )
}

export default EventsListing
