import { useEffect, useRef } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import type { PlanDay } from "@/types/plan"
import { PlanViewerSkeleton } from "./micro-components/loader"
import { TaskSection } from "./micro-components/TaskContent"
import { ErrorState } from "./micro-components/Error"
import Footer from "@/components/ui/molecules/footer"
import { Accordion } from "@/components/ui/atom/accordion"
import { PlanHeader } from "./micro-components/PlanHeader"
import { PlanFooterNav } from "./micro-components/PlanFooterNav"
import {  getPlanDay } from "@/client_details/get_details"
import { LANG_QUERY_PARAM, parseAppLocale } from '@/i18n/locale-utils'
import { useImageURLWithFallback } from "@/client_details/hooks"
import { getImageUrl } from "@/types/image"
import {  isMobile } from 'react-device-detect';
import AudioPlayer from "./micro-components/AudioPlayer"
import { AudioPlayerProvider } from "./micro-components/AudioPlayerContext"
import { getSeriesStepNavDates } from "@/lib/series-utils"
import { LockedDayState } from "./micro-components/LockedDay"
import { useLockedDay } from "./micro-components/hooks/useLockedDay"
import { track } from "@/lib/track"


export function PlanViewer() {
  const [params, setParams] = useSearchParams()
  const { planId } = useParams<{ planId: string; date?: string }>()
  const date = params.get('date') ?? undefined
  const language = parseAppLocale(params.get(LANG_QUERY_PARAM)) ?? 'en'
  const { data, isLoading, error, refetch } = useQuery<PlanDay>({
    queryKey: ["planDay", planId, date, language],
    queryFn: () => getPlanDay(planId!, date, language),
    enabled: !!planId,
    retry: false,
    refetchOnWindowFocus: false,
  })
  // A locked day is shown in the plan's frame, with its title and navigation.
  const { lock, frame, isFrameLoading } = useLockedDay({ planId, language, error, refetch })
  const page = data ?? frame

  // Once for each day shown, open or locked. The first one is the plan opening.
  const viewedDays = useRef(new Set<string>())
  const shownDate = data?.date ?? (lock ? date ?? "today" : undefined)
  useEffect(() => {
    if (!planId || !shownDate) return
    const key = `${planId}:${shownDate}`
    if (viewedDays.current.has(key)) return
    viewedDays.current.add(key)
    track("plan_day_viewed", {
      plan_id: planId,
      series_id: page?.series?.id,
      day_number: data?.day_number,
      is_locked: !data && !!lock,
      is_first_view: viewedDays.current.size === 1,
      plan_language: language,
    })
    // Once per day shown: the rest is read at that moment, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, shownDate])

  const imageURL=useImageURLWithFallback()
  function navigateToDate(newDate: string) {
    const current = date ?? page?.date
    track("plan_day_changed", {
      plan_id: planId,
      direction: current && newDate < current ? "previous" : "next",
    })
    window.scrollTo({
      top:0,
      behavior:'smooth'
    })
    setParams(prev => {
      prev.set('date', newDate)
      return prev
    }
    )
  }
  const sortedTasks = data
    ? [...data.tasks].sort((a, b) => a.display_order - b.display_order)
    : []
  const firstTaskId = sortedTasks[0]?.id
  // A task opened by the reader; the first one opens by itself and is not one.
  const openTasks = useRef<string[]>([])
  useEffect(() => {
    openTasks.current = firstTaskId ? [firstTaskId] : []
  }, [data?.date, firstTaskId])
  function onTasksChange(value: string | string[]) {
    const open = (Array.isArray(value) ? value : [value]).filter(Boolean)
    const opened = open.filter((id) => !openTasks.current.includes(id))
    openTasks.current = open
    for (const id of opened) {
      track("plan_task_opened", {
        plan_id: planId,
        task_index: sortedTasks.findIndex((task) => task.id === id) + 1,
        task_count: sortedTasks.length,
      })
    }
  }
  const accordionProps = isMobile
    ? { type: "multiple" as const, defaultValue: firstTaskId ? [firstTaskId] : [] }
    : { type: "single" as const, defaultValue: firstTaskId,collapsible: true }

  const footerNavDates =
    page &&
    getSeriesStepNavDates(date ?? page.date, {
      plans: undefined,
      fallbackStartIso: page.start_date,
      fallbackEndIso: page.end_date,
    })

  return (
    <AudioPlayerProvider seriesId={data?.series?.id}>
    <main className="h-[calc(100dvh - 150px)] overflow-y-auto w-full">
      <div className="mx-auto max-w-[720px] px-5 pt-10 pb-2 sm:px-8 sm:py-16">
        <PlanHeader
          data={page}
          date={date}
          hasError={!!error && !lock}
          isLoading={isLoading || isFrameLoading}
          onNavigateToDate={navigateToDate}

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
              <p className="text-sm text-[#9a9a9a]">
                {page.plan_title}
              </p>
            </div>

          </section>
        )}
        {isLoading && (
          <PlanViewerSkeleton />)}
          {lock && <LockedDayState lock={lock} />}
          {error && !lock && <ErrorState error={error} />}
        { data && (
          <Accordion
            key={data.date}
            className="space-y-4"
            {...accordionProps}
            onValueChange={onTasksChange}
          >
            {sortedTasks.map((task, idx) => (
              <TaskSection
                key={task.id}
                task={task}
                index={idx + 1}
                audioURL={data?.audio_url ?? null}
              />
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
       <div className="fixed bottom-0 left-0 right-0">
       <AudioPlayer imageUrl={getImageUrl(data?.image)} description={data?.plan_description} />
       </div>
    </main>
    </AudioPlayerProvider>
  )
}
