import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { isMobile } from 'react-device-detect'
import type { PlanDay } from '@/types/plan'
import { getPlanDay } from '@/client_details/get_details'
import { useGroupDetails } from '@/client_details/hooks'
import { fetchSeriesById } from '@/pages/plan-view/micro-components/hooks/useSeriesData'
import { getActivePlanForDate, getSeriesGroupId, getSeriesStepNavDates } from '@/lib/series-utils'
import { PlanViewerSkeleton } from '@/pages/plan-view/micro-components/loader'
import { TaskSection } from '@/pages/plan-view/micro-components/TaskContent'
import { ErrorState } from '@/pages/plan-view/micro-components/Error'
import Footer from '@/components/ui/molecules/footer'
import { Accordion } from '@/components/ui/atom/accordion'
import { PlanHeader } from '@/pages/plan-view/micro-components/PlanHeader'
import { PlanFooterNav } from '@/pages/plan-view/micro-components/PlanFooterNav'
import { AudioPlayerProvider } from '@/pages/plan-view/micro-components/AudioPlayerContext'
import { LockedDayState } from '@/pages/plan-view/micro-components/LockedDay'
import { useLockedDay } from '@/pages/plan-view/micro-components/hooks/useLockedDay'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

function PlanDayView() {
  const { t } = useTranslation()
  const { seriesId } = useParams<{ seriesId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const date =
    searchParams.get('date') ?? format(new Date(), 'yyyy-MM-dd')
  const language = searchParams.get('lang') || 'en'

  const {
    data: series,
    isLoading: isSeriesLoading,
    error: seriesError,
  } = useQuery({
    queryKey: ['series', seriesId, language],
    queryFn: () => fetchSeriesById(seriesId!, language),
    enabled: !!seriesId,
    refetchOnWindowFocus: false,
  })

  const { data: groupData } = useGroupDetails(getSeriesGroupId(series))
  const group = series?.group ?? groupData
  const activePlan =
    series?.plans?.length
      ? getActivePlanForDate(series?.plans, new Date(date))
      : undefined

  const {
    data,
    isLoading: isPlanLoading,
    error: planError,
    refetch,
  } = useQuery<PlanDay>({
    queryKey: ['planDay', activePlan?.id, date, seriesId, language],
    queryFn: () => getPlanDay(activePlan!.id, date, language),
    enabled: !!activePlan?.id,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const imageURL = group?.banner_url ;
  const navigate = useNavigate()
  const error = seriesError ?? planError
  // A locked day is shown in the plan's frame, with its title and navigation.
  const { lock, frame, isFrameLoading } = useLockedDay({
    planId: activePlan?.id,
    language,
    error: planError,
    refetch,
  })
  const isLocked = !!lock
  const page = data ?? frame
  useEffect(() => {
    // A locked day stays here, to say when it opens.
    if (error && activePlan?.id && !isLocked) {
      navigate(`/plan/${activePlan.id}`);
    }
  }, [error, activePlan?.id, isLocked]);
  const audioURL = data?.audio_url;
  const isLoading = isSeriesLoading || isPlanLoading || isFrameLoading

  function navigateToDate(newDate: string) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setSearchParams((prev) => {
      prev.set('date', newDate)
      return prev
    })
  }

  const sortedTasks = data
    ? [...data.tasks].sort((a, b) => a.display_order - b.display_order)
    : []
  const firstTaskId = sortedTasks[0]?.id
  const accordionProps = isMobile
    ? { type: 'multiple' as const, defaultValue: firstTaskId ? [firstTaskId] : [] }
    : { type: 'single' as const, defaultValue: firstTaskId, collapsible: true }

  const plansForSeriesNav = series?.plans?.length ? series.plans : undefined
  const footerNavDates =
    page &&
    getSeriesStepNavDates(date, {
      plans: plansForSeriesNav,
      fallbackStartIso: page.start_date,
      fallbackEndIso: page.end_date,
    })

  if (!isLoading && series && !activePlan) {
    return (
      <main className="mx-auto max-w-[720px] px-5 py-16 text-center">
        <p className="text-muted-foreground">{t('planDayView.noPlansInSeries')}</p>
      </main>
    )
  }

  return (
    <AudioPlayerProvider seriesId={seriesId}>
      <main className="h-[calc(100dvh - 150px)] overflow-y-auto w-full">
        <div className="mx-auto max-w-[720px] px-5 pt-10 pb-2 sm:px-8 sm:py-16">
          <PlanHeader
            data={page}
            date={date}
            hasError={!!error && !isLocked}
            isLoading={isLoading}
            onNavigateToDate={navigateToDate}
            seriesPlansForCalendar={series?.plans}
          />

          {page && (
            <section className="mb-10 space-y-4 text-center">
              <div className="w-full md:h-80 h-48 overflow-hidden rounded-lg">
                <img
                  src={imageURL ?? undefined}
                  alt={page.plan_title}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="flex flex-col items-center">
                <h1 className="font-serif text-2xl text-[#3D3D3A]">
                  {page.plan_description}
                </h1>
             
              </div>
            </section>
          )}

          {isLoading && <PlanViewerSkeleton />}
          {lock && <LockedDayState lock={lock} />}
          {error && !isLocked && <ErrorState error={error} />}
          {data && (
            <Accordion
              key={data.date}
              className="space-y-4"
              {...accordionProps}
            >
              {sortedTasks.map((task, idx) => (
                <TaskSection key={task.id} task={task} index={idx + 1} audioURL={audioURL ?? null} />
              ))}
            </Accordion>
          )}

          {page && footerNavDates && (
            <PlanFooterNav
              previousDate={footerNavDates.previousDate}
              nextDate={footerNavDates.nextDate}
              onNavigateToDate={navigateToDate}
            />
          )}
        </div>

        <Footer />
   
      </main>
    </AudioPlayerProvider>
  )
}

export default PlanDayView
