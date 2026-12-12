import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchOutline } from '@/services/library/outline'
import { currentSection, sectionsOf } from './contents'
import { recitedSegment, type Liturgy } from './liturgy'
import { fetchShortTitles } from './liturgy-api'

const setup = { staleTime: Infinity, refetchOnWindowFocus: false, retry: false } as const

/**
 * The contents of the text being recited: its headings, as the library
 * outlines its edition and the organizer names them, at the verses they
 * begin on, and the one under way.
 */
export function useContents(
  liturgy: Liturgy | undefined,
  verseBySegmentId: ReadonlyMap<string, number>,
  verse: number | null,
  language: string,
) {
  const firstSegment = liturgy
    ? liturgy.segments.map((row) => recitedSegment(row, liturgy.language)?.id).find(Boolean)
    : undefined
  const outline = useQuery({
    queryKey: ['liturgyOutline', firstSegment, language],
    queryFn: () => fetchOutline(firstSegment!, language),
    enabled: !!firstSegment,
    ...setup,
  })
  const shortTitles = useQuery({
    queryKey: ['liturgyShortTitles', liturgy?.text_id],
    queryFn: () => fetchShortTitles(liturgy!.text_id),
    enabled: !!liturgy,
    ...setup,
  })
  const outlined = outline.data
  const named = shortTitles.data
  const sections = useMemo(
    () => sectionsOf(outlined ?? [], named ?? new Map(), verseBySegmentId),
    [outlined, named, verseBySegmentId],
  )
  return { sections, current: currentSection(sections, verse) }
}
