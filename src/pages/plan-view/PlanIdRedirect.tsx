import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getPlanDay } from '@/client_details/get_details'
import { LANG_QUERY_PARAM, parseAppLocale } from '@/i18n/locale-utils'
import { PlanViewer } from '@/pages/plan-view/PlanViewer'
import { PlanViewerSkeleton } from '@/pages/plan-view/micro-components/loader'
import { ErrorState } from '@/pages/plan-view/micro-components/Error'
import { useLockedDay } from '@/pages/plan-view/micro-components/hooks/useLockedDay'

export function PlanIdRedirect() {
  const { planId } = useParams<{ planId: string }>()
  const [searchParams] = useSearchParams()
  const date = searchParams.get('date') ?? undefined
  const language = parseAppLocale(searchParams.get(LANG_QUERY_PARAM)) ?? 'en'

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['planDay', planId, date, language],
    queryFn: () => getPlanDay(planId, date, language),
    enabled: !!planId,
    retry: false,
    refetchOnWindowFocus: false,
  })
  // A locked day carries no series: the plan's default day says which.
  const { lock, frame, isFrameLoading } = useLockedDay({ planId, language, error, refetch })

  if (isLoading || isFrameLoading) {
    return (
      <main className="mx-auto max-w-[720px] px-5 pt-10 sm:px-8 sm:py-16">
        <PlanViewerSkeleton />
      </main>
    )
  }

  if (error && !lock) {
    return <ErrorState error={error} />
  }

  const seriesId = (data ?? frame)?.series?.id
  if (seriesId) {
    const query = searchParams.toString()
    const to = query
      ? `/series/${seriesId}/plan-day?${query}`
      : `/series/${seriesId}/plan-day`
    return <Navigate to={to} replace />
  }

  return <PlanViewer />
}
